-- The PR Pass admin role must not be derived solely from editable profile fields.
create table public.prpass_admin_access (
 auth_user_id uuid primary key references auth.users(id) on delete cascade,
 granted_at timestamptz not null default now(),
 revoked_at timestamptz
);
alter table public.prpass_admin_access enable row level security;
revoke all on public.prpass_admin_access from public,anon,authenticated;
grant select,insert,update,delete on public.prpass_admin_access to service_role;
create function public.prpass_is_admin(p_actor uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.prpass_admin_access a join public.profiles p on p.auth_user_id=a.auth_user_id
 where a.auth_user_id=p_actor and a.revoked_at is null and p.role='admin' and p.acceso_habilitado is distinct from false)
$$;
revoke all on function public.prpass_is_admin(uuid) from public,anon,authenticated;
grant execute on function public.prpass_is_admin(uuid) to service_role;
-- No grants are seeded. Identity verification is required for enrollment.

create or replace function public.prpass_admin_manage(p_actor uuid,p_action text,p_id uuid default null,p_name text default null,p_state text default null,p_benefit bigint default null,p_visible boolean default null,p_from date default null,p_until date default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare c public.prpass_commerce_access%rowtype; pin text; b integer; code_text text; actor_id text;
begin
 if not public.prpass_is_admin(p_actor) then return jsonb_build_object('status','denied'); end if;
 if p_action='create' then
   if p_name is null or length(trim(p_name)) not between 1 and 160 then return jsonb_build_object('status','invalid'); end if;
   if p_benefit is not null and not exists(select 1 from public.prcard_benefits where id=p_benefit) then return jsonb_build_object('status','invalid'); end if;
   -- Rejection sampling avoids bias in decimal PIN digits. Generated only server-side.
   pin:='';
   while length(pin)<12 loop
     b:=get_byte(extensions.gen_random_bytes(1),0);
     if b<250 then pin:=pin||(b%10)::text; end if;
   end loop;
   code_text:='pr-'||encode(extensions.gen_random_bytes(12),'hex');
   insert into public.prpass_commerce_access(code,name,pin_hash) values(code_text,trim(p_name),extensions.crypt(pin,extensions.gen_salt('bf',10))) returning * into c;
   if p_benefit is not null then
     insert into public.prpass_commerce_benefits(benefit_id,commerce_id) values(p_benefit,c.id);
   end if;
   return jsonb_build_object('status','ok','id',c.id,'code',c.code,'pin',pin);
 end if;
 select * into c from public.prpass_commerce_access where id=p_id for update;
 if not found then return jsonb_build_object('status','invalid'); end if;
 if p_action='rename' then
   if p_name is null or length(trim(p_name)) not between 1 and 160 then return jsonb_build_object('status','invalid'); end if;
   update public.prpass_commerce_access set name=trim(p_name) where id=c.id;
 elsif p_action='state' then
   if p_state is null or p_state not in ('enabled','paused','retired') then return jsonb_build_object('status','invalid'); end if;
   update public.prpass_commerce_access set state=p_state where id=c.id;
   if p_state<>'enabled' then
     update public.prpass_commerce_sessions set revoked_at=clock_timestamp() where commerce_id=c.id and revoked_at is null;
     insert into public.prpass_lookup_log(commerce_id,event,outcome) values(c.id,'session_revoked','ok');
   end if;
 elsif p_action='unlock' then
   update public.prpass_commerce_access set failed_attempts=0,locked_until=null where id=c.id;
 elsif p_action='revoke' then
   update public.prpass_commerce_sessions set revoked_at=clock_timestamp() where commerce_id=c.id and revoked_at is null;
   insert into public.prpass_lookup_log(commerce_id,event,outcome) values(c.id,'session_revoked','ok');
 elsif p_action='rotate' then
   pin:='';
   while length(pin)<12 loop
     b:=get_byte(extensions.gen_random_bytes(1),0);
     if b<250 then pin:=pin||(b%10)::text; end if;
   end loop;
   update public.prpass_commerce_access set pin_hash=extensions.crypt(pin,extensions.gen_salt('bf',10)),failed_attempts=0,locked_until=null where id=c.id;
   update public.prpass_commerce_sessions set revoked_at=clock_timestamp() where commerce_id=c.id and revoked_at is null;
   insert into public.prpass_lookup_log(commerce_id,event,outcome) values(c.id,'session_revoked','ok');
   return jsonb_build_object('status','ok','id',c.id,'code',c.code,'pin',pin);
 elsif p_action='benefit' then
   if p_benefit is null or p_visible is null or (p_from is not null and p_until is not null and p_from>p_until) then return jsonb_build_object('status','invalid'); end if;
   if not exists(select 1 from public.prcard_benefits where id=p_benefit) then return jsonb_build_object('status','invalid'); end if;
   -- Do not silently transfer offers between merchants.
   insert into public.prpass_commerce_benefits(benefit_id,commerce_id,public_visible,valid_from,valid_until,public_reviewed_at)
   values(p_benefit,c.id,p_visible,p_from,p_until,case when p_visible then clock_timestamp() end)
   on conflict(benefit_id) do update set public_visible=excluded.public_visible,valid_from=excluded.valid_from,valid_until=excluded.valid_until,public_reviewed_at=excluded.public_reviewed_at
   where public.prpass_commerce_benefits.commerce_id=c.id;
   if not found then return jsonb_build_object('status','conflict'); end if;
 else return jsonb_build_object('status','invalid');
 end if;
 return jsonb_build_object('status','ok','id',c.id);
end;
$$;

create or replace function public.prpass_admin_create_benefit(p_actor uuid,p_commerce uuid,p_title text,p_description text,p_category text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare merchant public.prpass_commerce_access%rowtype; new_id bigint;
begin
 if not public.prpass_is_admin(p_actor) then return jsonb_build_object('status','denied'); end if;
 if p_title is null or length(trim(p_title)) not between 1 and 200 or length(coalesce(p_description,''))>2000 or length(coalesce(p_category,''))>120 then return jsonb_build_object('status','invalid'); end if;
 select * into merchant from public.prpass_commerce_access where id=p_commerce for update;
 if not found or merchant.state='retired' then return jsonb_build_object('status','invalid'); end if;
 insert into public.prcard_benefits(commerce,title,description,category,active)
 values(merchant.name,trim(p_title),nullif(trim(p_description),''),nullif(trim(p_category),''),false) returning id into new_id;
 insert into public.prpass_commerce_benefits(benefit_id,commerce_id) values(new_id,merchant.id);
 return jsonb_build_object('status','ok','benefit_id',new_id);
end;
$$;

create or replace function public.prpass_admin_logo(p_actor uuid,p_commerce uuid,p_benefit bigint,p_path text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare old_path text;
begin
 if not public.prpass_is_admin(p_actor) then return jsonb_build_object('status','denied'); end if;
 if p_path is null or p_path !~ ('^'||p_commerce::text||'/[0-9a-f-]{36}\.png$') then return jsonb_build_object('status','invalid'); end if;
 perform 1 from public.prpass_commerce_access where id=p_commerce and state<>'retired' for update;
 if not found then return jsonb_build_object('status','invalid'); end if;
 select logo_path into old_path from public.prpass_commerce_benefits where commerce_id=p_commerce and benefit_id=p_benefit for update;
 if not found then return jsonb_build_object('status','invalid'); end if;
 update public.prpass_commerce_benefits set logo_path=p_path,public_visible=false,public_reviewed_at=null where commerce_id=p_commerce and benefit_id=p_benefit;
 return jsonb_build_object('status','ok','old_path',old_path);
end;
$$;
