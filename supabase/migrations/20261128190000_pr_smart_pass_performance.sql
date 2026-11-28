-- Private, read-only extension of the existing Smart Pass pilot.
create or replace function public.pr_smart_pass_performance(p_token text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v jsonb; i public.pr_check_ids%rowtype; m date := date_trunc('month',now() at time zone 'America/Montevideo')::date; a jsonb; t jsonb; b jsonb; g jsonb; s jsonb; w jsonb;
begin
 if not public.pr_smart_pass_admin() then return jsonb_build_object('status','private'); end if;
 v:=public.pr_smart_pass_read(p_token);
 if v->>'status' is distinct from 'active' then return jsonb_build_object('status',v->>'status'); end if;
 select ids.* into i from public.pr_smart_pass_credentials c join public.pr_check_ids ids on ids.id=c.identity_id where c.token=p_token and c.active and c.revoked_at is null and ids.enabled;
 if not found then return jsonb_build_object('status','inactive'); end if;
 with official as (select distinct cl.id,cl.starts_at from public.pr_check_attendance att join public.pr_check_classes cl on cl.id=att.class_id where att.identity_id=i.id and cl.is_test is false and cl.status<>'cancelled' and cl.starts_at<=now()), months as (select generate_series(m::timestamp-interval '5 months',m::timestamp,interval '1 month') as month)
 select jsonb_build_object('last', (select max(starts_at) from official),'total',(select count(*) from official),'months', (select jsonb_agg(jsonb_build_object('month',to_char(month,'YYYY-MM'),'count',(select count(*) from official where date_trunc('month',starts_at at time zone 'America/Montevideo')=month)) order by month) from months)) into a;
 if i.child_id is null then
 select jsonb_build_object('level',x.level_code,'total',count(ad.id),'approved',count(ad.id) filter(where exists(select 1 from public.pr_training_v2_submissions sub where sub.assignment_duty_id=ad.id and sub.profile_id=i.profile_id and sub.status='approved')),'extra_total',count(ad.id) filter(where ad.slot>6)) into t
 from public.pr_training_v2_assignments x join public.pr_training_v2_cycles cy on cy.id=x.cycle_id join public.pr_training_v2_assignment_duties ad on ad.assignment_id=x.id where x.profile_id=i.profile_id and cy.cycle_month=m and cy.is_visible group by x.level_code;
 select coalesce(jsonb_agg(jsonb_build_object('titulo',act.titulo,'descripcion',act.descripcion,'fecha',act.fecha)), '[]'::jsonb) into b from public.actividad_pr act where act.alumno_id=i.profile_id and act.tipo='Insignia' and coalesce(act.eliminado,false)=false;
 select coalesce(jsonb_agg(jsonb_build_object('card_code',gr.card_code,'granted_at',gr.granted_at)), '[]'::jsonb) into g from public.pr_collectibles_grants gr where gr.profile_id=i.profile_id;
 select jsonb_build_object('km',km_mes,'activities',actividades_mes) into s from public.pr_activity_summary where alumno_id=i.profile_id;
 select coalesce(jsonb_agg(cat.title order by cat.title),'[]'::jsonb) into w from public.pr_awards_winners win join public.pr_awards_finalists f on f.id=win.finalist_id join public.pr_awards_candidates ca on ca.id=f.candidate_id join public.pr_awards_categories cat on cat.id=win.category_id where ca.source_profile_key=i.profile_id or ca.source_profile_id::text=i.profile_id;
 end if;
 return jsonb_build_object('status','active','attendance',a,'training',t,'badges',b,'grants',g,'activity',s,'awards',w,'own',i.child_id is null and i.profile_id='admin-claudio');
end $$;
revoke all on function public.pr_smart_pass_performance(text) from public, anon, authenticated;
grant execute on function public.pr_smart_pass_performance(text) to authenticated;
