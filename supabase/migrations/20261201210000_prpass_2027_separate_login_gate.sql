-- Independent, non-personal commercial login; disclosure stays closed.
alter table public.prpass_config add column login_enabled boolean not null default false;
create or replace function public.prpass_login(p_code text,p_pin text) returns jsonb language plpgsql security invoker set search_path='' as $$
 declare c public.prpass_commerce_access%rowtype; raw_token text; t timestamptz:=clock_timestamp(); n integer;
 begin
 if not coalesce((select login_enabled from public.prpass_config where singleton),false) then return jsonb_build_object('status','unavailable'); end if;
 if p_code is null or p_pin is null or p_code !~ '^[a-z0-9][a-z0-9_-]{5,63}$' or p_pin !~ '^[0-9]{8,12}$' then return jsonb_build_object('status','denied'); end if;
 select * into c from public.prpass_commerce_access where code=p_code for update;
 if not found then return jsonb_build_object('status','denied'); end if;
 if c.state<>'enabled' then return jsonb_build_object('status','denied'); end if;
 if c.locked_until>t then return jsonb_build_object('status','denied'); end if;
 if extensions.crypt(p_pin,c.pin_hash) is distinct from c.pin_hash then
   n:=case when c.locked_until is not null and c.locked_until<=t then 1 else least(c.failed_attempts+1,5) end;
   update public.prpass_commerce_access set failed_attempts=n,locked_until=case when n>=5 then t+interval '15 minutes' else null end where id=c.id;
   insert into public.prpass_lookup_log(commerce_id,event,outcome) values(c.id,case when n>=5 then 'login_locked' else 'login_failed' end,'denied');
   return jsonb_build_object('status','denied');
 end if;
 update public.prpass_commerce_access set failed_attempts=0,locked_until=null where id=c.id;
 raw_token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into public.prpass_commerce_sessions(commerce_id,token_hash,created_at,expires_at) values(c.id,extensions.digest(raw_token,'sha256'),t,t+interval '8 hours');
 insert into public.prpass_lookup_log(commerce_id,event,outcome) values(c.id,'login_ok','ok');
 return jsonb_build_object('status','ok','token',raw_token,'commerce',c.name,'expires_at',t+interval '8 hours');
 end;
$$;
create or replace function public.prpass_session(p_token text) returns jsonb language plpgsql security invoker set search_path='' as $$
 declare c public.prpass_commerce_access%rowtype; sid uuid; exp timestamptz; today date:=(now() at time zone 'America/Montevideo')::date;
 begin
 if not coalesce((select login_enabled from public.prpass_config where singleton),false) then return jsonb_build_object('status','unavailable'); end if;
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('status','denied'); end if;
 select s.commerce_id into sid from public.prpass_commerce_sessions s where s.token_hash=extensions.digest(p_token,'sha256');
 if not found then return jsonb_build_object('status','denied'); end if;
 select * into c from public.prpass_commerce_access where id=sid for update;
 if not found or c.state<>'enabled' then return jsonb_build_object('status','denied'); end if;
 select s.expires_at into exp from public.prpass_commerce_sessions s where s.commerce_id=c.id and s.token_hash=extensions.digest(p_token,'sha256') and s.revoked_at is null and s.expires_at>clock_timestamp() for update;
 if not found then return jsonb_build_object('status','denied'); end if;
 return jsonb_build_object('status','ok','commerce',c.name,'expires_at',exp,'benefits',coalesce((select jsonb_agg(jsonb_build_object('title',b.title,'description',b.description,'until',m.valid_until)) from public.prcard_benefits b join public.prpass_commerce_benefits m on m.benefit_id=b.id where m.commerce_id=c.id and b.active and (m.valid_from is null or m.valid_from<=today) and (m.valid_until is null or m.valid_until>=today) and (b.valid_until_label is null or m.valid_until is not null)),'[]'::jsonb));
 end;
$$;
create or replace function public.prpass_login_limited(p_code text,p_pin text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare t timestamptz:=clock_timestamp(); n integer;
begin
 if not coalesce((select login_enabled from public.prpass_config where singleton),false) then return jsonb_build_object('status','unavailable'); end if;
 update public.prpass_login_budget set attempts=case when window_start<=t-interval '1 minute' then 1 else attempts+1 end,window_start=case when window_start<=t-interval '1 minute' then t else window_start end
 where singleton and (window_start<=t-interval '1 minute' or attempts<60) returning attempts into n;
 if not found then return jsonb_build_object('status','limited'); end if;
 return public.prpass_login(p_code,p_pin);
end;
$$;
