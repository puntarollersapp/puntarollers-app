-- Membership choice is a REQUEST, separate from payments and class assignments.
-- No existing financial, attendance, or profile row is modified.
begin;
create schema pr_membership_choice_private;
revoke all on schema pr_membership_choice_private from public,anon,authenticated;
create table pr_membership_choice_private.requests(
 profile_id text not null references public.profiles(id) on delete cascade,
 periodo date not null check(periodo>=date '2027-01-01' and extract(day from periodo)=1),
 plan text not null check(plan in ('standard','libre','vip')),
 monday_id uuid references public.pr_check_schedule(id),
 wednesday_id uuid not null references public.pr_check_schedule(id),
 saturday_id uuid not null references public.pr_check_schedule(id),
 updated_at timestamptz not null default now(),
 primary key(profile_id,periodo),
 check((plan='standard' and monday_id is null) or (plan in ('libre','vip') and monday_id is not null))
);
alter table pr_membership_choice_private.requests enable row level security;
revoke all on pr_membership_choice_private.requests from public,anon,authenticated;
create index membership_requests_period_2027_idx on pr_membership_choice_private.requests(periodo);

-- Eligibility is identical to the adult own-fee profile notice; a current authenticated,
-- enabled account is required. This never grants access or enrollment.
create function pr_membership_choice_private.eligible_profile()
returns text language sql stable set search_path='' as $$
 select p.id from public.profiles p
 where auth.uid() is not null and p.id=public.pr_current_profile_id()
  and (p.auth_user_id=auth.uid() or (p.auth_user_id is null and p.id=auth.uid()::text))
  and p.role='alumno' and lower(coalesce(p.estado,'Activo'))='activo'
  and p.acceso_habilitado is true
  and coalesce(p.es_tesoreria,false)=false and coalesce(p.es_profesor,false)=false
  and coalesce(p.exento_mensualidad,false)=false
  and p.id not like 'personal_%' and coalesce(p.es_solo_personalizadas,false)=false
  and not exists(select 1 from public.pr_tesoreria_exclusiones e where e.profile_id=p.id)
  and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id)
$$;
create function pr_membership_choice_private.schedule_json(s public.pr_check_schedule)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',s.id,'weekday',s.weekday,'title',s.title,
  'start_time',s.start_time,'end_time',s.end_time,'venue',s.venue,'audience',s.audience,
  'effective_from',s.effective_from,'enabled',s.enabled)
$$;
create function pr_membership_choice_private.request_json(r pr_membership_choice_private.requests)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('alumno_id',r.profile_id,'periodo',r.periodo,'plan',r.plan,
 'monday_id',r.monday_id,'wednesday_id',r.wednesday_id,'saturday_id',r.saturday_id,
 'updated_at',r.updated_at,'turns',coalesce((
   select jsonb_agg(pr_membership_choice_private.schedule_json(s) order by s.weekday,s.start_time)
   from public.pr_check_schedule s where s.id in (r.monday_id,r.wednesday_id,r.saturday_id)
 ),'[]'::jsonb))
$$;

-- Read only, own scope, current Uruguayan calendar month. Paid/bonified/agreement
-- remains authoritative; requests are kept for reconciliation but cannot be changed.
create function public.pr_membership_choice_2027()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_today date:=(now() at time zone 'America/Montevideo')::date;
 v_period date:=date_trunc('month',v_today::timestamp)::date;
 v_profile text; m public.pr_mensualidades%rowtype; r pr_membership_choice_private.requests%rowtype;
begin
 v_profile:=pr_membership_choice_private.eligible_profile();
 if v_profile is null or v_period<date '2027-01-01' then return null;end if;
 select * into m from public.pr_mensualidades where alumno_id=v_profile and periodo=v_period;
 select * into r from pr_membership_choice_private.requests where profile_id=v_profile and periodo=v_period;
 return jsonb_build_object('eligible',true,'profile_id',v_profile,'periodo',v_period,'today',v_today,
 'can_request',m.id is null or (m.estado in ('pendiente','vencido') and m.fecha_pago is null),
 'due',case when m.id is null then null else jsonb_build_object(
  'periodo',m.periodo,'estado',m.estado,'vencimiento',m.vencimiento,'gracia_hasta',m.gracia_hasta,
  'fecha_pago',m.fecha_pago,'monto',m.monto,'modalidad_2027',m.modalidad_2027) end,
 'request',case when r.profile_id is null then null else pr_membership_choice_private.request_json(r) end,
 'turns',coalesce((select jsonb_agg(pr_membership_choice_private.schedule_json(s) order by s.weekday,s.start_time)
  from public.pr_check_schedule s where s.enabled and s.audience<>'kids' and s.weekday in(1,3,6)
   and s.effective_from<(v_period+interval '1 month')::date),'[]'::jsonb),
 'assigned',coalesce((select jsonb_agg(pr_membership_choice_private.schedule_json(s) order by s.weekday,s.start_time)
  from public.pr_check_turn_memberships t join public.pr_check_schedule s on s.id=t.schedule_id
  where t.subject_key='p:'||v_profile and t.profile_id=v_profile and t.child_id is null
   and s.enabled and s.audience<>'kids' and s.weekday in(1,3,6)
   and s.effective_from<(v_period+interval '1 month')::date),'[]'::jsonb)
 );
end $$;

-- Only the authenticated adult may submit their own current-month request.
-- The schedule IDs are validated against the actual configured schedule. In January,
-- Monday options can be requested now, but do not operate until the configured 11/1.
create function public.pr_membership_choice_submit_2027(p_plan text,p_monday uuid,p_wednesday uuid,p_saturday uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_today date:=(now() at time zone 'America/Montevideo')::date;
 v_period date:=date_trunc('month',v_today::timestamp)::date;
 v_profile text; m public.pr_mensualidades%rowtype; r pr_membership_choice_private.requests%rowtype;
begin
 v_profile:=pr_membership_choice_private.eligible_profile();
 if v_profile is null or v_period<date '2027-01-01' then raise exception 'No autorizado' using errcode='42501';end if;
 if p_plan is null or p_plan not in ('standard','libre','vip') or
  (p_plan='standard' and p_monday is not null) or (p_plan in ('libre','vip') and p_monday is null)
  or p_wednesday is null or p_saturday is null then raise exception 'Elegí una membresía y sus turnos válidos';end if;
 perform pg_advisory_xact_lock(hashtext('pr_membership_choice:'||v_profile||':'||v_period::text));
 select * into m from public.pr_mensualidades where alumno_id=v_profile and periodo=v_period for update;
 if m.id is not null and (m.estado not in ('pendiente','vencido') or m.fecha_pago is not null)
 then raise exception 'Tu mensualidad ya está cubierta. Consultá con Tesorería para cambiarla';end if;
 if not exists(select 1 from public.pr_check_schedule s where s.id=p_wednesday and s.enabled and s.weekday=3 and s.audience<>'kids' and s.effective_from<(v_period+interval '1 month')::date)
 or not exists(select 1 from public.pr_check_schedule s where s.id=p_saturday and s.enabled and s.weekday=6 and s.audience<>'kids' and s.effective_from<(v_period+interval '1 month')::date)
 or (p_monday is not null and not exists(select 1 from public.pr_check_schedule s where s.id=p_monday and s.enabled and s.weekday=1 and s.audience<>'kids'
  and greatest(s.effective_from,date '2027-01-11')<(v_period+interval '1 month')::date))
 then raise exception 'Uno de los turnos no está disponible para esta membresía';end if;
 insert into pr_membership_choice_private.requests(profile_id,periodo,plan,monday_id,wednesday_id,saturday_id)
 values(v_profile,v_period,p_plan,p_monday,p_wednesday,p_saturday)
 on conflict(profile_id,periodo) do update set plan=excluded.plan,monday_id=excluded.monday_id,wednesday_id=excluded.wednesday_id,saturday_id=excluded.saturday_id,updated_at=now()
 returning * into r;
 return pr_membership_choice_private.request_json(r);
end $$;

-- Staff projection: current authenticated Finance role only. Restrict the operator
-- to the current month, like the official Treasury operational snapshot. No payment
-- details, balance, personal contact, or accounting data are returned here.
create function public.pr_finance_membership_requests_2027(p_periodo date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_period date:=date_trunc('month',p_periodo::timestamp)::date;
 v_current date:=date_trunc('month',timezone('America/Montevideo',now()))::date;
begin
 if auth.uid() is null or not public.puedo_gestionar_pagos() then raise exception 'No autorizado' using errcode='42501';end if;
 if v_period is null or v_period<date '2027-01-01' or v_period>v_current or (not public.pr_finance_is_director() and v_period<>v_current)
 then raise exception 'Período no autorizado';end if;
 return coalesce((select jsonb_agg(pr_membership_choice_private.request_json(r) order by r.updated_at desc)
  from pr_membership_choice_private.requests r where r.periodo=v_period),'[]'::jsonb);
end $$;
revoke all on all functions in schema pr_membership_choice_private from public,anon,authenticated;
revoke all on function public.pr_membership_choice_2027(),public.pr_membership_choice_submit_2027(text,uuid,uuid,uuid),public.pr_finance_membership_requests_2027(date) from public,anon,authenticated;
grant execute on function public.pr_membership_choice_2027(),public.pr_membership_choice_submit_2027(text,uuid,uuid,uuid),public.pr_finance_membership_requests_2027(date) to authenticated;
commit;