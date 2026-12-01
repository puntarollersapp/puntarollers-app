-- PR Pass 2027: commercial administration. No release switch is exposed.
create function public.prpass_admin_manage(p_actor uuid,p_action text,p_id uuid default null,p_name text default null,p_state text default null,p_benefit bigint default null,p_visible boolean default null,p_from date default null,p_until date default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare c public.prpass_commerce_access%rowtype; pin text; b integer; code_text text; actor_id text;
begin
 select id into actor_id from public.profiles where auth_user_id=p_actor and role='admin' and acceso_habilitado is distinct from false;
 if not found then return jsonb_build_object('status','denied'); end if;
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
revoke all on function public.prpass_admin_manage(uuid,text,uuid,text,text,bigint,boolean,date,date) from public,anon,authenticated;
grant execute on function public.prpass_admin_manage(uuid,text,uuid,text,text,bigint,boolean,date,date) to service_role;
-- Global budget for expensive authentication calls. No IP header trust or user identifiers.
create table public.prpass_login_budget(singleton boolean primary key default true check(singleton),window_start timestamptz not null default now(),attempts integer not null default 0 check(attempts>=0));
insert into public.prpass_login_budget(singleton) values(true);
alter table public.prpass_login_budget enable row level security;
revoke all on public.prpass_login_budget from public,anon,authenticated;
grant select,update on public.prpass_login_budget to service_role;
create function public.prpass_login_limited(p_code text,p_pin text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare t timestamptz:=clock_timestamp(); n integer;
begin
 if not coalesce((select validation_enabled from public.prpass_config where singleton),false) then return jsonb_build_object('status','unavailable'); end if;
 update public.prpass_login_budget set attempts=case when window_start<=t-interval '1 minute' then 1 else attempts+1 end,window_start=case when window_start<=t-interval '1 minute' then t else window_start end
 where singleton and (window_start<=t-interval '1 minute' or attempts<60) returning attempts into n;
 if not found then return jsonb_build_object('status','limited'); end if;
 return public.prpass_login(p_code,p_pin);
end;
$$;
revoke all on function public.prpass_login_limited(text,text) from public,anon,authenticated;
grant execute on function public.prpass_login_limited(text,text) to service_role;
