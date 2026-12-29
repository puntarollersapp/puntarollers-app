-- PR Check 2027 operational schedule; existing assignments and attendance untouched.
alter table public.pr_check_schedule add column effective_from date not null default date '1900-01-01';
comment on column public.pr_check_schedule.effective_from is 'First local date of operation (America/Montevideo); enabled alone does not create a class.';

create schema pr_check_internal;
revoke all on schema pr_check_internal from public, anon, authenticated;
create function pr_check_internal.plan_for_day(p_profile text,p_child uuid,p_day date) returns text
language sql stable set search_path='' as $$
 select case when p_child is not null then null else (
  select m.modalidad_2027 from public.pr_mensualidades m
  where m.alumno_id=p_profile and m.periodo=date_trunc('month',p_day::timestamp)::date
    and m.estado in ('pagado','bonificado') and m.modalidad_2027 in ('standard','libre','vip')
  limit 1
 ) end
$$;
create function pr_check_internal.monday_eligible(p_profile text,p_child uuid,p_day date) returns boolean
language sql stable set search_path='' as $$
 select coalesce(pr_check_internal.plan_for_day(p_profile,p_child,p_day) in ('libre','vip'),false)
$$;

create function pr_check_internal.guard_class_effective_date() returns trigger
language plpgsql security definer set search_path='' as $$
declare s public.pr_check_schedule%rowtype;
begin
 if new.schedule_id is null or new.is_test then return new; end if;
 select * into s from public.pr_check_schedule where id=new.schedule_id;
 if found and (new.starts_at at time zone 'America/Montevideo')::date<s.effective_from
 then raise exception 'El nuevo turno comienza el %',s.effective_from; end if;
 return new;
end $$;
create trigger pr_check_effective_date_2027 before insert or update of schedule_id,starts_at,is_test on public.pr_check_classes
for each row execute function pr_check_internal.guard_class_effective_date();

create function pr_check_internal.guard_monday_group() returns trigger
language plpgsql security definer set search_path='' as $$
declare s public.pr_check_schedule%rowtype; d date;
begin
 select * into s from public.pr_check_schedule where id=new.schedule_id;
 if found and s.weekday=1 then
   d:=greatest((now() at time zone 'America/Montevideo')::date,s.effective_from);
   if not pr_check_internal.monday_eligible(new.profile_id,new.child_id,d) then
     raise exception 'El lunes requiere Pase Libre o Pase Libre VIP acreditado';
   end if;
 end if;
 return new;
end $$;
create trigger pr_check_monday_group_2027 before insert or update of schedule_id,profile_id,child_id on public.pr_check_turn_memberships
for each row execute function pr_check_internal.guard_monday_group();

create function pr_check_internal.guard_attendance_schedule() returns trigger
language plpgsql security definer set search_path='' as $$
declare c public.pr_check_classes%rowtype; s public.pr_check_schedule%rowtype; i public.pr_check_ids%rowtype;
 d date; plan text; has_assigned boolean; has_same boolean; has_cross boolean;
begin
 select * into c from public.pr_check_classes where id=new.class_id;
 if not found or c.is_test or c.schedule_id is null then return new;end if;
 select * into s from public.pr_check_schedule where id=c.schedule_id;
 if not found then return new;end if;
 d:=(c.starts_at at time zone 'America/Montevideo')::date;
 if d<s.effective_from then raise exception 'Turno anterior al comienzo de la nueva modalidad';end if;
 if d<date '2027-01-11' or s.weekday not in (1,6) then return new; end if;
 select * into i from public.pr_check_ids where id=new.identity_id;
 if not found then return new;end if;
 -- Do not restrict PR Kids on Saturdays; preserve existing access/payment guards.
 if i.child_id is not null and s.weekday=6 then return new;end if;
 -- Idempotent register RPC already handles a rescan of the same class.
 if tg_op='INSERT' and exists(select 1 from public.pr_check_attendance a where a.class_id=new.class_id and a.identity_id=new.identity_id) then return new;end if;
 plan:=pr_check_internal.plan_for_day(i.profile_id,i.child_id,d);
 if s.weekday=1 then
   if plan is null or plan not in ('libre','vip') then raise exception 'El lunes requiere Pase Libre o Pase Libre VIP acreditado';end if;
   return new;
 end if;
 -- Only enforce the new Saturday rules for an explicitly accredited plan.
 -- Missing/legacy plans are not fabricated; their existing attendance logic remains.
 if plan is null or s.audience='kids' then return new;end if;
 perform pg_advisory_xact_lock(hashtext('pr_check_saturday:'||i.id::text||':'||d::text));
 if exists(select 1 from public.pr_check_attendance a join public.pr_check_classes oldc on oldc.id=a.class_id join public.pr_check_schedule olds on olds.id=oldc.schedule_id
    where a.identity_id=i.id and a.class_id<>c.id and not oldc.is_test and oldc.status<>'cancelled' and olds.weekday=6
    and (oldc.starts_at at time zone 'America/Montevideo')::date=d) then raise exception 'Ya registró una clase del sábado';end if;
 select coalesce(bool_or(true),false),coalesce(bool_or(t.id=s.id),false),coalesce(bool_or(t.venue<>s.venue),false)
 into has_assigned,has_same,has_cross
 from public.pr_check_turn_memberships m join public.pr_check_schedule t on t.id=m.schedule_id and t.enabled and t.effective_from<=d and t.weekday=6
 where m.subject_key='p:'||i.profile_id;
 if has_assigned and not has_same and not (plan='vip' and has_cross) then
   raise exception 'Este sábado corresponde al turno asignado; solo VIP permite cambiar mañana/pista';
 end if;
 return new;
end $$;
create trigger pr_check_attendance_modalidad_2027 before insert or update of class_id,identity_id on public.pr_check_attendance
for each row execute function pr_check_internal.guard_attendance_schedule();

revoke all on all functions in schema pr_check_internal from public,anon,authenticated;

CREATE OR REPLACE FUNCTION public.pr_check_resolve_class(p_at timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare local_ts timestamp; d date; t time; day_num integer; sched public.pr_check_schedule%rowtype; c public.pr_check_classes%rowtype; st timestamptz; en timestamptz;
begin
 if not public.pr_check_staff() then raise exception 'No autorizado'; end if;
 if p_at < now()-interval '12 hours' or p_at > now()+interval '12 hours' then raise exception 'Fecha fuera del rango operativo'; end if;
 local_ts:=p_at at time zone 'America/Montevideo';d:=local_ts::date;t:=local_ts::time;day_num:=extract(dow from local_ts);

 if d=date '2026-11-25' and (now() at time zone 'America/Montevideo')::date=d then
   select * into c from public.pr_check_classes where title='Rodada solidaria · Juntos por Valentino · 6 km' and (starts_at at time zone 'America/Montevideo')::date=d and not is_test and status<>'cancelled' limit 1;
   if found then
     return jsonb_build_object('id',c.id,'title',c.title,'starts_at',c.starts_at,'ends_at',c.ends_at,'venue',c.venue,'audience',c.audience,'classification_pending',c.classification_pending,'is_test',c.is_test);
   end if;
 end if;
 select * into sched from public.pr_check_schedule
 where enabled and effective_from<=d and weekday=day_num and t>=start_time-interval '30 minutes' and t<=end_time+interval '30 minutes'
 order by case when t>=start_time and t<end_time then 0 else 1 end, abs(extract(epoch from(t-start_time))) limit 1;
 if found then
   st:=((d+sched.start_time) at time zone 'America/Montevideo');
   en:=((d+sched.end_time) at time zone 'America/Montevideo');
   perform pg_advisory_xact_lock(hashtext('pr_check_schedule_day:'||sched.id::text||':'||d::text));
   select * into c from public.pr_check_classes where schedule_id=sched.id and (starts_at at time zone 'America/Montevideo')::date=d and not is_test order by starts_at limit 1;
   if not found then
   insert into public.pr_check_classes(title,starts_at,ends_at,created_by,is_test,schedule_id,venue,audience,classification_pending)
   values(sched.title,st,en,auth.uid(),false,sched.id,sched.venue,sched.audience,false)
   on conflict(schedule_id,starts_at) where schedule_id is not null do nothing;
   select * into c from public.pr_check_classes where schedule_id=sched.id and starts_at=st;
   end if;
 else
   -- Serialize simultaneous scanner requests: one shared extraordinary session for all staff.
   perform pg_advisory_xact_lock(hashtext('pr_check_extra_shared'));
   select * into c from public.pr_check_classes
   where classification_pending and is_test and status='scheduled'
   and starts_at>=p_at-interval '90 minutes' and starts_at<=p_at
   order by starts_at desc limit 1;
   if not found then
     insert into public.pr_check_classes(title,starts_at,ends_at,created_by,is_test,classification_pending,venue,audience)
     values('Actividad extraordinaria · pendiente',p_at,p_at+interval '6 hours',auth.uid(),true,true,'aire_libre','sin_clasificar')
     returning * into c;
   end if;
 end if;
 return jsonb_build_object('id',c.id,'title',c.title,'starts_at',c.starts_at,'ends_at',c.ends_at,'venue',c.venue,'audience',c.audience,'classification_pending',c.classification_pending,'is_test',c.is_test);
end $function$;

CREATE OR REPLACE FUNCTION public.pr_check_resolve_student_turn(p_token uuid, p_schedule uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare i public.pr_check_ids%rowtype; sc public.pr_check_schedule%rowtype; cl public.pr_check_classes%rowtype; v_at timestamptz:=now(); v_local timestamp:=now() at time zone 'America/Montevideo'; v_day date; options jsonb; n int; chosen uuid; st timestamptz; en timestamptz; v_groups text;
begin
 if auth.uid() is null or not public.pr_check_staff() then raise exception 'No autorizado';end if;
 select * into i from public.pr_check_ids where qr_token=p_token and enabled;
 if not found then raise exception 'Credencial inválida o desactivada';end if;
 v_day:=v_local::date;
 select coalesce(string_agg(j->>'titulo',' '),'') into v_groups from public.profiles p cross join lateral jsonb_array_elements(case when jsonb_typeof(p.grupos_info)='array' then p.grupos_info else '[]'::jsonb end) j where p.id=i.profile_id;
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'start',s.start_time,'end',s.end_time,'audience',s.audience,'registered',exists(select 1 from public.pr_check_classes c join public.pr_check_attendance a on a.class_id=c.id where c.schedule_id=s.id and (c.starts_at at time zone 'America/Montevideo')::date=v_day and a.identity_id=i.id and not c.is_test and c.status='scheduled')) order by s.start_time),'[]'::jsonb) into options
 from public.pr_check_schedule s where s.enabled and s.effective_from<=v_day and s.weekday=extract(dow from v_local) and v_local::time>=s.start_time-interval '30 minutes' and v_local::time<=s.end_time+interval '30 minutes' and ((i.child_id is not null and s.audience='kids') or (i.child_id is null and s.audience<>'kids')) and (s.weekday<>1 or pr_check_internal.monday_eligible(i.profile_id,i.child_id,v_day));
 n:=jsonb_array_length(options);
 if n=0 then
  if p_schedule is not null then raise exception 'Turno fuera de rango';end if;
  if exists(select 1 from public.pr_check_schedule s where s.enabled and s.effective_from<=v_day and s.weekday=extract(dow from v_local) and v_local::time>=s.start_time-interval '30 minutes' and v_local::time<=s.end_time+interval '30 minutes') then return jsonb_build_object('needs_manual',true,'message','No hay un turno compatible con esta credencial. Elegí una sesión manual o una actividad extra.');end if;
  return public.pr_check_resolve_class(v_at);
 end if;
 if p_schedule is not null then
  if not exists(select 1 from jsonb_array_elements(options) x where x->>'id'=p_schedule::text) then raise exception 'Turno no disponible para este alumno';end if;chosen:=p_schedule;
 elsif n=1 then chosen:=(options->0->>'id')::uuid;
 else

  -- Explicit roster membership takes precedence; multiple assigned turns still require a choice.
  select case when count(*)=1 then (array_agg(m.schedule_id))[1] end into chosen from public.pr_check_turn_memberships m
  where m.subject_key=case when i.child_id is not null then 'k:'||i.child_id::text else 'p:'||i.profile_id end and exists(select 1 from jsonb_array_elements(options) x where x->>'id'=m.schedule_id::text);
  if chosen is null and not exists(select 1 from public.pr_check_turn_memberships m where m.subject_key=case when i.child_id is not null then 'k:'||i.child_id::text else 'p:'||i.profile_id end and exists(select 1 from jsonb_array_elements(options) x where x->>'id'=m.schedule_id::text)) then
  select case when count(*)=1 then (array_agg(s.id))[1] end into chosen from public.pr_check_schedule s where exists(select 1 from jsonb_array_elements(options) x where x->>'id'=s.id::text)
  and (position(lower(s.title) in lower(v_groups))>0 or (position(to_char(s.start_time,'HH24:MI') in v_groups)>0 and position(lower(s.audience) in lower(replace(v_groups,' ','_')))>0));

  end if;
  if chosen is null then
    select jsonb_agg(x||jsonb_build_object('assigned',exists(select 1 from public.pr_check_turn_memberships m where m.subject_key=case when i.child_id is not null then 'k:'||i.child_id::text else 'p:'||i.profile_id end and m.schedule_id=(x->>'id')::uuid)) order by x->>'start') into options from jsonb_array_elements(options) x;
    return jsonb_build_object('needs_choice',true,'options',options);
  end if;

 end if;
 select * into sc from public.pr_check_schedule where id=chosen and enabled and effective_from<=v_day;
 st:=(v_day+sc.start_time) at time zone 'America/Montevideo'; en:=(v_day+sc.end_time) at time zone 'America/Montevideo';
 perform pg_advisory_xact_lock(hashtext('pr_check_schedule_day:'||sc.id::text||':'||v_day::text));
 select * into cl from public.pr_check_classes where schedule_id=sc.id and (starts_at at time zone 'America/Montevideo')::date=v_day order by starts_at limit 1;
 if not found then insert into public.pr_check_classes(title,starts_at,ends_at,created_by,is_test,schedule_id,venue,audience,classification_pending) values(sc.title,st,en,auth.uid(),false,sc.id,sc.venue,sc.audience,false) returning * into cl;end if;
 if cl.is_test or cl.status<>'scheduled' then raise exception 'El turno tiene una sesión de prueba o cancelada. Revisá en PR Check';end if;
 return jsonb_build_object('id',cl.id,'title',cl.title,'starts_at',cl.starts_at,'ends_at',cl.ends_at,'venue',cl.venue,'audience',cl.audience,'classification_pending',cl.classification_pending,'is_test',cl.is_test);
end $function$;

CREATE OR REPLACE FUNCTION public.pr_check_scan_group_decision(p_token text, p_kind text, p_class uuid, p_action text DEFAULT 'inspect'::text, p_schedule uuid DEFAULT NULL::uuid, p_previous uuid DEFAULT NULL::uuid, p_attendance uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare i public.pr_check_ids%rowtype; c public.pr_check_classes%rowtype; k public.pr_smart_pass_credentials%rowtype; sc public.pr_check_schedule%rowtype; subject text; nm text; opts jsonb; assigned jsonb; local_at timestamp:=now() at time zone 'America/Montevideo'; in_turn boolean:=false; n int; active_session boolean;
begin
 if auth.uid() is null or not public.pr_check_staff() then raise exception 'No autorizado';end if;
 if p_action not in ('inspect','first','add','replace') or p_action is null then raise exception 'Acción inválida';end if;
 if p_kind='nfc' then
  if not public.pr_smart_pass_admin() then raise exception 'No autorizado';end if;
  select exists(select 1 from public.pr_smart_pass_settings s where s.singleton and s.attendance_enabled and s.expires_at>now() and s.class_id=p_class) into active_session;
  if p_action='inspect' and not active_session then raise exception 'La sesión cambió. Escaneá nuevamente';end if;
  select * into k from public.pr_smart_pass_credentials where token=p_token and active and revoked_at is null;
  if not found then raise exception 'Credencial inválida o desactivada';end if;
  select * into i from public.pr_check_ids where id=k.identity_id and enabled;
 elsif p_kind='qr' then
  select * into i from public.pr_check_ids where qr_token=p_token::uuid and enabled;
 else raise exception 'Método inválido';end if;
 if i.id is null then raise exception 'Credencial inválida';end if;
 select * into c from public.pr_check_classes where id=p_class and status='scheduled';
 if not found then raise exception 'Clase no disponible';end if;
 if c.is_test and not c.classification_pending then return jsonb_build_object('decision','none');end if;
 if p_kind='nfc' and not c.is_test and not exists(select 1 from public.pr_setup_2027 x where x.identity_id=i.id and x.credential_id=k.id and x.qr_verified_token=i.qr_token and x.qr_verified_at is not null and x.card_programmed_at is not null) then raise exception 'Smart Pass pendiente de verificación física';end if;
 if i.child_id is not null then
  subject:='k:'||i.child_id::text;
  select ch.nombre_confirmado into nm from public.pr_kids_children ch join public.profiles p on p.id=ch.treasury_profile_id and p.estado='Activo' where ch.id=i.child_id;
 else
  subject:='p:'||i.profile_id;
  select trim(concat_ws(' ',p.nombre,p.apellido)) into nm from public.profiles p where p.id=i.profile_id and p.role='alumno' and p.estado='Activo' and not exists(select 1 from public.pr_kids_children ch where ch.treasury_profile_id=p.id);
 end if;
 if nm is null then return jsonb_build_object('decision','none');end if;
 perform pg_advisory_xact_lock(hashtext('pr_check_scan_group:'||subject));
 select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'start',t.start_time,'end',t.end_time) order by t.weekday,t.start_time),'[]'::jsonb) into assigned from public.pr_check_turn_memberships m join public.pr_check_schedule t on t.id=m.schedule_id and t.enabled where m.subject_key=subject;
 n:=jsonb_array_length(assigned);
 if p_action<>'inspect' then
  if p_attendance is null or not exists(select 1 from public.pr_check_attendance a where a.id=p_attendance and a.class_id=c.id and a.identity_id=i.id) then raise exception 'Primero registrá la asistencia';end if;
  select * into sc from public.pr_check_schedule t where t.id=p_schedule and t.enabled and t.effective_from<=local_at::date and ((i.child_id is not null)=(t.audience='kids')) and (t.weekday<>1 or pr_check_internal.monday_eligible(i.profile_id,i.child_id,local_at::date));
  if not found then raise exception 'Turno no compatible';end if;
  if p_action='first' and n>0 then raise exception 'El alumno ya tiene un grupo asignado. Revisá el padrón';end if;
  if p_action='replace' then
   if p_previous is null or p_previous=p_schedule or not exists(select 1 from public.pr_check_turn_memberships m where m.subject_key=subject and m.schedule_id=p_previous) then raise exception 'El grupo anterior cambió. Revisá el padrón';end if;
  end if;
  insert into public.pr_check_turn_memberships(subject_key,profile_id,child_id,schedule_id,assigned_by) values(subject,case when i.child_id is null then i.profile_id end,i.child_id,sc.id,auth.uid()) on conflict(subject_key,schedule_id) do nothing;
  if p_action='replace' then delete from public.pr_check_turn_memberships m where m.subject_key=subject and m.schedule_id=p_previous;end if;
  return jsonb_build_object('decision','none','saved',true,'title',sc.title);
 end if;
 select exists(select 1 from public.pr_check_schedule t join public.pr_check_turn_memberships m on m.schedule_id=t.id and m.subject_key=subject where t.id=c.schedule_id and t.enabled and t.weekday=extract(dow from local_at) and local_at::time between t.start_time-interval '30 minutes' and t.end_time+interval '30 minutes' and (c.starts_at at time zone 'America/Montevideo')::date=local_at::date) into in_turn;
 if n>0 and in_turn then return jsonb_build_object('decision','none');end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'start',t.start_time,'end',t.end_time,'current',t.weekday=extract(dow from local_at) and local_at::time between t.start_time-interval '30 minutes' and t.end_time+interval '30 minutes','recommended',coalesce(t.id=c.schedule_id,false),'assigned',exists(select 1 from public.pr_check_turn_memberships m where m.subject_key=subject and m.schedule_id=t.id)) order by coalesce(t.id=c.schedule_id,false) desc,(t.weekday=extract(dow from local_at) and local_at::time between t.start_time-interval '30 minutes' and t.end_time+interval '30 minutes') desc,t.weekday,t.start_time),'[]'::jsonb) into opts from public.pr_check_schedule t where t.enabled and t.effective_from<=local_at::date and ((i.child_id is not null)=(t.audience='kids')) and (t.weekday<>1 or pr_check_internal.monday_eligible(i.profile_id,i.child_id,local_at::date));
 return jsonb_build_object('decision',case when n=0 then 'first' else 'change' end,'name',nm,'options',opts,'assigned',assigned,'class_title',c.title,'pending',c.classification_pending,'class_schedule',c.schedule_id);
end $function$;


insert into public.pr_check_schedule(weekday,start_time,end_time,title,audience,venue,enabled,effective_from) values
 (1,'19:00','20:00','Lunes principiantes','principiantes','aire_libre',true,date '2027-01-11'),
 (1,'20:00','21:00','Lunes avanzados','intermedios_avanzados','aire_libre',true,date '2027-01-11');
