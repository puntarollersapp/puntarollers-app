-- REVIEW ONLY. Not a migration. No schedules or provider setup.
-- Apply in isolated environment only after review. Enqueue defaults OFF.
begin;
create table public.pr_mail_2027_config (
  singleton boolean primary key default true check(singleton),
  capture_payments boolean not null default false,
  monthly_enabled boolean not null default false
);
insert into public.pr_mail_2027_config default values;
create table public.pr_mail_2027_preferences (
  profile_id text primary key, monthly_opt_in boolean not null default false
);
create table public.pr_mail_2027_outbox (
  id uuid primary key default gen_random_uuid(),
  kind text not null check(kind in ('receipt','recap')),
  profile_id text not null,
  period date not null check(period>='2027-01-01' and extract(day from period)=1),
  source jsonb not null,
  state text not null default 'pending' check(state in ('pending','leased','retry','sent','review','skipped')),
  message jsonb,
  created_at timestamptz not null default now(),
  next_attempt_at timestamptz not null default now(),
  first_attempt_at timestamptz,
  lease_token uuid,
  lease_until timestamptz,
  attempts int not null default 0,
  reason text,
  provider_id text,
  sent_at timestamptz,
  unique(kind,profile_id,period)
);
alter table public.pr_mail_2027_config enable row level security;
alter table public.pr_mail_2027_preferences enable row level security;
alter table public.pr_mail_2027_outbox enable row level security;
revoke all on public.pr_mail_2027_config, public.pr_mail_2027_preferences,public.pr_mail_2027_outbox from public,anon,authenticated;
grant select,insert,update on public.pr_mail_2027_config,public.pr_mail_2027_preferences,public.pr_mail_2027_outbox to service_role;
-- Narrow privileged trigger: no caller-supplied identity, no external communication.
-- The legacy payment RPC and membership assignment operate in one transaction.
create function public.pr_mail_2027_capture_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.pr_mail_2027_config where singleton and capture_payments) then return new; end if;
 if new.estado='pagado' and new.modalidad_2027 in ('standard','libre','vip')
  and new.periodo>=date '2027-01-01' and extract(day from new.periodo)=1
  and new.fecha_pago is not null and new.monto>0 and new.monto<=1000000
  and (new.modalidad_2027='standard' or (new.modalidad_2027='libre' and new.monto=2000) or (new.modalidad_2027='vip' and new.monto=2200))
 then
   -- Do not silently replace the immutable confirmed payment snapshot.
   insert into public.pr_mail_2027_outbox(kind,profile_id,period,source)
   values('receipt',new.alumno_id::text,new.periodo,jsonb_build_object('payment_id',new.id,'estado',new.estado,'modalidad_2027',new.modalidad_2027,'periodo',new.periodo,'monto',new.monto,'fecha_pago',new.fecha_pago))
   on conflict(kind,profile_id,period) do nothing;
 end if;
 return new;
end
$$;
revoke all on function public.pr_mail_2027_capture_receipt() from public,anon,authenticated;
create trigger pr_mail_2027_receipt after insert or update of estado,modalidad_2027
on public.pr_mensualidades for each row execute function public.pr_mail_2027_capture_receipt();
-- Service-only monthly snapshot. One profile at a time. Exact own identity
-- and optional summary authorization checked at generation AND before send.
create function public.pr_mail_2027_recap_snapshot(p_profile text,p_start date,p_end date)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare s timestamptz:=p_start::timestamp at time zone 'America/Montevideo';
 e timestamptz:=p_end::timestamp at time zone 'America/Montevideo';
 str jsonb; hw jsonb; att jsonb; a bigint; b bigint;
begin
 if p_start<date '2027-01-01' or extract(day from p_start)<>1 or p_end<>(p_start+interval '1 month')::date then raise exception 'invalid period'; end if;
 if not exists(select 1 from public.pr_mail_2027_preferences where profile_id=p_profile and monthly_opt_in) then raise exception 'not opted in'; end if;
 if not exists(select 1 from public.profiles p where p.id::text=p_profile and p.role='alumno' and p.auth_user_id is not null and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id)) then raise exception 'profile unavailable'; end if;
 if not exists(select 1 from public.pr_strava_connections where alumno_id::text=p_profile and conectado) then
   str:=jsonb_build_object('status','not_connected','km',null);
 elsif not exists(select 1 from public.pr_strava_connections where alumno_id::text=p_profile and conectado and ultima_sincronizacion is not null and ultimo_error is null) then
   str:=jsonb_build_object('status','unavailable','km',null);
 else
   select jsonb_build_object('status','ok','km',coalesce(sum(distancia_metros),0)/1000.0) into str
    from public.pr_inline_skate_activities where alumno_id::text=p_profile and fuente='strava' and eliminada=false and fecha_inicio>=s and fecha_inicio<e;
 end if;
 if exists(select 1 from public.pr_training_v2_cycles c join public.pr_training_v2_assignments a on a.cycle_id=c.id where c.cycle_month=p_start and a.profile_id::text=p_profile) then
   select count(*),count(*) filter(where exists(select 1 from public.pr_training_v2_submissions sub where sub.assignment_duty_id=ad.id and sub.profile_id::text=p_profile and sub.status='approved'))
   into a,b from public.pr_training_v2_cycles c join public.pr_training_v2_assignments ass on ass.cycle_id=c.id join public.pr_training_v2_assignment_duties ad on ad.assignment_id=ass.id
   where c.cycle_month=p_start and ass.profile_id::text=p_profile;
   hw:=jsonb_build_object('status','ok','assigned',a,'completed',b);
 else hw:=jsonb_build_object('status','unavailable','assigned',null,'completed',null);end if;
 if exists(select 1 from public.pr_check_ids where profile_id::text=p_profile and child_id is null) then
 select jsonb_build_object('status','ok','count',count(*)) into att from public.pr_check_attendance a join public.pr_check_classes c on c.id=a.class_id join public.pr_check_ids i on i.id=a.identity_id
 where i.profile_id::text=p_profile and c.status<>'cancelled' and c.is_test=false and c.starts_at>=s and c.starts_at<e;
 else att:=jsonb_build_object('status','unavailable','count',null); end if;
 return jsonb_build_object('profile_id',p_profile,'period_start',p_start,'period_end',p_end,'strava',str,'homework',hw,'attendance',att);
end $$;
revoke all on function public.pr_mail_2027_recap_snapshot(text,date,date) from public,anon,authenticated;
grant execute on function public.pr_mail_2027_recap_snapshot(text,date,date) to service_role;
-- Atomic bounded claims. Never re-send automatically beyond provider idempotency window.
create function public.pr_mail_2027_claim(p_limit int default 10)
returns setof public.pr_mail_2027_outbox language plpgsql security invoker set search_path='' as $$
begin
 update public.pr_mail_2027_outbox set state='review',reason='retry_window_closed',lease_token=null,lease_until=null
 where state in ('retry','leased') and (first_attempt_at<now()-interval '20 hours' or attempts>=5) and (lease_until is null or lease_until<=now());
 return query with selected as (
   select id from public.pr_mail_2027_outbox where (state in ('pending','retry') or (state='leased' and lease_until<=now()))
    and next_attempt_at<=now() and attempts<5 and (first_attempt_at is null or first_attempt_at>now()-interval '20 hours')
   order by created_at limit greatest(1,least(coalesce(p_limit,10),20)) for update skip locked
 ) update public.pr_mail_2027_outbox o set state='leased',lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',attempts=o.attempts+1,first_attempt_at=coalesce(o.first_attempt_at,now())
 from selected where selected.id=o.id returning o.*;
end $$;
revoke all on function public.pr_mail_2027_claim(int) from public,anon,authenticated;
grant execute on function public.pr_mail_2027_claim(int) to service_role;
-- The worker persists the exact rendered message before the first provider call.
-- Every write is fenced by the active lease token; stale workers cannot finish.
create function public.pr_mail_2027_prepare(p_id uuid,p_token uuid,p_message jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare m jsonb;
begin
 update public.pr_mail_2027_outbox set message=coalesce(message,p_message)
 where id=p_id and state='leased' and lease_token=p_token and lease_until>now()
 returning message into m;
 if not found then raise exception 'lease lost'; end if;
 return m;
end $$;
create function public.pr_mail_2027_complete(p_id uuid,p_token uuid,p_state text,p_provider text default null,p_reason text default null)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if p_state not in ('sent','retry','review','skipped') or (p_state='sent' and nullif(p_provider,'') is null) then raise exception 'invalid completion'; end if;
 update public.pr_mail_2027_outbox set state=case when p_state='retry' and attempts>=5 then 'review' else p_state end,
 provider_id=case when p_state='sent' then p_provider else null end,
 reason=p_reason, sent_at=case when p_state='sent' then now() end,
 message=case when p_state in ('sent','skipped') then null else message end,
 lease_token=null,lease_until=null,next_attempt_at=now()+make_interval(mins=>least(attempts*5,30))
 where id=p_id and state='leased' and lease_token=p_token and lease_until>now();
 return found;
end $$;
revoke all on function public.pr_mail_2027_prepare(uuid,uuid,jsonb),public.pr_mail_2027_complete(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.pr_mail_2027_prepare(uuid,uuid,jsonb),public.pr_mail_2027_complete(uuid,uuid,text,text,text) to service_role;
commit;
