-- PROPUESTA DE MIGRACIÓN PARA REVISIÓN. NO EJECUTAR DE FORMA AUTOMÁTICA.
-- Derivada de las funciones actuales verificadas en catálogo de producción (solo lectura).
-- Mantener los planes existentes; instalar después de validar copia aislada, antes de asignar enero.
BEGIN;
create or replace function pr_duo_internal.training_history_2027(p_id text,p_duty uuid,p_month date)
returns table(approved boolean,review_pending boolean,last_month date)
language sql stable security invoker set search_path to ''
as $function$
 with candidate as (
   select d.id,coalesce(nullif(d.metadata->>'pedagogical_key',''),d.duty_code) as family
   from public.pr_training_v2_duties d where d.id=p_duty
 ), previous as (
   select ad.id,c.cycle_month
   from public.pr_training_v2_assignment_duties ad
   join public.pr_training_v2_assignments a on a.id=ad.assignment_id
   join public.pr_training_v2_cycles c on c.id=a.cycle_id
   join public.pr_training_v2_duties d on d.id=ad.duty_id
   cross join candidate k
   where a.profile_id=p_id and c.cycle_month<p_month
     and (ad.duty_id=k.id or coalesce(nullif(ad.duty_snapshot->'metadata'->>'pedagogical_key',''),nullif(d.metadata->>'pedagogical_key',''),d.duty_code)=k.family)
 ), shared_history as (
   select m.cycle_month, m.status='completed' as done, m.status='accepted' as waiting
   from pr_duo_internal.missions m join public.pr_training_v2_duties d on d.id=m.duty_id cross join candidate k
   where p_id in(m.creator_id,m.invited_id) and m.cycle_month<p_month
     and (m.duty_id=k.id or coalesce(nullif(d.metadata->>'pedagogical_key',''),d.duty_code)=k.family)
   union all
   select g.cycle_month, g.status='approved' as done, g.status in ('accepted','submitted') as waiting
   from pr_team_internal.members m join pr_team_internal.groups g on g.id=m.group_id
   join public.pr_training_v2_duties d on d.id=g.duty_id cross join candidate k
   where m.profile_id=p_id and g.cycle_month<p_month
     and (g.duty_id=k.id or coalesce(nullif(d.metadata->>'pedagogical_key',''),d.duty_code)=k.family)
 ), evidence as (
   select h.cycle_month,
     exists(select 1 from public.pr_training_v2_submissions s where s.assignment_duty_id=h.id and s.profile_id=p_id and s.status='approved') as done,
     (select s.status from public.pr_training_v2_submissions s where s.assignment_duty_id=h.id and s.profile_id=p_id order by s.submitted_at desc nulls last,s.id desc limit 1) as latest_status
   from previous h
 )
 select coalesce(bool_or(h.done),false),
        coalesce(bool_or(not h.done and h.waiting),false),
        max(h.cycle_month)
 from (
   select e.cycle_month,e.done,e.latest_status in ('submitted','under_review') as waiting from evidence e
   union all select v.cycle_month,v.done,v.waiting from shared_history v
 ) h
$function$;
revoke all on function pr_duo_internal.training_history_2027(text,uuid,date) from public,anon,authenticated;
create or replace function pr_duo_internal.training_history_allows_2027(p_id text,p_duty uuid,p_month date)
returns boolean language sql stable security invoker set search_path to ''
as $function$
 select not approved and not review_pending
 from pr_duo_internal.training_history_2027(p_id,p_duty,p_month)
$function$;
revoke all on function pr_duo_internal.training_history_allows_2027(text,uuid,date) from public,anon,authenticated;

CREATE OR REPLACE FUNCTION pr_duo_internal.available(p_id text, p_duty uuid, p_month date)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select not exists(select 1 from pr_duo_internal.missions m where m.duty_id=p_duty and p_id in(m.creator_id,m.invited_id)
 and ((m.status='completed') or (m.cycle_month=p_month and (m.status='accepted' or (m.status='invited' and m.created_at>now()-interval '48 hours')))))
 and (case when p_month>=date '2027-01-01' then pr_duo_internal.training_history_allows_2027(p_id,p_duty,p_month) else not exists(select 1 from public.pr_training_v2_assignment_duties ad join public.pr_training_v2_assignments a on a.id=ad.assignment_id join public.pr_training_v2_cycles c on c.id=a.cycle_id where a.profile_id=p_id and c.cycle_month<p_month and ad.duty_id=p_duty) end)
$function$;

CREATE OR REPLACE FUNCTION pr_team_internal.available(p_id text, p_duty uuid, p_month date)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
select not exists(select 1 from pr_team_internal.members m join pr_team_internal.groups g on g.id=m.group_id where m.profile_id=p_id and g.duty_id=p_duty and (g.status='approved' or (g.cycle_month=p_month and (g.status in ('accepted','submitted','returned') or (g.status='invited' and g.created_at>now()-interval '48 hours')))))
and (case when p_month>=date '2027-01-01' then pr_duo_internal.training_history_allows_2027(p_id,p_duty,p_month) else not exists(select 1 from public.pr_training_v2_assignment_duties ad join public.pr_training_v2_assignments a on a.id=ad.assignment_id join public.pr_training_v2_cycles c on c.id=a.cycle_id where ad.duty_id=p_duty and a.profile_id=p_id and c.cycle_month<p_month) end)
$function$;

CREATE OR REPLACE FUNCTION public.pr_tareas_admin_assign_batch(p_month date, p_profile_ids text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_cycle public.pr_training_v2_cycles%rowtype; v_id text; v_level text; v_codes text[]; v_assignment uuid; v_duty public.pr_training_v2_duties%rowtype; v_code text; v_slot int; v_saved jsonb:='[]'::jsonb; v_skipped jsonb:='[]'::jsonb; v_reason text; v_count int;
begin
 if auth.uid() is null or not public.pr_frames_is_admin() then raise exception 'NOT_AUTHORIZED'; end if;
 if p_month is null or extract(day from p_month)<>1 then raise exception 'INVALID_MONTH'; end if;
 if coalesce(array_length(p_profile_ids,1),0)<1 or array_length(p_profile_ids,1)>100 then raise exception 'INVALID_SELECTION'; end if;
 select count(distinct x) into v_count from unnest(p_profile_ids) x;
 if v_count<>array_length(p_profile_ids,1) then raise exception 'DUPLICATE_STUDENTS'; end if;
 select * into v_cycle from public.pr_training_v2_cycles where cycle_month=p_month for update;
 if not found then raise exception 'CYCLE_NOT_CONFIGURED'; end if;
 if v_cycle.is_visible or v_cycle.assignments_enabled then raise exception 'CYCLE_MUST_BE_HIDDEN'; end if;
 foreach v_id in array p_profile_ids loop
  v_reason:=null; v_level:=null; v_codes:=null;
  if not exists(select 1 from public.profiles where id=v_id and role='alumno' and estado='Activo' and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id::text=v_id) and concat_ws(' ',nombre,apellido) !~* 'pr[[:space:]]*kids?') then v_reason:='INVALID_STUDENT';
  else
   select level_code into v_level from public.pr_training_v2_progression where profile_id=v_id;
   if v_level is null then v_reason:='NO_LEVEL';
   elsif exists(select 1 from public.pr_training_v2_assignments where cycle_id=v_cycle.id and profile_id=v_id) then v_reason:='ALREADY_ASSIGNED';
   else
    select array_agg(d.duty_code order by d.duty_code) into v_codes from
    (select duty_code from (select duty_code, family_rank,last_month, row_number() over(partition by last_month is null order by last_month asc nulls last, duty_code) AS mix_rank from (select d.duty_code,(case when p_month>=date '2027-01-01' then (select h.last_month from pr_duo_internal.training_history_2027(v_id,d.id,p_month) h) else null end) as last_month,row_number() over(partition by case when p_month>=date '2026-12-01' then case when d.metadata->>'category'='duo' then 'duo_slot' else coalesce(d.metadata->>'pedagogical_key',d.duty_code) end else d.id::text end order by (case when p_month>=date '2027-01-01' then (select h.last_month from pr_duo_internal.training_history_2027(v_id,d.id,p_month) h) else null end) asc nulls last,d.catalog_version desc,d.duty_code) family_rank from public.pr_training_v2_duties d where (d.level_code=v_level or (p_month>=date '2026-12-01' and v_level='B3' and d.level_code='B2')) and d.active and (d.catalog_version<2 or p_month>=date '2026-12-01') and (coalesce(d.metadata->>'category','')<>'duo' or (case when p_month=date '2026-12-01' then pr_duo_internal.planning_selectable(v_id,d.id,p_month) else pr_duo_internal.selectable(v_id,d.id,p_month) end)) and (coalesce(d.metadata->>'category','')<>'team' or pr_team_internal.selectable(v_id,d.id,p_month)) and not d.requires_explicit_enable and (p_month<date '2026-12-01' or ((case when p_month>=date '2027-01-01' then pr_duo_internal.training_history_allows_2027(v_id,d.id,p_month) else not exists(select 1 from public.pr_training_v2_assignment_duties had join public.pr_training_v2_assignments ha on ha.id=had.assignment_id join public.pr_training_v2_cycles hc on hc.id=ha.cycle_id join public.pr_training_v2_duties hd on hd.id=had.duty_id where ha.profile_id=v_id and hc.cycle_month<p_month and coalesce(hd.metadata->>'pedagogical_key',hd.duty_code)=coalesce(d.metadata->>'pedagogical_key',d.duty_code)) end) and not coalesce((d.metadata->>'release_pending')::boolean,false) and not exists(select 1 from public.pr_training_v2_exclusions e where e.profile_id=v_id and e.duty_id=d.id) and (p_month=date '2026-12-01' or coalesce(jsonb_array_length(d.metadata->'demo_ids'),0)=0 or d.demo_ready)))) ranked where family_rank=1) shortlisted order by (case when p_month>=date '2027-01-01' then mix_rank else 0 end), (case when p_month>=date '2027-01-01' then last_month is null else false end), duty_code limit 6) d;
    if p_month=date '2026-12-01' and v_level='B3' then v_codes:=pr_duo_internal.december_plan(v_id,p_month); end if;
 if coalesce(array_length(v_codes,1),0)<>6 then v_reason:='NOT_ENOUGH_READY_DUTIES'; end if;
   end if;
  end if;
  if v_reason is not null then v_skipped:=v_skipped||jsonb_build_array(jsonb_build_object('id',v_id,'reason',v_reason));continue;end if;
  insert into public.pr_training_v2_assignments(cycle_id,profile_id,level_code,rules_snapshot)
  values(v_cycle.id,v_id,v_level,jsonb_build_object('source','batch_admin','assigned_by',auth.uid(),'assigned_at',now())) returning id into v_assignment;
  v_slot:=0;
  foreach v_code in array v_codes loop
   v_slot:=v_slot+1;
   select * into v_duty from public.pr_training_v2_duties where duty_code=v_code and (level_code=v_level or ((p_month>=date '2026-12-01' and v_level='B3' and level_code='B2') or (p_month=date '2026-12-01' and v_level='B3' and level_code='B1' and duty_code=any(pr_duo_internal.december_plan(v_id,p_month)))));
   insert into public.pr_training_v2_assignment_duties(assignment_id,duty_id,slot,duty_snapshot)
   values(v_assignment,v_duty.id,v_slot,jsonb_build_object('code',v_duty.duty_code,'title',v_duty.title,'instructions',v_duty.instructions,'evidence_type',v_duty.evidence_type,'metadata',v_duty.metadata,'demo_video_path',v_duty.demo_video_path));
  end loop;
  v_saved:=v_saved||jsonb_build_array(jsonb_build_object('id',v_id,'level',v_level,'count',6));
 end loop;
 return jsonb_build_object('month',p_month,'saved',v_saved,'skipped',v_skipped,'published',false);
end $function$;

CREATE OR REPLACE FUNCTION public.pr_tareas_admin_assign_month(p_profile_id text, p_month date, p_codes text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_cycle public.pr_training_v2_cycles%rowtype; v_level text; v_assignment uuid; v_count integer; v_code text; v_duty public.pr_training_v2_duties%rowtype; v_slot integer := 0;
begin
 if auth.uid() is null or not public.pr_frames_is_admin() then raise exception 'NOT_AUTHORIZED'; end if;
 if p_month is null or extract(day from p_month)<>1 then raise exception 'INVALID_MONTH'; end if;
 if p_codes is null or array_length(p_codes,1)<>6 then raise exception 'SIX_REQUIRED'; end if;
 select count(distinct x) into v_count from unnest(p_codes) x;
 if v_count<>6 then raise exception 'DUPLICATE_DUTY'; end if;
 select level_code into v_level from public.pr_training_v2_progression where profile_id=p_profile_id;
 if v_level is null then raise exception 'STUDENT_LEVEL_MISSING'; end if;
 select * into v_cycle from public.pr_training_v2_cycles where cycle_month=p_month;
 if not found then raise exception 'CYCLE_NOT_CONFIGURED'; end if;
 if exists(select 1 from public.pr_training_v2_assignments where cycle_id=v_cycle.id and profile_id=p_profile_id) then raise exception 'ALREADY_ASSIGNED'; end if;
 select count(*) into v_count from public.pr_training_v2_duties d where duty_code=any(p_codes) and (coalesce(d.metadata->>'category','')<>'duo' or (case when p_month=date '2026-12-01' then pr_duo_internal.planning_selectable(p_profile_id,d.id,p_month) else pr_duo_internal.selectable(p_profile_id,d.id,p_month) end)) and (coalesce(d.metadata->>'category','')<>'team' or pr_team_internal.selectable(p_profile_id,d.id,p_month)) and (level_code=v_level or ((p_month>=date '2026-12-01' and v_level='B3' and level_code='B2') or (p_month=date '2026-12-01' and v_level='B3' and level_code='B1' and duty_code=any(pr_duo_internal.december_plan(p_profile_id,p_month))))) and active and (catalog_version<2 or p_month>=date '2026-12-01') and not requires_explicit_enable;
 if v_count<>6 then raise exception 'DUTIES_NOT_READY'; end if;
 if p_month=date '2026-12-01' and v_level='B3' and (not p_codes @> array(select x from unnest(pr_duo_internal.december_plan(p_profile_id,p_month)) x where x in ('B2-19','B3-33','B3-36')) or exists(select 1 from public.pr_training_v2_duties d where d.duty_code=any(p_codes) and d.metadata->>'category' in ('duo','team') and d.duty_code not in ('B2-19','B3-33','B3-36'))) then raise exception 'DECEMBER_SHARED_TASKS_REQUIRED'; end if;
 if p_month>=date '2026-12-01' then
 select count(distinct case when d.metadata->>'category'='duo' and not (p_month=date '2026-12-01' and v_level='B3') then 'duo_slot' else coalesce(d.metadata->>'pedagogical_key',d.duty_code) end) into v_count from public.pr_training_v2_duties d where d.duty_code=any(p_codes) and (case when p_month>=date '2027-01-01' then pr_duo_internal.training_history_allows_2027(p_profile_id,d.id,p_month) else not exists(select 1 from public.pr_training_v2_assignment_duties had join public.pr_training_v2_assignments ha on ha.id=had.assignment_id join public.pr_training_v2_cycles hc on hc.id=ha.cycle_id join public.pr_training_v2_duties hd on hd.id=had.duty_id where ha.profile_id=p_profile_id and hc.cycle_month<p_month and coalesce(hd.metadata->>'pedagogical_key',hd.duty_code)=coalesce(d.metadata->>'pedagogical_key',d.duty_code)) end) and not coalesce((d.metadata->>'release_pending')::boolean,false) and not exists(select 1 from public.pr_training_v2_exclusions e where e.profile_id=p_profile_id and e.duty_id=d.id) and (p_month=date '2026-12-01' or coalesce(jsonb_array_length(d.metadata->'demo_ids'),0)=0 or d.demo_ready);
 if v_count<>6 then raise exception 'REPEATED_OR_UNREADY_DUTY'; end if;
 end if;
 insert into public.pr_training_v2_assignments(cycle_id,profile_id,level_code,rules_snapshot) values(v_cycle.id,p_profile_id,v_level,jsonb_build_object('source','manual_admin','assigned_by',auth.uid(),'assigned_at',now())) returning id into v_assignment;
 foreach v_code in array p_codes loop
  v_slot:=v_slot+1;
  select * into v_duty from public.pr_training_v2_duties where duty_code=v_code and (level_code=v_level or ((p_month>=date '2026-12-01' and v_level='B3' and level_code='B2') or (p_month=date '2026-12-01' and v_level='B3' and level_code='B1' and duty_code=any(pr_duo_internal.december_plan(p_profile_id,p_month)))));
  insert into public.pr_training_v2_assignment_duties(assignment_id,duty_id,slot,duty_snapshot) values(v_assignment,v_duty.id,v_slot,jsonb_build_object('code',v_duty.duty_code,'title',v_duty.title,'instructions',v_duty.instructions,'evidence_type',v_duty.evidence_type,'metadata',v_duty.metadata,'demo_video_path',v_duty.demo_video_path));
 end loop;
 return jsonb_build_object('status','saved','assignment_id',v_assignment,'month',p_month,'count',v_slot,'published',v_cycle.is_visible and v_cycle.assignments_enabled);
end $function$;

CREATE OR REPLACE FUNCTION public.pr_tareas_admin_monthly_batch_preview(p_month date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_rows jsonb; v_cycle uuid;
begin
 if auth.uid() is null or not public.pr_frames_is_admin() then raise exception 'NOT_AUTHORIZED'; end if;
 select id into v_cycle from public.pr_training_v2_cycles where cycle_month=p_month;
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',p.id,'name',trim(concat_ws(' ',p.nombre,p.apellido)),'level',r.level_code,
 'has_plan',a.id is not null,
 'eligible_count',case when p_month=date '2026-12-01' and r.level_code='B3' then coalesce(cardinality(pr_duo_internal.december_plan(p.id,p_month)),0) else (select count(distinct case when d.metadata->>'category'='duo' then 'duo_slot' else coalesce(d.metadata->>'pedagogical_key',d.duty_code) end) from public.pr_training_v2_duties d where (d.level_code=r.level_code or (p_month>=date '2026-12-01' and r.level_code='B3' and d.level_code='B2')) and d.active and (d.catalog_version<2 or p_month>=date '2026-12-01') and (coalesce(d.metadata->>'category','')<>'duo' or (case when p_month=date '2026-12-01' then pr_duo_internal.planning_selectable(p.id,d.id,p_month) else pr_duo_internal.selectable(p.id,d.id,p_month) end)) and (coalesce(d.metadata->>'category','')<>'team' or pr_team_internal.selectable(p.id,d.id,p_month)) and not d.requires_explicit_enable and (p_month<date '2026-12-01' or (not coalesce((d.metadata->>'release_pending')::boolean,false) and (p_month=date '2026-12-01' or coalesce(jsonb_array_length(d.metadata->'demo_ids'),0)=0 or d.demo_ready) and not exists(select 1 from public.pr_training_v2_exclusions e where e.profile_id=p.id and e.duty_id=d.id) and (case when p_month>=date '2027-01-01' then pr_duo_internal.training_history_allows_2027(p.id,d.id,p_month) else not exists(select 1 from public.pr_training_v2_assignment_duties ad join public.pr_training_v2_assignments aa on aa.id=ad.assignment_id join public.pr_training_v2_cycles cc on cc.id=aa.cycle_id join public.pr_training_v2_duties h on h.id=ad.duty_id where aa.profile_id=p.id and cc.cycle_month<p_month and coalesce(h.metadata->>'pedagogical_key',h.duty_code)=coalesce(d.metadata->>'pedagogical_key',d.duty_code)) end)))) end,
 'status',case when r.level_code is null then 'unclassified' when a.id is not null then 'assigned' when v_cycle is null then 'no_cycle' when p_month=date '2026-12-01' and r.level_code='B3' then case when pr_duo_internal.december_plan(p.id,p_month) is null then 'not_ready' else 'ready' end when (select count(distinct case when d.metadata->>'category'='duo' then 'duo_slot' else coalesce(d.metadata->>'pedagogical_key',d.duty_code) end) from public.pr_training_v2_duties d where (d.level_code=r.level_code or (p_month>=date '2026-12-01' and r.level_code='B3' and d.level_code='B2')) and d.active and (d.catalog_version<2 or p_month>=date '2026-12-01') and (coalesce(d.metadata->>'category','')<>'duo' or (case when p_month=date '2026-12-01' then pr_duo_internal.planning_selectable(p.id,d.id,p_month) else pr_duo_internal.selectable(p.id,d.id,p_month) end)) and (coalesce(d.metadata->>'category','')<>'team' or pr_team_internal.selectable(p.id,d.id,p_month)) and not d.requires_explicit_enable and (p_month<date '2026-12-01' or (not coalesce((d.metadata->>'release_pending')::boolean,false) and (p_month=date '2026-12-01' or coalesce(jsonb_array_length(d.metadata->'demo_ids'),0)=0 or d.demo_ready) and not exists(select 1 from public.pr_training_v2_exclusions e where e.profile_id=p.id and e.duty_id=d.id) and (case when p_month>=date '2027-01-01' then pr_duo_internal.training_history_allows_2027(p.id,d.id,p_month) else not exists(select 1 from public.pr_training_v2_assignment_duties ad join public.pr_training_v2_assignments aa on aa.id=ad.assignment_id join public.pr_training_v2_cycles cc on cc.id=aa.cycle_id join public.pr_training_v2_duties h on h.id=ad.duty_id where aa.profile_id=p.id and cc.cycle_month<p_month and coalesce(h.metadata->>'pedagogical_key',h.duty_code)=coalesce(d.metadata->>'pedagogical_key',d.duty_code)) end))))<6 then 'not_ready' else 'ready' end
 ) order by p.nombre,p.apellido),'[]'::jsonb) into v_rows
 from public.profiles p
 left join public.pr_training_v2_progression r on r.profile_id=p.id
 left join public.pr_training_v2_assignments a on a.profile_id=p.id and a.cycle_id=v_cycle
 where p.role='alumno' and p.estado='Activo' and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id::text=p.id) and concat_ws(' ',p.nombre,p.apellido) !~* 'pr[[:space:]]*kids?';
 return jsonb_build_object('month',p_month,'cycle_exists',v_cycle is not null,'students',v_rows);
end $function$;

CREATE OR REPLACE FUNCTION pr_duo_internal.evaluate(p_mission uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m pr_duo_internal.missions%rowtype; n int; meters numeric; rest int; seg int; v_a record; v_b record; prev_a timestamptz; prev_b timestamptz; a_ids uuid[]:='{}'; b_ids uuid[]:='{}'; title_code text; lv text;
begin
 select * into m from pr_duo_internal.missions where id=p_mission for update;
 if not found or m.status<>'accepted' then return false; end if;
 select level_code into lv from public.pr_training_v2_duties where id=m.duty_id;
 if not(pr_duo_internal.eligible(m.creator_id,lv) and pr_duo_internal.eligible(m.invited_id,lv) and pr_duo_internal.allowed_pair(m.creator_id,m.invited_id)) then return false; end if;
 n:=(m.rule->>'series_count')::int; meters:=(m.rule->>'distance_m')::numeric; rest:=coalesce((m.rule->>'recovery_minutes')::int,0);
 if n not between 1 and 6 or meters<=0 then return false; end if;
 -- Never mark a mission complete unless both original assigned duties exist.
 if (select count(*) from public.pr_training_v2_assignment_duties ad join public.pr_training_v2_assignments a on a.id=ad.assignment_id join public.pr_training_v2_cycles cy on cy.id=a.cycle_id where ad.duty_id=m.duty_id and cy.cycle_month=m.cycle_month and a.profile_id=m.creator_id)<>1
 or (select count(*) from public.pr_training_v2_assignment_duties ad join public.pr_training_v2_assignments a on a.id=ad.assignment_id join public.pr_training_v2_cycles cy on cy.id=a.cycle_id where ad.duty_id=m.duty_id and cy.cycle_month=m.cycle_month and a.profile_id=m.invited_id)<>1 then return false; end if;
 -- Match complete series paths, not the first activity from one participant.
 -- Only exact codes (with or without DUO-) and the original safety predicates qualify.
 with recursive candidates as (
  select x.id,x.alumno_id,x.fecha_inicio as started,x.fecha_inicio+make_interval(secs=>x.tiempo_total_segundos) as ended,g.segment
  from generate_series(1,n) g(segment)
  cross join public.pr_activities x
  join public.pr_strava_connections c on c.alumno_id=x.alumno_id and c.strava_athlete_id::text=x.strava_athlete_id::text
  where x.alumno_id in(m.creator_id,m.invited_id) and c.conectado and x.fuente='strava' and x.deporte_strava='InlineSkate' and x.strava_activity_id is not null
   and not coalesce(x.eliminada,false) and not coalesce(x.es_privada,false) and x.estado_validacion in ('sincronizada','validada') and x.distancia_metros>=meters * 0.98 and x.tiempo_total_segundos>0
   and upper(trim(x.nombre)) in (m.code||case when n>1 then '-S'||g.segment else '' end,substring(m.code from 5)||case when n>1 then '-S'||g.segment else '' end)
   and x.fecha_inicio>=m.accepted_at and x.fecha_inicio<(m.cycle_month+interval '1 month') at time zone 'America/Montevideo'
   and not exists(select 1 from pr_duo_internal.activity_claims ac where ac.activity_id=x.id)
 ), pairs as (
  select distinct a.segment,a.id as a_id,b.id as b_id,a.started as a_start,b.started as b_start,a.ended as a_end,b.ended as b_end
  from candidates a join candidates b on a.segment=b.segment and a.alumno_id=m.creator_id and b.alumno_id=m.invited_id
  where abs(extract(epoch from b.started-a.started))<=300 and abs(extract(epoch from b.ended-a.ended))<=300 and b.started<a.ended and b.ended>a.started
 ), paths(segment,a_ids,b_ids,a_end,b_end) as (
  select p.segment,array[p.a_id],array[p.b_id],p.a_end,p.b_end from pairs p where p.segment=1
  union all
  select p.segment,q.a_ids||p.a_id,q.b_ids||p.b_id,p.a_end,p.b_end
  from paths q join pairs p on p.segment=q.segment+1
  where p.a_start between q.a_end+make_interval(mins=>greatest(rest-3,0)) and q.a_end+make_interval(mins=>rest+15)
   and p.b_start between q.b_end+make_interval(mins=>greatest(rest-3,0)) and q.b_end+make_interval(mins=>rest+15)
   and not p.a_id=any(q.a_ids) and not p.b_id=any(q.b_ids)
 )
 select q.a_ids,q.b_ids into a_ids,b_ids from paths q where q.segment=n order by q.a_end,q.b_end,q.a_ids,q.b_ids limit 1;
 if not found then return false; end if;
 insert into pr_duo_internal.activity_claims(mission_id,profile_id,segment,activity_id)
 select m.id,m.creator_id,i,a_ids[i] from generate_series(1,n)i union all select m.id,m.invited_id,i,b_ids[i] from generate_series(1,n)i;
 update pr_duo_internal.missions set status='completed',completed_at=now() where id=m.id;
 insert into public.pr_training_v2_submissions(assignment_duty_id,profile_id,evidence,status,reviewer_note,reviewed_at)
 select ad.id,a.profile_id,jsonb_build_object('source','strava_duo','mission_id',m.id,'code',m.code),'approved','Actividad Dúo validada por coincidencia de ambos registros de Strava.',now()
 from public.pr_training_v2_assignment_duties ad join public.pr_training_v2_assignments a on a.id=ad.assignment_id join public.pr_training_v2_cycles cy on cy.id=a.cycle_id
 where ad.duty_id=m.duty_id and cy.cycle_month=m.cycle_month and a.profile_id in(m.creator_id,m.invited_id)
 and not exists(select 1 from public.pr_training_v2_submissions s where s.assignment_duty_id=ad.id and s.status='approved');
 insert into public.community_notifications(recipient_id,actor_id,kind,entity_type,entity_id,text) values
 (m.creator_id,m.invited_id,'duo_completed','duo',m.id,'¡Dúo completado! Ambos registros de Strava coinciden.'),(m.invited_id,m.creator_id,'duo_completed','duo',m.id,'¡Dúo completado! Ambos registros de Strava coinciden.');
 return true;
end $function$;

CREATE OR REPLACE FUNCTION public.pr_duo_refresh()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me text:=public.pr_current_profile_id(); m record; done int:=0;
begin
 if auth.uid() is null or me is null then raise exception 'AUTH_REQUIRED'; end if;
 for m in select id from pr_duo_internal.missions where status='accepted' and me in(creator_id,invited_id) and cycle_month<=pr_duo_internal.open_month() loop
 if pr_duo_internal.evaluate(m.id) then done:=done+1;end if;
 end loop;
 return done;
end $function$;

CREATE OR REPLACE FUNCTION public.pr_duo_overview()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me text:=public.pr_current_profile_id(); mo date:=pr_duo_internal.open_month(); preview boolean; catalog jsonb; missions jsonb;
begin
 if auth.uid() is null or me is null then raise exception 'AUTH_REQUIRED'; end if;
 preview:=mo<date '2026-12-01' or (me='admin-claudio' and public.pr_frames_is_admin() and mo=date '2026-12-01');
 if preview and not public.pr_frames_is_admin() then return jsonb_build_object('visible',false); end if;
 if not preview and not (pr_duo_internal.eligible(me,'B2') or public.pr_frames_is_admin()) then return jsonb_build_object('visible',false); end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'code',d.duty_code,'title',d.title,'level',d.level_code,'instructions',d.instructions,'rule',d.metadata->'validation_rule') order by d.level_code,d.title),'[]'::jsonb) into catalog
 from public.pr_training_v2_duties d where d.metadata->>'category'='duo' and d.evidence_type='strava' and ((preview and public.pr_frames_is_admin() and d.duty_code in ('B2-19','B3-33')) or (not preview and pr_duo_internal.assigned(me,d.id,mo)));
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'cycle_month',m.cycle_month,'duty_id',m.duty_id,'title',d.title,'status',case when m.status='invited' and m.created_at<now()-interval '48 hours' then 'expired' else m.status end,'incoming',m.invited_id=me,'code',m.code,'rule',m.rule,'partner',concat_ws(' ',p.nombre,p.apellido),'my_count',(select count(*) from pr_duo_internal.activity_claims a where a.mission_id=m.id and a.profile_id=me),'partner_count',(select count(*) from pr_duo_internal.activity_claims a where a.mission_id=m.id and a.profile_id<>me)) order by m.created_at desc),'[]'::jsonb) into missions
 from pr_duo_internal.missions m join public.pr_training_v2_duties d on d.id=m.duty_id join public.profiles p on p.id=case when m.creator_id=me then m.invited_id else m.creator_id end where me in(m.creator_id,m.invited_id) and (m.cycle_month=mo or (m.cycle_month<mo and m.status='accepted') or (m.cycle_month=mo-interval '1 month' and m.status='completed'));
 return jsonb_build_object('visible',jsonb_array_length(catalog)>0 or jsonb_array_length(missions)>0,'preview',preview,'catalog',catalog,'missions',missions);
end $function$;

COMMIT;

