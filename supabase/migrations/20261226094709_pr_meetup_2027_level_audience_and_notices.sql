-- PR Meet Up: director-only 2027 creation, exact-level audience and existing private notices.
-- No invitations or actual outings in migration. No history modifications; legacy rows retain the original level and are not marked 2027.
begin;
alter table pr_social_internal.meetups add column level_2027 text check (level_2027 is null or level_2027 in ('todos','B1','B2','B3','B4'));
-- Preserve existing adult/social access requirements. A linked child cannot be a recipient.
-- Special personal-only profiles must also satisfy the existing active pass rule.
create function pr_social_internal.meetup_2027_eligible(p_id text)
returns boolean language sql stable set search_path='' as $$
 select pr_social_internal.meetup_adult(p_id)
 and exists(select 1 from public.profiles p where p.id=p_id
   and p.role in ('admin','profesor','alumno')
   and (case when p.role='alumno' and p.es_solo_personalizadas then pr_personal_internal.has_active_pass(p.id) else p.acceso_habilitado is true end)
   and not exists(select 1 from public.pr_kids_children c where c.treasury_profile_id=p.id))
$$;
revoke all on function pr_social_internal.meetup_2027_eligible(text) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION pr_social_internal.meetup_visible(p_id uuid, p_viewer text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
select exists(select 1 from pr_social_internal.meetups m where m.id=p_id and pr_social_internal.meetup_adult(m.organizer_id) and (m.organizer_id=p_viewer or m.audience='members' or public.community_are_friends(m.organizer_id,p_viewer)) and not exists(select 1 from public.community_blocks b where (b.blocker_profile_id=p_viewer and b.blocked_profile_id=m.organizer_id) or (b.blocker_profile_id=m.organizer_id and b.blocked_profile_id=p_viewer)) AND (not (m.level_2027 is not null) OR (pr_social_internal.meetup_2027_eligible(p_viewer) AND (m.organizer_id=p_viewer OR m.level_2027='todos' OR EXISTS(SELECT 1 FROM public.pr_training_v2_progression l WHERE l.profile_id=p_viewer AND l.level_code=m.level_2027)))))
$function$;
CREATE OR REPLACE FUNCTION public.pr_meetup_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare pid text:=public.pr_current_profile_id();
begin
 if not pr_social_internal.allowed() then return jsonb_build_object('eligible',false,'items','[]'::jsonb);end if;
 if not pr_social_internal.meetup_adult(pid) then return jsonb_build_object('eligible',false,'items','[]'::jsonb);end if;
 return jsonb_build_object('eligible',true,'items',coalesce((select jsonb_agg(x.item order by x.starts_at) from (
 select m.starts_at,jsonb_build_object('id',m.id,'edition_2027',(m.level_2027 is not null),'title',m.title,'meeting_point',m.meeting_point,'starts_at',m.starts_at,'distance_km',m.distance_km,'pace',m.pace,'skill_level',coalesce(m.level_2027,m.skill_level),'audience',m.audience,'notes',m.notes,'capacity',m.capacity,'cancelled',m.cancelled_at is not null,'invited',exists(select 1 from pr_social_internal.meetup_invites i where i.meetup_id=m.id and i.recipient_id=pid and i.declined_at is null),'mine',m.organizer_id=pid,'joined',exists(select 1 from pr_social_internal.meetup_members mm where mm.meetup_id=m.id and mm.profile_id=pid),'count',1+(select count(*) from pr_social_internal.meetup_members mm where mm.meetup_id=m.id and (case when (m.level_2027 is not null) then pr_social_internal.meetup_visible(m.id,mm.profile_id) else pr_social_internal.meetup_adult(mm.profile_id) end)),'organizer',jsonb_build_object('name',concat_ws(' ',p.nombre,p.apellido),'photo',p.foto),'participants',coalesce((select jsonb_agg(jsonb_build_object('name',concat_ws(' ',q.nombre,q.apellido),'photo',q.foto)) from pr_social_internal.meetup_members mm join public.profiles q on q.id=mm.profile_id left join public.community_privacy cp on cp.profile_id=q.id where mm.meetup_id=m.id and (case when (m.level_2027 is not null) then pr_social_internal.meetup_visible(m.id,q.id) else pr_social_internal.meetup_adult(q.id) end) and (q.id=pid or (coalesce(cp.discoverable,true) and public.community_are_friends(pid,q.id))) and not exists(select 1 from public.community_blocks b where (b.blocker_profile_id=pid and b.blocked_profile_id=q.id) or (b.blocker_profile_id=q.id and b.blocked_profile_id=pid))),'[]'::jsonb)) item
 from pr_social_internal.meetups m join public.profiles p on p.id=m.organizer_id where m.starts_at>now()-interval '2 hours' and m.starts_at<now()+interval '60 days' and pr_social_internal.meetup_visible(m.id,pid) and (m.cancelled_at is null or m.organizer_id=pid or exists(select 1 from pr_social_internal.meetup_members mm where mm.meetup_id=m.id and mm.profile_id=pid) or exists(select 1 from pr_social_internal.meetup_invites i where i.meetup_id=m.id and i.recipient_id=pid and i.declined_at is null)) order by m.starts_at limit 60)x),'[]'::jsonb));
end $function$;
CREATE OR REPLACE FUNCTION public.pr_meetup_action(p_id uuid, p_action text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare pid text:=public.pr_current_profile_id(); m pr_social_internal.meetups%rowtype;
begin
 if not pr_social_internal.allowed() or not pr_social_internal.meetup_adult(pid) then raise exception 'Meet Up no disponible' using errcode='42501';end if;
 select * into m from pr_social_internal.meetups where id=p_id for update;
 if not found or not pr_social_internal.meetup_visible(p_id,pid) then raise exception 'Salida no disponible' using errcode='42501';end if;
 if p_action='cancel' then
 if m.organizer_id<>pid and not pr_social_internal.is_owner() then raise exception 'Solo el organizador puede cancelar' using errcode='42501';end if;
 update pr_social_internal.meetups set cancelled_at=coalesce(cancelled_at,now()) where id=p_id;return true;
 elsif p_action='leave' then delete from pr_social_internal.meetup_members where meetup_id=p_id and profile_id=pid;return true;
 elsif p_action='join' then
 if m.cancelled_at is not null or m.starts_at<=now() or m.organizer_id=pid then raise exception 'No podés sumarte a esta salida';end if;
 if exists(select 1 from pr_social_internal.meetup_members where meetup_id=p_id and profile_id=pid) then return true;end if;
 if 1+(select count(*) from pr_social_internal.meetup_members where meetup_id=p_id and (case when (m.level_2027 is not null) then pr_social_internal.meetup_visible(m.id,profile_id) else pr_social_internal.meetup_adult(profile_id) end))>=m.capacity then raise exception 'La salida está completa';end if;
 insert into pr_social_internal.meetup_members(meetup_id,profile_id) values(p_id,pid) on conflict do nothing;return true;
 else raise exception 'Acción inválida';end if;
end $function$;
CREATE OR REPLACE FUNCTION pr_social_internal.meetup_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare oid text; rid text; mid uuid;
begin
 if now()<'2026-12-01 03:00:00+00'::timestamptz then return new;end if;
 if tg_table_name='meetup_members' then
 mid:=new.meetup_id;rid:=new.profile_id;select organizer_id into oid from pr_social_internal.meetups where id=mid;
 if oid<>rid and not exists(select 1 from public.community_notifications n where n.recipient_id=oid and n.actor_id=rid and n.kind='meetup_join' and n.entity_id=mid) then
 insert into public.community_notifications(recipient_id,actor_id,kind,entity_type,entity_id,text) values(oid,rid,'meetup_join','meetup',mid,'Un integrante se sumó a tu salida de PR Meet Up.');
 end if;
 update public.community_notifications set read_at=coalesce(read_at,now()) where recipient_id=rid and kind='meetup_invite' and entity_id=mid;
 elsif tg_table_name='meetups' and old.cancelled_at is null and new.cancelled_at is not null then
 insert into public.community_notifications(recipient_id,actor_id,kind,entity_type,entity_id,text)
 select q.id,new.organizer_id,'meetup_cancel','meetup',new.id,'Una salida de PR Meet Up en la que participabas o a la que fuiste invitado fue cancelada.' from (select profile_id id from pr_social_internal.meetup_members where meetup_id=new.id union select recipient_id id from pr_social_internal.meetup_invites where meetup_id=new.id and declined_at is null) q where q.id<>new.organizer_id and pr_social_internal.meetup_adult(q.id) and (not (new.level_2027 is not null) or pr_social_internal.meetup_visible(new.id,q.id)) and not exists(select 1 from public.community_blocks b where (b.blocker_profile_id=q.id and b.blocked_profile_id=new.organizer_id) or (b.blocker_profile_id=new.organizer_id and b.blocked_profile_id=q.id));
 end if;return new;
end $function$;

create function public.pr_meetup_create_2027(p_title text,p_point text,p_starts timestamptz,p_distance numeric,p_pace text,p_level text,p_audience text,p_notes text,p_capacity integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare pid text:=public.pr_current_profile_id(); mid uuid; n integer; requested_distance numeric(5,1):=p_distance;
begin
 if not pr_social_internal.is_owner() or not pr_social_internal.allowed() or not pr_social_internal.meetup_2027_eligible(pid) then
   raise exception 'Meet Up 2027 no disponible' using errcode='42501';
 end if;
 if p_level is null or p_level not in ('todos','B1','B2','B3','B4') then raise exception 'Elegí un nivel oficial válido.'; end if;
 if p_audience is null or p_audience not in ('friends','members') then raise exception 'Elegí una audiencia válida.'; end if;
 if p_starts is null or p_starts<=greatest(now()+interval '15 minutes','2026-12-01 03:00:00+00'::timestamptz) or p_starts>now()+interval '60 days' then
   raise exception 'Elegí una fecha futura dentro de los próximos 60 días y posterior al lanzamiento.';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('meetup:'||pid,0));
 -- Exact same future outing submitted again is a retry, not a second notification broadcast.
 select m.id into mid from pr_social_internal.meetups m
 where (m.level_2027 is not null) and m.organizer_id=pid and m.cancelled_at is null
 and m.title=btrim(p_title) and m.meeting_point=btrim(p_point)
 and m.starts_at=p_starts and m.distance_km is not distinct from requested_distance
 and m.pace=p_pace and m.level_2027=p_level and m.audience=p_audience
 and m.notes=btrim(coalesce(p_notes,'')) and m.capacity=p_capacity
 order by m.created_at limit 1;
 if found then
   select count(*)::integer into n from public.community_notifications q
   where q.actor_id=pid and q.entity_type='meetup' and q.kind='meetup_invite' and q.entity_id=mid;
   return jsonb_build_object('id',mid,'notified',n,'created',false);
 end if;
 if (select count(*) from pr_social_internal.meetups where organizer_id=pid and starts_at>now() and cancelled_at is null)>=5 then
   raise exception 'Podés tener hasta cinco salidas próximas.';
 end if;
 insert into pr_social_internal.meetups(organizer_id,title,meeting_point,starts_at,distance_km,pace,skill_level,audience,notes,capacity,level_2027)
 values(pid,btrim(p_title),btrim(p_point),p_starts,requested_distance,p_pace,'todos',p_audience,btrim(coalesce(p_notes,'')),p_capacity,p_level)
 returning id into mid;
 -- Same visibility predicate used for read, join, invite candidates and manual invite validation.
 -- Reuse existing invite and notice structures, including duplicate guard and deep link;
 -- no fake/public feed posts and no notification to a person lacking authenticated active membership.
 with inserted as (
  insert into pr_social_internal.meetup_invites(meetup_id,recipient_id)
  select mid,p.id from public.profiles p
  where p.id<>pid and pr_social_internal.meetup_visible(mid,p.id)
  on conflict do nothing returning recipient_id
 )
 insert into public.community_notifications(recipient_id,actor_id,kind,entity_type,entity_id,text)
 select recipient_id,pid,'meetup_invite','meetup',mid,'Hay una nueva salida de PR Meet Up para vos. Entrá para conocer los detalles.' from inserted;
 get diagnostics n=row_count;
 return jsonb_build_object('id',mid,'notified',n,'created',true);
end $$;
revoke all on function public.pr_meetup_create_2027(text,text,timestamptz,numeric,text,text,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.pr_meetup_create_2027(text,text,timestamptz,numeric,text,text,text,text,integer) to authenticated;

-- One notification row is read in both centers. The recipient guards are unchanged.
-- Specific-level eligibility is rechecked when a member opens either center.
create function pr_social_internal.meetup_2027_notice_visible(p_kind text,p_type text,p_id uuid,p_viewer text)
returns boolean language sql stable set search_path='' as $$
 select p_kind in ('meetup_invite','meetup_join','meetup_cancel') and p_type='meetup'
 and exists(select 1 from pr_social_internal.meetups m where m.id=p_id and m.level_2027 is not null)
 and pr_social_internal.meetup_visible(p_id,p_viewer)
$$;
create function pr_social_internal.meetup_2027_social_notice_allowed(p_kind text,p_type text,p_id uuid,p_viewer text)
returns boolean language sql stable set search_path='' as $$
 select case when p_kind in ('meetup_invite','meetup_join','meetup_cancel') and p_type='meetup'
 and exists(select 1 from pr_social_internal.meetups m where m.id=p_id and m.level_2027 is not null)
 then pr_social_internal.meetup_visible(p_id,p_viewer) else true end
$$;
revoke all on function pr_social_internal.meetup_2027_notice_visible(text,text,uuid,text),pr_social_internal.meetup_2027_social_notice_allowed(text,text,uuid,text) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.pr_rollerfeed_notifications(p_count_only boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare pid text:=public.pr_current_profile_id(); cnt bigint; result jsonb:='[]'::jsonb;
begin
 if not public.community_is_active_member(pid) then return jsonb_build_object('items',result,'unread_count',0);end if;
 select count(*) into cnt from public.community_notifications n where n.recipient_id=pid and n.read_at is null and (pr_social_internal.is_general_notice(n.kind) or pr_social_internal.meetup_2027_notice_visible(n.kind,n.entity_type,n.entity_id,pid)) and (n.kind<>'pr_general_news' or pr_social_internal.rf_visible_news(n.entity_id)) and (n.kind<>'pr_general_staff_post' or pr_social_internal.rf_visible_staff_post(n.entity_id));
 if not p_count_only then
 select coalesce(jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'entity_type',n.entity_type,'entity_id',n.entity_id,'text',case when n.kind='pr_general_news' then coalesce('Novedad en RollerFeed: '||f.title,n.text) else n.text end,'created_at',n.created_at,'read_at',n.read_at) order by (n.read_at is not null),n.created_at desc nulls last,n.id),'[]'::jsonb) into result
 from (select * from public.community_notifications n where n.recipient_id=pid and (pr_social_internal.is_general_notice(n.kind) or pr_social_internal.meetup_2027_notice_visible(n.kind,n.entity_type,n.entity_id,pid)) and (n.kind<>'pr_general_news' or pr_social_internal.rf_visible_news(n.entity_id)) and (n.kind<>'pr_general_staff_post' or pr_social_internal.rf_visible_staff_post(n.entity_id)) order by (n.read_at is not null),n.created_at desc nulls last,n.id limit 100) n
 left join public.pr_feed_news f on n.kind='pr_general_news' and f.id=n.entity_id;
 end if;
 return jsonb_build_object('items',result,'unread_count',cnt);
end $function$;
CREATE OR REPLACE FUNCTION public.pr_rollerfeed_mark_read(p_notice uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare pid text:=public.pr_current_profile_id(); affected integer;
begin
 if not public.community_is_active_member(pid) then raise exception 'RollerFeed no disponible' using errcode='42501';end if;
 update public.community_notifications n set read_at=now() where n.recipient_id=pid and n.read_at is null and (pr_social_internal.is_general_notice(n.kind) or pr_social_internal.meetup_2027_notice_visible(n.kind,n.entity_type,n.entity_id,pid)) and (n.kind<>'pr_general_news' or pr_social_internal.rf_visible_news(n.entity_id)) and (n.kind<>'pr_general_staff_post' or pr_social_internal.rf_visible_staff_post(n.entity_id)) and (p_notice is null or n.id=p_notice);
 get diagnostics affected=row_count;
 return affected;
end $function$;
CREATE OR REPLACE FUNCTION public.pr_social_notifications()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare pid text:=public.pr_current_profile_id(); result jsonb; cnt bigint;
begin
 if not pr_social_internal.allowed() then return jsonb_build_object('items','[]'::jsonb,'unread_count',0);end if;
 select count(*) into cnt from public.community_notifications n where n.recipient_id=pid and n.read_at is null and not pr_social_internal.is_general_notice(n.kind) and pr_social_internal.meetup_2027_social_notice_allowed(n.kind,n.entity_type,n.entity_id,pid);
 select coalesce(jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'entity_type',n.entity_type,'entity_id',n.entity_id,'text',n.text,'read_at',n.read_at,'created_at',n.created_at,'actor',jsonb_build_object('id',p.id,'nombre',p.nombre,'apellido',p.apellido,'foto',p.foto),'pending_invite',case when n.kind in('album_collab_invite','album_invite') then exists(select 1 from public.community_album_members m where m.album_id=n.entity_id and m.profile_id=pid and m.status in('pending','invited')) else false end) order by (n.read_at is not null),n.created_at desc,n.id),'[]'::jsonb) into result from (select * from public.community_notifications n where n.recipient_id=pid and not pr_social_internal.is_general_notice(n.kind) and pr_social_internal.meetup_2027_social_notice_allowed(n.kind,n.entity_type,n.entity_id,pid) order by (n.read_at is not null),n.created_at desc,n.id limit 100)n left join public.profiles p on p.id=n.actor_id;
 return jsonb_build_object('items',result,'unread_count',cnt);
end $function$;
CREATE OR REPLACE FUNCTION public.pr_social_mark_notifications_read(p_notice uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare pid text:=public.pr_current_profile_id(); n int;
begin
 if not pr_social_internal.allowed() then raise exception 'PR Social no disponible' using errcode='42501';end if;
 update public.community_notifications x set read_at=now() where x.recipient_id=pid and x.read_at is null and not pr_social_internal.is_general_notice(x.kind) and pr_social_internal.meetup_2027_social_notice_allowed(x.kind,x.entity_type,x.entity_id,pid) and (p_notice is null or x.id=p_notice);
 get diagnostics n=row_count;return n;
end $function$;
CREATE OR REPLACE FUNCTION public.pr_community_badge_counts()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me text:=public.pr_current_profile_id(); notes bigint; messages bigint; requests bigint; extra_requests bigint;
begin
 if not public.community_is_active_member(me) then return jsonb_build_object('notifications',0,'messages',0,'requests',0,'total',0);end if;
 select count(*) into notes from public.community_notifications n where n.recipient_id=me and n.read_at is null and not pr_social_internal.is_general_notice(n.kind) and pr_social_internal.meetup_2027_social_notice_allowed(n.kind,n.entity_type,n.entity_id,me);
 select count(*) into messages from public.pr_dm_messages m join public.pr_dm_conversations c on c.id=m.conversation_id join public.profiles p on p.id=case when c.profile_a_id=me then c.profile_b_id else c.profile_a_id end where me in(c.profile_a_id,c.profile_b_id) and p.estado='Activo' and p.acceso_habilitado is true and public.pr_dm_are_friends(c.profile_a_id,c.profile_b_id) and m.sender_profile_id<>me and m.read_at is null and not exists(select 1 from public.pr_dm_message_hides h where h.message_id=m.id and h.profile_id=me);
 select count(*),count(*) filter(where not exists(select 1 from public.community_notifications n where n.recipient_id=me and n.kind='friend_request' and n.entity_id=r.id and n.read_at is null)) into requests,extra_requests from public.community_friend_requests r join public.profiles p on p.id=r.sender_profile_id where r.receiver_profile_id=me and r.status='pending' and p.estado='Activo' and p.acceso_habilitado is true and not exists(select 1 from public.community_blocks b where (b.blocker_profile_id=me and b.blocked_profile_id=p.id) or (b.blocker_profile_id=p.id and b.blocked_profile_id=me));
 return jsonb_build_object('notifications',notes,'messages',messages,'requests',requests,'total',notes+messages+extra_requests);
end $function$;

commit;
