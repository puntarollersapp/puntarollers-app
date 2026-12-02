alter table public.pr_user_presence
 add column if not exists mobile_recent_at timestamptz,
 add column if not exists desktop_recent_at timestamptz,
 add column if not exists desktop_recent_mode text;
alter table public.pr_user_presence add constraint pr_presence_desktop_recent_mode_check check (desktop_recent_mode is null or desktop_recent_mode in ('desktop_classic','pr_next'));

create or replace function pr_owner_audit.presence_recent_modes(p_mobile timestamptz,p_desktop timestamptz,p_desktop_mode text,p_now timestamptz)
returns text[] language sql stable set search_path='' as $$
 select array_remove(array[
 case when p_mobile between p_now-interval '5 minutes' and p_now then 'mobile'::text end,
 case when p_desktop between p_now-interval '5 minutes' and p_now and p_desktop_mode in ('desktop_classic','pr_next') then p_desktop_mode end
 ],null::text);
$$;
revoke all on function pr_owner_audit.presence_recent_modes(timestamptz,timestamptz,text,timestamptz) from public,anon,authenticated;

create or replace function public.pr_presence_heartbeat_v4(p_mode text)
returns void language plpgsql security definer set search_path='' as $$
declare pid text;
begin
 if (select auth.uid()) is null then raise exception 'No autorizado' using errcode='42501'; end if;
 select p.id into pid from public.profiles p where p.auth_user_id=(select auth.uid()) limit 1;
 if pid is null then raise exception 'No autorizado' using errcode='42501'; end if;
 perform public.pr_presence_heartbeat_v3(p_mode);
 if pr_owner_audit.presence_mode_eligible(pid) then
  update public.pr_user_presence u set
   mobile_recent_at=case when p_mode='mobile' then u.last_seen else u.mobile_recent_at end,
   desktop_recent_at=case when p_mode in ('pr_next','desktop_classic') then u.last_seen else u.desktop_recent_at end,
   desktop_recent_mode=case when p_mode in ('pr_next','desktop_classic') then p_mode else u.desktop_recent_mode end
  where u.profile_id=pid;
 else
  update public.pr_user_presence set mobile_recent_at=null,desktop_recent_at=null,desktop_recent_mode=null where profile_id=pid;
 end if;
end;
$$;
revoke all on function public.pr_presence_heartbeat_v4(text) from public,anon,authenticated;
grant execute on function public.pr_presence_heartbeat_v4(text) to authenticated;

create or replace function public.pr_feed_daily_users_v4()
returns table(profile_id text,nombre text,apellido text,foto text,role text,is_online boolean,connection_mode text,last_connection_mode text,connection_modes text[])
language plpgsql security definer set search_path='' as $$
declare viewer text; eligible boolean;
begin
 if (select auth.uid()) is null then raise exception 'Acceso denegado' using errcode='42501'; end if;
 select p.id into viewer from public.profiles p where p.auth_user_id=(select auth.uid()) and p.role in ('admin','profesor','alumno') limit 1;
 if viewer is null then raise exception 'Acceso denegado' using errcode='42501'; end if;
 eligible:=pr_owner_audit.presence_mode_eligible(viewer);
 return query
 select f.profile_id,f.nombre,f.apellido,f.foto,f.role,f.is_online,f.connection_mode,f.last_connection_mode,
 case when eligible and f.is_online and pr_owner_audit.presence_mode_eligible(f.profile_id) then
 pr_owner_audit.presence_recent_modes(u.mobile_recent_at,u.desktop_recent_at,u.desktop_recent_mode,now())
 else array[]::text[] end
 from public.pr_feed_daily_users_v3() f join public.pr_user_presence u on u.profile_id=f.profile_id
 order by f.is_online desc,u.last_seen desc,f.profile_id;
end;
$$;
revoke all on function public.pr_feed_daily_users_v4() from public,anon,authenticated;
grant execute on function public.pr_feed_daily_users_v4() to authenticated;

-- Only recent coarse categories, without per-device identifiers or a session log.
select cron.schedule('pr-next-presence-recent-expiry','*/5 * * * *',
 $job$update public.pr_user_presence set
 mobile_recent_at=case when mobile_recent_at<now()-interval '5 minutes' then null else mobile_recent_at end,
 desktop_recent_mode=case when desktop_recent_at<now()-interval '5 minutes' then null else desktop_recent_mode end,
 desktop_recent_at=case when desktop_recent_at<now()-interval '5 minutes' then null else desktop_recent_at end
 where mobile_recent_at<now()-interval '5 minutes' or desktop_recent_at<now()-interval '5 minutes'$job$);
