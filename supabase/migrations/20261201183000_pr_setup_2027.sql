-- Private preparation desk: one Smart Pass and two independent equipment URLs per PR Check identity.
alter table public.pr_track_items add column if not exists setup_privacy boolean not null default false;
create table public.pr_setup_2027 (
 identity_id uuid primary key references public.pr_check_ids(id) on delete cascade,
 qr_verified_at timestamptz, qr_verified_token uuid,
 credential_id uuid references public.pr_smart_pass_credentials(id) on delete set null,
 card_programmed_at timestamptz, delivered_at timestamptz,
 updated_at timestamptz not null default now()
);
create table public.pr_setup_2027_slots (
 identity_id uuid not null references public.pr_setup_2027(identity_id) on delete cascade,
 slot integer not null check(slot in (1,2)),
 item_id uuid unique references public.pr_track_items(id) on delete set null,
 tag_id uuid unique references public.pr_track_tags(id) on delete set null,
 programmed_at timestamptz,
 primary key(identity_id,slot)
);
alter table public.pr_setup_2027 enable row level security;
alter table public.pr_setup_2027_slots enable row level security;
revoke all on public.pr_setup_2027,public.pr_setup_2027_slots from public,anon,authenticated;

create or replace function public.pr_setup_2027_manage(p_action text default 'list',p_identity uuid default null,p_qr text default null,p_choice1 uuid default null,p_choice2 uuid default null,p_slot integer default null,p_value boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare i public.pr_check_ids%rowtype; p public.profiles%rowtype; x public.pr_setup_2027%rowtype; c public.pr_smart_pass_credentials%rowtype; t public.pr_track_items%rowtype; tag public.pr_track_tags%rowtype; sl public.pr_setup_2027_slots%rowtype; chosen uuid; n integer; matched boolean; out_slots jsonb; candidates jsonb; out_card jsonb; roster jsonb;
begin
 if not public.pr_smart_pass_admin() then raise exception 'No autorizado'; end if;
 if p_action='list' then
   select coalesce(jsonb_agg(jsonb_build_object('id',i2.id,'name',trim(concat_ws(' ',p2.nombre,p2.apellido)),'photo',p2.foto,'groups',p2.grupos,'state',p2.estado,'stage',case when s.delivered_at is not null then 'delivered' when s.credential_id is not null then 'prepared' when s.qr_verified_token=i2.qr_token then 'verified' else 'pending' end) order by p2.nombre,p2.apellido),'[]'::jsonb) into roster
   from public.pr_check_ids i2 join public.profiles p2 on p2.id=i2.profile_id left join public.pr_setup_2027 s on s.identity_id=i2.id
   where i2.enabled and i2.child_id is null and p2.role='alumno' and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p2.id);
   return jsonb_build_object('students',roster);
 end if;
 if p_action not in ('read','verify','prepare','mark','deliver') then raise exception 'Acción no disponible'; end if;
 select ids.* into i from public.pr_check_ids ids join public.profiles p2 on p2.id=ids.profile_id where ids.id=p_identity and ids.enabled and ids.child_id is null and p2.role='alumno' and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p2.id) for update of ids;
 if not found then raise exception 'Alumno adulto habilitado no disponible'; end if;
 select * into p from public.profiles where id=i.profile_id;
 select * into x from public.pr_setup_2027 where identity_id=i.id for update;
 if p_action='verify' then
   matched:=false;
   if p_qr is not null and trim(p_qr) ~* '^PRCHECK:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
     matched:=substring(trim(p_qr) from 9)::uuid=i.qr_token;
   end if;
   if matched then
     insert into public.pr_setup_2027(identity_id,qr_verified_at,qr_verified_token) values(i.id,now(),i.qr_token)
     on conflict(identity_id) do update set qr_verified_at=now(),qr_verified_token=excluded.qr_verified_token,updated_at=now();
   elsif x.delivered_at is null then
     update public.pr_setup_2027 set qr_verified_at=null,qr_verified_token=null,updated_at=now() where identity_id=i.id;
   end if;
 elsif p_action in ('prepare','mark','deliver') then
   if x.qr_verified_token is distinct from i.qr_token or x.qr_verified_at is null then raise exception 'Primero verificá el QR original del alumno'; end if;
   if x.delivered_at is not null and p_action<>'prepare' then raise exception 'Kit ya entregado'; end if;
   if p_action='prepare' then
     if x.credential_id is null and not exists(select 1 from public.pr_setup_2027_slots where identity_id=i.id) then
       if p_choice1 is not null and p_choice1=p_choice2 then raise exception 'Los dos NFC necesitan Track ID diferentes'; end if;
       select * into c from public.pr_smart_pass_credentials where identity_id=i.id and revoked_at is null;
       if not found then
         perform public.pr_smart_pass_manage(p_action=>'issue',p_identity=>i.id);
         select * into c from public.pr_smart_pass_credentials where identity_id=i.id and revoked_at is null;
       end if;
       if c.id is null or not c.active then raise exception 'Credencial Smart Pass inactiva; revisala en Gestionar tarjetas'; end if;
       update public.pr_setup_2027 set credential_id=c.id,updated_at=now() where identity_id=i.id;
       for n in 1..2 loop
         chosen:=case when n=1 then p_choice1 else p_choice2 end;
         if chosen is null then
           t:=public.pr_track_admin_create_item(i.profile_id,'PR Tracking · NFC '||n,'otro');
           update public.pr_track_items set setup_privacy=true,mostrar_nombre=false,mostrar_telefono=false,mostrar_email=false,mostrar_ciudad=false where id=t.id returning * into t;
           select * into tag from public.pr_track_tags where item_id=t.id and estado='assigned' order by created_at limit 1;
         else
           select * into t from public.pr_track_items where id=chosen and alumno_id=i.profile_id and estado in ('draft','active','lost') for update;
           if not found or exists(select 1 from public.pr_setup_2027_slots where item_id=chosen) then raise exception 'Track ID existente no disponible para este alumno'; end if;
           tag:=public.pr_track_admin_add_tag(t.id,'Kit 2027 · NFC '||n);
         end if;
         if tag.id is null then raise exception 'No se pudo preparar el chip'; end if;
         insert into public.pr_setup_2027_slots(identity_id,slot,item_id,tag_id) values(i.id,n,t.id,tag.id);
       end loop;
     end if;
   else
     select * into c from public.pr_smart_pass_credentials where id=x.credential_id and identity_id=i.id and active and revoked_at is null for update;
     if not found then raise exception 'Smart Pass cambió o está inactiva; revisá el kit'; end if;
     if (select count(*) from public.pr_setup_2027_slots ss join public.pr_track_items ti on ti.id=ss.item_id and ti.alumno_id=i.profile_id and ti.estado in ('draft','active','lost') join public.pr_track_tags tt on tt.id=ss.tag_id and tt.item_id=ti.id and tt.estado in ('assigned','active') where ss.identity_id=i.id)<>2 then raise exception 'Los chips del kit requieren revisión'; end if;
     if p_action='mark' then
       if p_slot is null or p_slot not in (0,1,2) or p_value is null then raise exception 'Confirmación inválida'; end if;
       if p_slot=0 then
         update public.pr_setup_2027 set card_programmed_at=case when p_value then coalesce(card_programmed_at,now()) end,updated_at=now() where identity_id=i.id;
         if p_value then perform public.pr_smart_pass_manage(p_action=>'programmed',p_credential=>c.id,p_value=>true); end if;
       else
         update public.pr_setup_2027_slots set programmed_at=case when p_value then coalesce(programmed_at,now()) end where identity_id=i.id and slot=p_slot;
       end if;
     elsif p_action='deliver' then
       if x.card_programmed_at is null or (select count(*) from public.pr_setup_2027_slots where identity_id=i.id and programmed_at is not null)<>2 then raise exception 'Confirmá la grabación de los tres chips'; end if;
       for sl in select * from public.pr_setup_2027_slots where identity_id=i.id order by slot loop
         select * into t from public.pr_track_items where id=sl.item_id and alumno_id=i.profile_id for update;
         if t.estado='draft' then perform public.pr_track_set_state(t.id,'active'); end if;
         update public.pr_track_tags set estado='active',updated_at=now() where id=sl.tag_id and estado='assigned';
       end loop;
       perform public.pr_smart_pass_manage(p_action=>'delivered',p_credential=>c.id,p_value=>true);
       update public.pr_setup_2027 set delivered_at=now(),updated_at=now() where identity_id=i.id;
     end if;
   end if;
 end if;
 select * into x from public.pr_setup_2027 where identity_id=i.id;
 select jsonb_build_object('id',cc.id,'url','https://www.puntarollers.com/pass/'||cc.token,'active',cc.active and cc.revoked_at is null,'programmed',x.card_programmed_at is not null) into out_card from public.pr_smart_pass_credentials cc where cc.id=x.credential_id and cc.identity_id=i.id;
 select coalesce(jsonb_agg(jsonb_build_object('slot',ss.slot,'id',ti.id,'name',ti.nombre,'state',ti.estado,'url',case when ti.alumno_id=i.profile_id and ti.estado in ('draft','active','lost') and tt.estado in ('assigned','active') then 'https://www.puntarollers.com/t/'||ti.public_id end,'programmed',ss.programmed_at is not null) order by ss.slot),'[]'::jsonb) into out_slots from public.pr_setup_2027_slots ss left join public.pr_track_items ti on ti.id=ss.item_id and ti.alumno_id=i.profile_id left join public.pr_track_tags tt on tt.id=ss.tag_id and tt.item_id=ti.id where ss.identity_id=i.id;
 select coalesce(jsonb_agg(jsonb_build_object('id',ti.id,'name',ti.nombre,'type',ti.tipo,'state',ti.estado) order by ti.created_at),'[]'::jsonb) into candidates from public.pr_track_items ti where ti.alumno_id=i.profile_id and ti.estado in ('draft','active','lost') and not exists(select 1 from public.pr_setup_2027_slots ss where ss.item_id=ti.id);
 return jsonb_build_object('student',jsonb_build_object('id',i.id,'name',trim(concat_ws(' ',p.nombre,p.apellido)),'photo',p.foto,'document',p.documento,'groups',p.grupos,'state',p.estado,'has_login',p.auth_user_id is not null),'qr_verified',coalesce(x.qr_verified_token=i.qr_token and x.qr_verified_at is not null,false),'qr_match',matched,'delivered_at',x.delivered_at,'card',out_card,'slots',out_slots,'candidates',candidates);
end $$;
revoke all on function public.pr_setup_2027_manage(text,uuid,text,uuid,uuid,integer,boolean) from public,anon,authenticated;
grant execute on function public.pr_setup_2027_manage(text,uuid,text,uuid,uuid,integer,boolean) to authenticated;

-- Preserve legacy Track IDs. Newly issued kit IDs honor contact choices rather than publishing profile data automatically.
create or replace function public.pr_track_public(p_public_id text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare i public.pr_track_items;p public.profiles;enforcement boolean:=false;due public.pr_mensualidades;allowed boolean:=false;
begin
 select * into i from public.pr_track_items where public_id=p_public_id limit 1;
 if i.id is null then return jsonb_build_object('status','not_found'); end if;
 select * into p from public.profiles where id=i.alumno_id limit 1;
 select coalesce(enforcement_enabled,false) into enforcement from public.pr_tesoreria_config where id=1;
 select * into due from public.pr_mensualidades where alumno_id=i.alumno_id and periodo=date_trunc('month',timezone('America/Montevideo',now()))::date limit 1;
 allowed:=i.estado in ('active','lost') and coalesce(p.acceso_habilitado,true)
 and (coalesce(p.exento_mensualidad,false) or p.role in ('admin','profesor') or not enforcement or extract(day from timezone('America/Montevideo',now()))::int<11 or lower(coalesce(due.estado,'')) in ('pagado','bonificado','acuerdo') or coalesce(due.gracia_hasta,due.vencimiento)>=timezone('America/Montevideo',now())::date);
 if not allowed then return jsonb_build_object('status','paused','public_id',i.public_id); end if;
 return jsonb_build_object('status',i.estado,'public_id',i.public_id,
 'item',jsonb_build_object('tipo',i.tipo,'marca',i.marca,'modelo',i.modelo,'color',i.color,'descripcion',i.descripcion,'foto_url',i.foto_url,'detalles',coalesce(i.detalles,'{}'::jsonb)),
 'owner',jsonb_strip_nulls(jsonb_build_object(
 'nombre',case when not i.setup_privacy or i.mostrar_nombre then p.nombre end,
 'apellido',case when not i.setup_privacy or i.mostrar_nombre then p.apellido end,
 'foto',case when not i.setup_privacy or i.mostrar_nombre then p.foto end,
 'telefono',case when not i.setup_privacy or i.mostrar_telefono then p.telefono end,
 'ciudad',case when not i.setup_privacy or i.mostrar_ciudad then p.ciudad end,
 'email',case when not i.setup_privacy or i.mostrar_email then p.email end)));
end $$;
