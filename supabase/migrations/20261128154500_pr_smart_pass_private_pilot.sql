-- Smart Pass isolated first release: no changes to existing QR identity or attendance rows.
create table public.pr_smart_pass_settings (
  singleton boolean primary key default true check(singleton),
  student_enabled boolean not null default false,
  artwork_enabled boolean not null default false,
  attendance_enabled boolean not null default false,
  class_id uuid references public.pr_check_classes(id) on delete set null,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.pr_smart_pass_settings(singleton) values(true);
create table public.pr_smart_pass_credentials (
  id uuid primary key default gen_random_uuid(),
  identity_id uuid not null references public.pr_check_ids(id) on delete cascade,
  token text not null unique default (replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','')),
  issued_at timestamptz not null default now(),
  active boolean not null default true,
  revoked_at timestamptz,
  programmed_at timestamptz,
  verified_at timestamptz,
  delivered_at timestamptz,
  check(token ~ '^[0-9a-f]{64}$'),
  check(revoked_at is null or not active)
);
create unique index pr_smart_pass_one_current on public.pr_smart_pass_credentials(identity_id) where revoked_at is null;
create table public.pr_smart_pass_artwork (
  side text primary key check(side in ('front','back')),
  data_url text not null check(length(data_url)<=4000000 and data_url ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$')
);
create table public.pr_smart_pass_audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid not null,
  action text not null,
  credential_id uuid references public.pr_smart_pass_credentials(id) on delete set null,
  class_id uuid references public.pr_check_classes(id),
  result text
);
alter table public.pr_smart_pass_settings enable row level security;
alter table public.pr_smart_pass_credentials enable row level security;
alter table public.pr_smart_pass_artwork enable row level security;
alter table public.pr_smart_pass_audit enable row level security;
revoke all on public.pr_smart_pass_settings,public.pr_smart_pass_credentials,public.pr_smart_pass_artwork,public.pr_smart_pass_audit from public,anon,authenticated;
create function public.pr_smart_pass_admin() returns boolean language sql stable security definer set search_path='' as $$
select auth.uid() is not null and exists(select 1 from public.profiles p where p.auth_user_id=auth.uid() and p.role='admin' and p.id='admin-claudio');
$$;
create function public.pr_smart_pass_manage(p_action text default 'read',p_credential uuid default null,p_identity uuid default null,p_value boolean default null,p_class uuid default null,p_minutes integer default 30)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.pr_smart_pass_credentials%rowtype; s public.pr_smart_pass_settings%rowtype; cl public.pr_check_classes%rowtype; v_result jsonb;
begin
 if not public.pr_smart_pass_admin() then raise exception 'No autorizado'; end if;
 select * into s from public.pr_smart_pass_settings where singleton for update;
 if p_action='issue' then
   if not exists(select 1 from public.pr_check_ids i where i.id=p_identity and i.enabled) then raise exception 'Identidad no habilitada'; end if;
   insert into public.pr_smart_pass_credentials(identity_id) values(p_identity) on conflict(identity_id) where revoked_at is null do nothing;
 elsif p_action='revoke' then
   update public.pr_smart_pass_credentials set active=false,revoked_at=now() where id=p_credential and revoked_at is null;
 elsif p_action='active' then
   update public.pr_smart_pass_credentials set active=p_value where id=p_credential and revoked_at is null;
 elsif p_action='programmed' then
   update public.pr_smart_pass_credentials set programmed_at=case when p_value then now() end,verified_at=case when p_value then verified_at end where id=p_credential and revoked_at is null;
 elsif p_action='verified' then
   update public.pr_smart_pass_credentials set verified_at=case when p_value then now() end where id=p_credential and revoked_at is null and programmed_at is not null;
 elsif p_action='delivered' then
   update public.pr_smart_pass_credentials set delivered_at=case when p_value then now() end where id=p_credential and revoked_at is null;
 elsif p_action='close' or (p_action='attendance' and p_value=false) then
   update public.pr_smart_pass_settings set attendance_enabled=false,class_id=null,expires_at=null,updated_at=now() where singleton;
 elsif p_action='open' then
   -- Preview explicitly limited to existing test sessions; official attendance remains unchanged.
   select * into cl from public.pr_check_classes where id=p_class and is_test and status='scheduled';
   if not found or cl.ends_at is null or now()<cl.starts_at-interval '30 minutes' or now()>=cl.ends_at then raise exception 'Seleccioná una sesión de prueba vigente'; end if;
   if p_minutes is null or p_minutes not between 1 and 120 then raise exception 'Ventana inválida'; end if;
   update public.pr_smart_pass_settings set attendance_enabled=true,class_id=cl.id,expires_at=least(cl.ends_at,now()+make_interval(mins=>p_minutes)),updated_at=now() where singleton;
 elsif p_action not in ('read') then raise exception 'Acción no disponible durante piloto privado'; end if;
 if p_action<>'read' then insert into public.pr_smart_pass_audit(actor,action,credential_id,class_id,result) values(auth.uid(),p_action,p_credential,p_class,'ok'); end if;
 select * into s from public.pr_smart_pass_settings where singleton;
 select jsonb_build_object('settings',to_jsonb(s)||jsonb_build_object('effective_attendance',s.attendance_enabled and coalesce(s.expires_at>now(),false)),
 'credentials',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'student_type',case when i.child_id is null then 'adulto' else 'kids' end,'name',coalesce(nullif(trim(concat_ws(' ',p.nombre,p.apellido)),''),k.nombre_confirmado),'photo',case when i.child_id is null then p.foto end,'group',p.grupos,'identity_enabled',i.enabled,'credential',to_jsonb(c2)) order by coalesce(p.nombre,k.nombre_confirmado)) from public.pr_check_ids i left join public.profiles p on p.id=i.profile_id left join public.pr_kids_children k on k.id=i.child_id left join public.pr_smart_pass_credentials c2 on c2.identity_id=i.id and c2.revoked_at is null where i.enabled and (k.id is not null or (p.role='alumno' and not exists(select 1 from public.pr_kids_children kc where kc.treasury_profile_id=p.id)))),'[]'::jsonb),
 'classes',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_at) from (select id,title,starts_at,ends_at,venue,audience from public.pr_check_classes where is_test and status='scheduled' and ends_at>now() and starts_at<now()+interval '24 hours') x),'[]'::jsonb),
 'artwork',coalesce((select jsonb_agg(side) from public.pr_smart_pass_artwork),'[]'::jsonb),
 'audit',coalesce((select jsonb_agg(to_jsonb(x) order by x.at desc) from (select at,action,result from public.pr_smart_pass_audit order by at desc limit 20) x),'[]'::jsonb)) into v_result;
 return v_result;
end $$;
create function public.pr_smart_pass_art(p_side text,p_data text default null) returns text language plpgsql security definer set search_path='' as $$
declare v text;
begin
 if not public.pr_smart_pass_admin() then raise exception 'No autorizado'; end if;
 if p_data is not null then insert into public.pr_smart_pass_artwork(side,data_url) values(p_side,p_data) on conflict(side) do update set data_url=excluded.data_url; end if;
 select data_url into v from public.pr_smart_pass_artwork where side=p_side;
 return v;
end $$;
create function public.pr_smart_pass_read(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.pr_smart_pass_credentials%rowtype; i public.pr_check_ids%rowtype; p public.profiles%rowtype; k public.pr_kids_children%rowtype; v jsonb;
begin
 if not public.pr_smart_pass_admin() then return jsonb_build_object('status','private'); end if;
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('status','invalid'); end if;
 select * into c from public.pr_smart_pass_credentials where token=p_token;
 if not found then return jsonb_build_object('status','invalid'); end if;
 if not c.active or c.revoked_at is not null then return jsonb_build_object('status','inactive'); end if;
 select * into i from public.pr_check_ids where id=c.identity_id and enabled;
 if not found then return jsonb_build_object('status','inactive'); end if;
 select * into p from public.profiles where id=i.profile_id;
 if i.child_id is not null then select * into k from public.pr_kids_children where id=i.child_id; end if;
 select jsonb_build_object('status','active','id',c.id,'name',case when i.child_id is null then trim(concat_ws(' ',p.nombre,p.apellido)) else k.nombre_confirmado end,'photo',case when i.child_id is null then p.foto end,'category',case when i.child_id is null then 'Adulto' else 'PR Kids' end,'groups',p.grupos,'member_since',p.miembro_desde,'verified',p.verificado,'member_status',p.estado,
 'total_attendance',(select count(*) from public.pr_check_attendance a join public.pr_check_classes cl on cl.id=a.class_id where a.identity_id=i.id and not cl.is_test and cl.status<>'cancelled'),
 'month_attendance',(select count(*) from public.pr_check_attendance a join public.pr_check_classes cl on cl.id=a.class_id where a.identity_id=i.id and not cl.is_test and cl.status<>'cancelled' and date_trunc('month',cl.starts_at at time zone 'America/Montevideo')=date_trunc('month',now() at time zone 'America/Montevideo')),
 'front',(select data_url from public.pr_smart_pass_artwork where side='front'),'back',(select data_url from public.pr_smart_pass_artwork where side='back')) into v;
 return v;
end $$;
-- Only the restricted pilot reader can write, and only in test classes. Existing QR registration
-- supplies the current eligibility checks and the unique class/identity constraint.
alter table public.pr_check_attendance drop constraint pr_check_attendance_method_check;
alter table public.pr_check_attendance add constraint pr_check_attendance_method_check check(method in ('qr','manual','smart_pass'));
create function public.pr_smart_pass_register(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.pr_smart_pass_settings%rowtype; c public.pr_smart_pass_credentials%rowtype; i public.pr_check_ids%rowtype; cl public.pr_check_classes%rowtype; v jsonb;
begin
 if not public.pr_smart_pass_admin() or not public.pr_check_staff() then raise exception 'No autorizado'; end if;
 select * into s from public.pr_smart_pass_settings where singleton for update;
 if not s.attendance_enabled or s.expires_at is null or s.expires_at<=now() then raise exception 'Modo desactivado o sesión vencida'; end if;
 select * into cl from public.pr_check_classes where id=s.class_id and is_test and status='scheduled' and ends_at>now() for share;
 if not found then raise exception 'No hay una sesión de prueba abierta'; end if;
 select * into c from public.pr_smart_pass_credentials where token=p_token and active and revoked_at is null for share;
 if not found then raise exception 'Credencial inválida o desactivada'; end if;
 select * into i from public.pr_check_ids where id=c.identity_id and enabled for share;
 if not found then raise exception 'Identidad desactivada'; end if;
 if cl.audience='kids' and i.child_id is null or cl.audience in ('principiantes','intermedios_avanzados') and i.child_id is not null then raise exception 'Categoría no elegible'; end if;
 v:=public.pr_check_register(cl.id,i.qr_token,'qr');
 if not (v->>'already_registered')::boolean then update public.pr_check_attendance set method='smart_pass' where id=(v->>'attendance_id')::uuid; end if;
 insert into public.pr_smart_pass_audit(actor,action,credential_id,class_id,result) values(auth.uid(),'register',c.id,cl.id,case when (v->>'already_registered')::boolean then 'duplicate' else 'registered' end);
 return v||jsonb_build_object('class_title',cl.title,'venue',cl.venue,'is_test',true);
end $$;
revoke all on function public.pr_smart_pass_admin(),public.pr_smart_pass_manage(text,uuid,uuid,boolean,uuid,integer),public.pr_smart_pass_art(text,text),public.pr_smart_pass_read(text),public.pr_smart_pass_register(text) from public,anon,authenticated;
grant execute on function public.pr_smart_pass_admin(),public.pr_smart_pass_manage(text,uuid,uuid,boolean,uuid,integer),public.pr_smart_pass_art(text,text),public.pr_smart_pass_read(text),public.pr_smart_pass_register(text) to authenticated;
