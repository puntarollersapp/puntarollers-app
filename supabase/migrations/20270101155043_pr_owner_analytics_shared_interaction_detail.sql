CREATE OR REPLACE FUNCTION pr_owner_audit.usage_report(p_day date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb; today date:=(now() at time zone 'America/Montevideo')::date;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.auth_user_id=auth.uid() and p.id='admin-claudio' and p.role='admin') then raise exception 'Solo propietario' using errcode='42501'; end if;
 if p_day is null or p_day<today-29 or p_day>today then raise exception 'Seleccioná una fecha dentro de los últimos 30 días';end if;
 with visits as (
 select v.profile_id,v.section,v.visited_at from pr_owner_audit.section_visits v left join pr_owner_audit.usage_preferences u on u.profile_id=v.profile_id where u.enabled is true and v.visited_at >= p_day::timestamp at time zone 'America/Montevideo' and v.visited_at < (p_day+1)::timestamp at time zone 'America/Montevideo' and pr_owner_audit.usage_eligible(v.profile_id)
 ), people as (
 select distinct p.id,concat_ws(' ',p.nombre,p.apellido) name,p.foto photo,case when l.participating is true then 'confirmed' when l.participating is false then 'declined' else 'pending' end santa_status
 from (select distinct profile_id from visits) v join public.profiles p on p.id=v.profile_id left join pr_santa_private.letter l on l.profile_id=p.id and l.event_id=2026
 ), grouped as (
 select profile_id,section,count(*) visits,min(visited_at) first_visit,max(visited_at) last_visit from visits group by profile_id,section
 )
 select jsonb_build_object('day',p_day,'as_of',now(),'unique_users',(select count(*) from people),'visits',(select count(*) from visits),'opted_in',(select count(*) from public.profiles p left join pr_owner_audit.usage_preferences u on u.profile_id=p.id where u.enabled is true and pr_owner_audit.usage_eligible(p.id)),
 'sections',coalesce((select jsonb_agg(to_jsonb(g)||jsonb_build_object('name',p.name,'photo',p.photo,'santa_status',case when g.section='santa' then p.santa_status else null end) order by g.section,g.last_visit desc) from grouped g join people p on p.id=g.profile_id),'[]'::jsonb),
 'people',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('timeline',coalesce((select jsonb_agg(jsonb_build_object('section',v.section,'at',v.visited_at) order by v.visited_at desc) from visits v where v.profile_id=p.id),'[]'::jsonb)) order by p.name) from people p),'[]'::jsonb))
 into result;return result;
end $function$;
CREATE OR REPLACE FUNCTION pr_owner_audit.operational_activity(p_day date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb; d date:=(now() at time zone 'America/Montevideo')::date; start_at timestamptz; end_at timestamptz;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.auth_user_id=auth.uid() and p.id='admin-claudio' and p.role='admin') then raise exception 'Solo propietario' using errcode='42501'; end if;
 if p_day is null or p_day<d-29 or p_day>d then raise exception 'Fecha inválida';end if;
 start_at:=p_day::timestamp at time zone 'America/Montevideo'; end_at:=(p_day+1)::timestamp at time zone 'America/Montevideo';
 with events as (
 select profile_id,'inicio'::text section,'Inició sesión'::text action,logged_at at,null::text reaction,null::text feed_key,null::uuid post_id from public.pr_login_events where logged_at>=start_at and logged_at<end_at
 union all select profile_id,'rollerfeed','Comentó una publicación de RollerFeed',created_at,null,feed_key,null from public.rollerfeed_comments where created_at>=start_at and created_at<end_at
 union all select profile_id,'rollerfeed','Reaccionó en RollerFeed',updated_at,reaction,feed_key,null from public.rollerfeed_reactions where updated_at>=start_at and updated_at<end_at
 union all select c.profile_id,'rollerfeed','Comentó una publicación compartida',c.created_at,null,null,c.post_id from public.community_post_comments c join public.community_posts post on post.id=c.post_id where post.visibility='members' and post.deleted_at is null and c.created_at>=start_at and c.created_at<end_at
 union all select r.profile_id,'rollerfeed','Reaccionó a una publicación compartida',r.created_at,r.reaction,null,r.post_id from public.community_post_reactions r join public.community_posts post on post.id=r.post_id where post.visibility='members' and post.deleted_at is null and r.created_at>=start_at and r.created_at<end_at
 union all select profile_id,'rollerfeed','Confirmación de asistencia a evento',updated_at,null,null,null from public.pr_event_rsvps where event_slug='rolleada-navidad-2026' and status='attending' and updated_at>=start_at and updated_at<end_at
 union all select profile_id,'santa',case when participating then 'Confirmó participación' else 'Indicó que no participa' end,updated_at,null,null,null from pr_santa_private.letter where event_id=2026 and participating is not null and updated_at>=start_at and updated_at<end_at
 ), visible as (
 select e.*,p.id actor_id,concat_ws(' ',p.nombre,p.apellido) name,p.foto photo from events e join public.profiles p on p.id=e.profile_id where p.role='alumno' and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id) and case when pg_catalog.pg_input_is_valid(trim(p.fecha_nacimiento),'date') then trim(p.fecha_nacimiento)::date<= (d-interval '18 years')::date else false end
 order by e.at desc limit 1000
 ), enriched as (
 select v.profile_id,v.section,v.action,v.at,v.name,v.photo,case when post.id is not null or t.id is not null or l.id is not null or ev.id is not null or b.id is not null then v.reaction end reaction,
 case when post.id is not null and clip.post_id is not null then 'rclip'
      when post.id is not null then 'post'
      when t.id is not null then 'training'
      when l.id is not null then 'legacy'
      when ev.id is not null then 'event'
      when b.id is not null then 'birthday' end target_kind,
 case when post.id is not null then coalesce(nullif(left(trim(clip.overlay_text),100),''),nullif(left(trim(post.body),100),''),case when clip.post_id is not null then 'RClip compartido' else 'Publicación compartida' end)
      when t.id is not null then coalesce(nullif(left(trim(t.nombre),100),''),'Rodada compartida')
      when l.id is not null then coalesce(nullif(left(trim(l.titulo),100),''),'Novedad de Punta Rollers')
      when ev.id is not null then left(ev.titulo,100)
      when b.id is not null then 'Saludo de cumpleaños · '||concat_ws(' ',b.nombre,b.apellido) end target_title,
 case when post.id is not null then post.id::text when t.id is not null then 'training-'||t.id::text end target_id,
 case when t.id is not null then concat_ws(' ',tp.nombre,tp.apellido) end target_author
 from visible v
 left join public.community_posts post on post.id=v.post_id and post.visibility='members' and post.deleted_at is null
 left join pr_social_internal.rclips clip on clip.post_id=post.id
 left join public.pr_inline_skate_public_activities t on t.id=case when v.feed_key ~ '^training-[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then substring(v.feed_key from 10)::uuid end and t.visible_feed is true and t.eliminada is false and t.es_privada is false
 left join public.profiles_feed tp on tp.id=t.alumno_id
 left join public.actividad_pr l on l.id=case when v.feed_key ~ '^legacy-[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then substring(v.feed_key from 8)::uuid end and l.eliminado is not true and l.creado_por_role in ('admin','profesor') and lower(concat_ws(' ',l.tipo,l.titulo)) !~ '(nota|devoluci[oó]n|evaluaci[oó]n|observaci[oó]n|seguimiento|ficha digital|toma [123]|toma de tiempo|calificaci[oó]n)'
 left join public.rollerfeed_events ev on ev.id=case when v.feed_key ~ '^roller-event-[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then substring(v.feed_key from 14)::uuid end and ev.visible_feed is true
 left join public.profiles_feed b on v.feed_key='birthday-'||b.id||'-'||extract(year from v.at at time zone 'America/Montevideo')::int::text and b.role='alumno'
 )
 select jsonb_build_object('day',p_day,'rows',coalesce(jsonb_agg(to_jsonb(v) order by v.at desc),'[]'::jsonb)) into result from enriched v; return result;
end $function$;