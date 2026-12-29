CREATE OR REPLACE FUNCTION pr_duo_internal.evaluate(p_mission uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m pr_duo_internal.missions%rowtype; n int; a_ids uuid[]:='{}'; b_ids uuid[]:='{}'; lv text;
begin
 select * into m from pr_duo_internal.missions where id=p_mission for update;
 if not found or m.status<>'accepted' then return false; end if;
 select level_code into lv from public.pr_training_v2_duties where id=m.duty_id;
 if not(pr_duo_internal.eligible(m.creator_id,lv) and pr_duo_internal.eligible(m.invited_id,lv) and pr_duo_internal.allowed_pair(m.creator_id,m.invited_id)) then return false; end if;
 n:=(m.rule->>'series_count')::int;
 if n is null or n not between 1 and 6 or m.code is null or m.accepted_at is null then return false; end if;
 -- Never mark a mission complete unless both original assigned duties exist.
 if (select count(*) from public.pr_training_v2_assignment_duties ad join public.pr_training_v2_assignments a on a.id=ad.assignment_id join public.pr_training_v2_cycles cy on cy.id=a.cycle_id where ad.duty_id=m.duty_id and cy.cycle_month=m.cycle_month and a.profile_id=m.creator_id)<>1
 or (select count(*) from public.pr_training_v2_assignment_duties ad join public.pr_training_v2_assignments a on a.id=ad.assignment_id join public.pr_training_v2_cycles cy on cy.id=a.cycle_id where ad.duty_id=m.duty_id and cy.cycle_month=m.cycle_month and a.profile_id=m.invited_id)<>1 then return false; end if;
 -- Code-only Duo credit: each accepted partner must supply every assigned
 -- code on their own eligible Strava record. No distance, duration, overlap,
 -- ordering or inter-series recovery threshold affects approval.
 with chosen as (
  select distinct on (x.alumno_id,g.segment) x.id,x.alumno_id,g.segment
  from generate_series(1,n) g(segment)
  cross join public.pr_activities x
  join public.pr_strava_connections c on c.alumno_id=x.alumno_id and c.strava_athlete_id::text=x.strava_athlete_id::text
  where x.alumno_id in(m.creator_id,m.invited_id) and c.conectado and x.fuente='strava' and x.deporte_strava='InlineSkate' and x.strava_activity_id is not null
   and not coalesce(x.eliminada,false) and not coalesce(x.es_privada,false) and x.estado_validacion in ('sincronizada','validada')
   and upper(trim(x.nombre)) in (m.code||case when n>1 then '-S'||g.segment else '' end,substring(m.code from 5)||case when n>1 then '-S'||g.segment else '' end)
   and x.fecha_inicio>=greatest(m.accepted_at,m.cycle_month::timestamp at time zone 'America/Montevideo')
   and x.fecha_inicio<(m.cycle_month+interval '1 month') at time zone 'America/Montevideo'
   and not exists(select 1 from pr_duo_internal.activity_claims ac where ac.activity_id=x.id)
  order by x.alumno_id,g.segment,x.fecha_inicio,x.id
 )
 select array_agg(id order by segment) filter(where alumno_id=m.creator_id),array_agg(id order by segment) filter(where alumno_id=m.invited_id) into a_ids,b_ids from chosen;
 if coalesce(cardinality(a_ids),0)<>n or coalesce(cardinality(b_ids),0)<>n then return false; end if;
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
