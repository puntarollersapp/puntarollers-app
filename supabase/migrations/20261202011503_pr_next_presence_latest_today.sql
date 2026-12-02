alter table public.pr_user_presence add column if not exists mode_day_seen_at timestamptz;

create or replace function pr_owner_audit.presence_today_mode(p_mode text,p_seen timestamptz,p_last timestamptz,p_day_seen timestamptz,p_now timestamptz)
returns text language sql stable set search_path='' as $$
 select case when p_mode in ('mobile','desktop_classic','pr_next')
 and p_seen=p_last and p_seen=p_day_seen
 and p_seen >= (date_trunc('day',p_now at time zone 'America/Montevideo') at time zone 'America/Montevideo')
 and p_seen<=p_now then p_mode else null end;
$$;
revoke all on function pr_owner_audit.presence_today_mode(text,timestamptz,timestamptz,timestamptz,timestamptz) from public,anon,authenticated;

create or replace function public.pr_presence_heartbeat_v3(p_mode text)
returns void language plpgsql security definer set search_path='' as $$
declare pid text;
begin
 if (select auth.uid()) is null then raise exception 'No autorizado' using errcode='42501'; end if;
 select p.id into pid from public.profiles p where p.auth_user_id=(select auth.uid()) limit 1;
 if pid is null then raise exception 'No autorizado' using errcode='42501'; end if;
 perform public.pr_presence_heartbeat_v2(p_mode);
 update public.pr_user_presence u set mode_day_seen_at=case
   when u.connection_mode is not null and u.mode_seen_at=u.last_seen
    and pr_owner_audit.presence_mode_eligible(pid) then u.mode_seen_at else null end
 where u.profile_id=pid;
end;
$$;
revoke all on function public.pr_presence_heartbeat_v3(text) from public,anon,authenticated;
grant execute on function public.pr_presence_heartbeat_v3(text) to authenticated;

create or replace function public.pr_feed_daily_users_v3()
returns table(profile_id text,nombre text,apellido text,foto text,role text,is_online boolean,connection_mode text,last_connection_mode text)
language plpgsql security definer set search_path='' as $$
declare viewer text; eligible boolean;
begin
 if (select auth.uid()) is null then raise exception 'Acceso denegado' using errcode='42501'; end if;
 select p.id into viewer from public.profiles p where p.auth_user_id=(select auth.uid()) and p.role in ('admin','profesor','alumno') limit 1;
 if viewer is null then raise exception 'Acceso denegado' using errcode='42501'; end if;
 eligible:=pr_owner_audit.presence_mode_eligible(viewer);
 return query
 select f.profile_id,f.nombre,f.apellido,f.foto,f.role,f.is_online,f.connection_mode,
 case when eligible and not f.is_online and pr_owner_audit.presence_mode_eligible(f.profile_id)
 then pr_owner_audit.presence_today_mode(u.connection_mode,u.mode_seen_at,u.last_seen,u.mode_day_seen_at,now()) else null end
 from public.pr_feed_daily_users_v2() f
 join public.pr_user_presence u on u.profile_id=f.profile_id
 order by f.is_online desc,u.last_seen desc,f.profile_id;
end;
$$;
revoke all on function public.pr_feed_daily_users_v3() from public,anon,authenticated;
grant execute on function public.pr_feed_daily_users_v3() to authenticated;

-- Retain only one coarse category until local midnight for new clients.
-- Older v2 clients remain subject to the previous five-minute expiry.
select cron.schedule('pr-next-presence-expiry','*/5 * * * *',
 $job$update public.pr_user_presence set connection_mode=null,mode_seen_at=null,mode_day_seen_at=null
 where mode_seen_at is not null and (
 mode_seen_at is distinct from last_seen or
 case when mode_day_seen_at=mode_seen_at then
 mode_seen_at < (date_trunc('day',now() at time zone 'America/Montevideo') at time zone 'America/Montevideo')
 else mode_seen_at<now()-interval '5 minutes' end
 )$job$);
