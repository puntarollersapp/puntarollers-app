-- Persist first real student login, onboarding completion and initial plan independently of browser state.
create table if not exists pr_owner_audit.new_student_onboarding (
 profile_id text primary key references public.profiles(id) on delete cascade,
 first_login_at timestamptz not null default now(),
 welcomed_at timestamptz,
 initial_plan_at timestamptz
);
alter table pr_owner_audit.new_student_onboarding enable row level security;
revoke all on pr_owner_audit.new_student_onboarding from public, anon, authenticated;

create or replace function pr_owner_audit.capture_new_student_login() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if old.ultimo_ingreso is null and new.ultimo_ingreso is not null
 and auth.uid() is not null and new.auth_user_id=auth.uid()
 and new.role='alumno' and new.acceso_habilitado is true
 and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=new.id)
 and not exists(select 1 from public.pr_login_events l where l.profile_id=new.id)
 then
  insert into pr_owner_audit.new_student_onboarding(profile_id,first_login_at)
  values(new.id,now()) on conflict(profile_id) do nothing;
 end if;
 return new;
end $$;
revoke all on function pr_owner_audit.capture_new_student_login() from public,anon,authenticated;
create trigger pr_new_student_first_login before update of ultimo_ingreso on public.profiles
for each row execute function pr_owner_audit.capture_new_student_login();

create or replace function pr_owner_audit.new_student_state(p_finish boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 p public.profiles%rowtype;
 o pr_owner_audit.new_student_onboarding%rowtype;
 c public.pr_training_v2_cycles%rowtype;
 v_month date;
 v_level text;
 v_assignment uuid;
 v_ids uuid[];
 v_status text;
begin
 if auth.uid() is null then raise exception 'NOT_AUTHORIZED' using errcode='42501';end if;
 select * into p from public.profiles where auth_user_id=auth.uid();
 if not found then raise exception 'PROFILE_NOT_FOUND';end if;
 if p.role<>'alumno' or exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id) then
  return jsonb_build_object('new_student',false,'welcome_pending',false);
 end if;
 select * into o from pr_owner_audit.new_student_onboarding where profile_id=p.id for update;
 if not found then return jsonb_build_object('new_student',false,'welcome_pending',false);end if;
 if p_finish and p.acceso_habilitado is true and cardinality(pr_owner_audit.profile_required_fields(p))=0 then
  insert into public.pr_check_ids(profile_id) values(p.id) on conflict(profile_id) do nothing;
  insert into public.pr_training_v2_progression(profile_id,level_code) values(p.id,'B1') on conflict(profile_id) do nothing;
  select level_code into v_level from public.pr_training_v2_progression where profile_id=p.id;
  v_month:=date_trunc('month',now() at time zone 'America/Montevideo')::date;
  if o.initial_plan_at is null then
   select * into c from public.pr_training_v2_cycles where cycle_month=v_month and is_visible and assignments_enabled;
   if exists(select 1 from public.pr_training_v2_assignments a where a.profile_id=p.id) then
    o.initial_plan_at:=now();v_status:='existing';
   elsif v_level<>'B1' then
    o.initial_plan_at:=now();v_status:='staff_level_preserved';
   elsif c.id is not null then
    select array_agg(s.id order by s.demo desc,s.duty_code) into v_ids from (
      select distinct on (coalesce(d.metadata->>'pedagogical_key',d.duty_code))
       d.id,d.duty_code,(d.demo_ready and nullif(trim(d.demo_video_path),'') is not null) demo
      from public.pr_training_v2_duties d
      where d.level_code='B1' and d.active and not d.requires_explicit_enable
      and d.metadata->>'pedagogical_review'='approved'
      and not coalesce((d.metadata->>'release_pending')::boolean,false)
      and coalesce(d.metadata->>'category','individual')='individual'
      and d.evidence_type in ('video','photo')
      and (d.metadata->>'available_from' is null or (d.metadata->>'available_from')::date<=v_month)
      and (v_month=date '2026-12-01' or coalesce(jsonb_array_length(d.metadata->'demo_ids'),0)=0 or d.demo_ready)
      and not exists(select 1 from public.pr_training_v2_exclusions e where e.profile_id=p.id and e.duty_id=d.id)
      order by coalesce(d.metadata->>'pedagogical_key',d.duty_code),(d.demo_ready and nullif(trim(d.demo_video_path),'') is not null) desc,d.duty_code
    ) s;
    if cardinality(v_ids)>=6 then
     insert into public.pr_training_v2_assignments(cycle_id,profile_id,level_code,rules_snapshot)
     values(c.id,p.id,'B1',jsonb_build_object('source','new_student_onboarding','assigned_at',now(),'demo_priority',true))
     on conflict(cycle_id,profile_id) do nothing returning id into v_assignment;
     if v_assignment is not null then
      insert into public.pr_training_v2_assignment_duties(assignment_id,duty_id,slot,duty_snapshot)
      select v_assignment,d.id,x.ord::smallint,jsonb_build_object('code',d.duty_code,'title',d.title,'instructions',d.instructions,'evidence_type',d.evidence_type,'metadata',d.metadata,'demo_video_path',d.demo_video_path)
      from unnest(v_ids[1:6]) with ordinality x(id,ord) join public.pr_training_v2_duties d on d.id=x.id;
     end if;
     o.initial_plan_at:=now();v_status:='assigned';
    else v_status:='pending_catalog';end if;
   else v_status:='pending_cycle';end if;
  end if;
  update pr_owner_audit.new_student_onboarding set welcomed_at=coalesce(welcomed_at,now()),initial_plan_at=o.initial_plan_at where profile_id=p.id returning * into o;
 end if;
 return jsonb_build_object('new_student',true,'welcome_pending',o.welcomed_at is null,'plan_pending',o.initial_plan_at is null,'plan_status',v_status);
end $$;
revoke all on function pr_owner_audit.new_student_state(boolean) from public,anon;
grant execute on function pr_owner_audit.new_student_state(boolean) to authenticated;
create or replace function public.pr_new_student_state(p_finish boolean default false)
returns jsonb language sql security invoker set search_path='' as $$
 select pr_owner_audit.new_student_state(p_finish)
$$;
revoke all on function public.pr_new_student_state(boolean) from public,anon;
grant execute on function public.pr_new_student_state(boolean) to authenticated;
