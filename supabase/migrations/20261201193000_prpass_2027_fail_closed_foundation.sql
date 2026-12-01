-- PR Pass 2027: additive, fail-closed commercial foundation.
-- No existing profile, membership, benefit or legacy rows are changed.
create table public.prpass_config (
 singleton boolean primary key default true check(singleton),
 catalog_enabled boolean not null default false,
 validation_enabled boolean not null default false
);
insert into public.prpass_config(singleton) values (true);
create table public.prpass_commerce_access (
 id uuid primary key default gen_random_uuid(),
 code text not null unique check(code ~ '^[a-z0-9][a-z0-9_-]{5,63}$'),
 name text not null check(length(trim(name)) between 1 and 160),
 state text not null default 'paused' check(state in ('enabled','paused','retired')),
 pin_hash text not null check(pin_hash ~ '^\$2[aby]\$'),
 failed_attempts integer not null default 0 check(failed_attempts between 0 and 5),
 locked_until timestamptz,
 created_at timestamptz not null default now()
);
create table public.prpass_commerce_benefits (
 benefit_id bigint primary key references public.prcard_benefits(id) on delete restrict,
 commerce_id uuid not null references public.prpass_commerce_access(id) on delete restrict,
 public_visible boolean not null default false,
 valid_from date,
 valid_until date,
 public_reviewed_at timestamptz,
 check(valid_from is null or valid_until is null or valid_from<=valid_until),
 check(not public_visible or public_reviewed_at is not null)
);
create index prpass_commerce_benefits_commerce_idx on public.prpass_commerce_benefits(commerce_id);
create table public.prpass_commerce_sessions (
 id uuid primary key default gen_random_uuid(),
 commerce_id uuid not null references public.prpass_commerce_access(id) on delete restrict,
 token_hash bytea not null unique check(octet_length(token_hash)=32),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '8 hours'),
 revoked_at timestamptz,
 check(expires_at>created_at and expires_at<=created_at+interval '8 hours')
);
create index prpass_sessions_commerce_idx on public.prpass_commerce_sessions(commerce_id);
create table public.prpass_disclosure_permissions (
 profile_id text primary key references public.profiles(id) on delete cascade,
 consent_scope text not null check(consent_scope='commercial_card_validation'),
 grant_kind text not null check(grant_kind in ('adult_self','verified_guardian')),
 verified_at timestamptz not null,
 verified_by text not null,
 evidence_ref text not null check(length(trim(evidence_ref))>0),
 expires_at timestamptz not null,
 revoked_at timestamptz,
 check(expires_at>verified_at)
);
create table public.prpass_lookup_log (
 id uuid primary key default gen_random_uuid(),
 commerce_id uuid not null references public.prpass_commerce_access(id) on delete restrict,
 created_at timestamptz not null default now(),
 event text not null check(event in ('login_ok','login_failed','login_locked','lookup','rate_limited','logout','session_revoked')),
 outcome text not null check(outcome in ('ok','denied','unavailable','not_found','enabled','disabled','limited')),
 masked_document text check(masked_document is null or masked_document ~ '^\*{4}[0-9]{2}$')
);
create index prpass_lookup_commerce_time_idx on public.prpass_lookup_log(commerce_id,created_at desc);
create index prpass_lookup_retention_idx on public.prpass_lookup_log(created_at);
-- Normalize only conventional punctuation. Duplicate documents remain detectable rather than silently picked.
create index prpass_document_exact_idx on public.profiles ((regexp_replace(documento,'[. -]','','g'))) where documento is not null;
alter table public.prpass_config enable row level security;
alter table public.prpass_commerce_access enable row level security;
alter table public.prpass_commerce_benefits enable row level security;
alter table public.prpass_commerce_sessions enable row level security;
alter table public.prpass_disclosure_permissions enable row level security;
alter table public.prpass_lookup_log enable row level security;
revoke all on public.prpass_config,public.prpass_commerce_access,public.prpass_commerce_benefits,public.prpass_commerce_sessions,public.prpass_disclosure_permissions,public.prpass_lookup_log from public,anon,authenticated;
grant select,insert,update,delete on public.prpass_config,public.prpass_commerce_access,public.prpass_commerce_benefits,public.prpass_commerce_sessions,public.prpass_disclosure_permissions,public.prpass_lookup_log to service_role;
-- Server-only functions use invoker rights, never grant to browser roles.
create function public.prpass_catalog() returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'commerce',c.name,'title',b.title,'description',b.description,'category',b.category,'logo',b.logo_url,'until',m.valid_until) order by b.featured desc,b.sort_order,b.id),'[]'::jsonb)
 from public.prcard_benefits b join public.prpass_commerce_benefits m on m.benefit_id=b.id join public.prpass_commerce_access c on c.id=m.commerce_id
 where (select catalog_enabled from public.prpass_config where singleton)
 and b.active and m.public_visible and m.public_reviewed_at is not null and c.state='enabled'
 and (m.valid_from is null or m.valid_from<=(now() at time zone 'America/Montevideo')::date)
 and (m.valid_until is null or m.valid_until>=(now() at time zone 'America/Montevideo')::date)
 and (b.valid_until_label is null or m.valid_until is not null);
$$;
create function public.prpass_login(p_code text,p_pin text) returns jsonb language plpgsql security invoker set search_path='' as $$
 declare c public.prpass_commerce_access%rowtype; raw_token text; t timestamptz:=clock_timestamp(); n integer;
 begin
 if not coalesce((select validation_enabled from public.prpass_config where singleton),false) then return jsonb_build_object('status','unavailable'); end if;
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
create function public.prpass_session(p_token text) returns jsonb language plpgsql security invoker set search_path='' as $$
 declare c public.prpass_commerce_access%rowtype; sid uuid; exp timestamptz; today date:=(now() at time zone 'America/Montevideo')::date;
 begin
 if not coalesce((select validation_enabled from public.prpass_config where singleton),false) then return jsonb_build_object('status','unavailable'); end if;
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
create function public.prpass_logout(p_token text) returns void language plpgsql security invoker set search_path='' as $$
 declare cid uuid;
 begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return; end if;
 select commerce_id into cid from public.prpass_commerce_sessions where token_hash=extensions.digest(p_token,'sha256');
 if not found then return; end if;
 perform 1 from public.prpass_commerce_access where id=cid for update;
 update public.prpass_commerce_sessions set revoked_at=clock_timestamp() where commerce_id=cid and token_hash=extensions.digest(p_token,'sha256') and revoked_at is null;
 if found then insert into public.prpass_lookup_log(commerce_id,event,outcome) values(cid,'logout','ok'); end if;
 end;
$$;
-- Retention is callable only from a trusted scheduler; scheduler itself must be installed and verified before release.
create function public.prpass_purge() returns void language sql security invoker set search_path='' as $$
 delete from public.prpass_lookup_log where created_at<now()-interval '90 days';
 delete from public.prpass_commerce_sessions where expires_at<now()-interval '1 day';
$$;
revoke all on function public.prpass_catalog(),public.prpass_login(text,text),public.prpass_session(text),public.prpass_logout(text),public.prpass_purge() from public,anon,authenticated;
grant execute on function public.prpass_catalog(),public.prpass_login(text,text),public.prpass_session(text),public.prpass_logout(text),public.prpass_purge() to service_role;
