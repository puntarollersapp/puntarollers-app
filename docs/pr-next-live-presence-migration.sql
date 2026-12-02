-- PR NEXT Live Presence: reference copy of the migration applied in production.
-- Canonical history: supabase/migrations/20261202010258_pr_next_live_presence_adult_opt_in.sql
-- Beta and production schema/grant checks passed; authenticated browser acceptance remains outstanding.
-- Production activation is restricted to verified eligible adult profiles after the informational acknowledgement.
-- Existing functions and presence table privileges remain unchanged.
begin;

alter table public.pr_user_presence
  add column if not exists connection_mode text,
  add column if not exists mode_seen_at timestamptz;
alter table public.pr_user_presence
  add constraint pr_presence_mode_allowed
  check (connection_mode is null or connection_mode in ('mobile','desktop_classic','pr_next'));

-- Reuse the same eligibility criteria as PR Analytics, extended to adult staff.
-- This private helper may only be used internally by owner-owned functions.
create or replace function pr_owner_audit.presence_mode_eligible(p_profile text)
returns boolean language sql stable set search_path = ''
as $$
 select exists(
   select 1 from public.profiles p
   where p.id=p_profile and p.role in ('admin','profesor','alumno')
     and p.estado='Activo' and p.acceso_habilitado is true
     and p.auth_user_id is not null
     and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id)
     and case when pg_catalog.pg_input_is_valid(trim(p.fecha_nacimiento),'date')
       then trim(p.fecha_nacimiento)::date <= ((now() at time zone 'America/Montevideo')::date-interval '18 years')::date
       else false end
 );
$$;
revoke all on function pr_owner_audit.presence_mode_eligible(text) from public, anon, authenticated;

create or replace function public.pr_presence_heartbeat_v2(p_mode text)
returns void language plpgsql security definer set search_path = ''
as $$
declare pid text;
begin
 if (select auth.uid()) is null then raise exception 'No autorizado' using errcode='42501'; end if;
 select p.id into pid from public.profiles p where p.auth_user_id=(select auth.uid()) limit 1;
 if pid is null then raise exception 'No autorizado' using errcode='42501'; end if;
 if p_mode is not null and p_mode not in ('mobile','desktop_classic','pr_next') then
   raise exception 'Modalidad inválida' using errcode='22023';
 end if;
 -- Preserve the legacy heartbeat for all existing users; write only own row.
 perform public.pr_presence_heartbeat();
 if p_mode is not null and pr_owner_audit.presence_mode_eligible(pid) then
   update public.pr_user_presence set connection_mode=p_mode,mode_seen_at=last_seen where profile_id=pid;
 else
   update public.pr_user_presence set connection_mode=null,mode_seen_at=null where profile_id=pid;
 end if;
end;
$$;
revoke all on function public.pr_presence_heartbeat_v2(text) from public, anon, authenticated;
grant execute on function public.pr_presence_heartbeat_v2(text) to authenticated;

create or replace function public.pr_feed_daily_users_v2()
returns table(profile_id text,nombre text,apellido text,foto text,role text,is_online boolean,connection_mode text)
language plpgsql security definer set search_path = ''
as $$
declare viewer text; eligible boolean;
begin
 if (select auth.uid()) is null then raise exception 'Acceso denegado' using errcode='42501'; end if;
 select p.id into viewer from public.profiles p
 where p.auth_user_id=(select auth.uid()) and p.role in ('admin','profesor','alumno') limit 1;
 if viewer is null then raise exception 'Acceso denegado' using errcode='42501'; end if;
 eligible:=pr_owner_audit.presence_mode_eligible(viewer);
 -- Keep current roster authorization and ordering; use shared identity only.
 return query
 select legacy.profile_id,shared.nombre,shared.apellido,shared.foto,legacy.role,legacy.is_online,
 case when eligible and legacy.is_online
      and u.mode_seen_at=u.last_seen
      and u.mode_seen_at>=now()-interval '5 minutes'
      and pr_owner_audit.presence_mode_eligible(legacy.profile_id)
      then u.connection_mode else null end
 from public.pr_feed_daily_users() legacy
 join public.profiles_feed shared on shared.id=legacy.profile_id
 join public.pr_user_presence u on u.profile_id=legacy.profile_id
 order by legacy.is_online desc,u.last_seen desc,legacy.profile_id;
end;
$$;
revoke all on function public.pr_feed_daily_users_v2() from public, anon, authenticated;
grant execute on function public.pr_feed_daily_users_v2() to authenticated;

-- No raw device history. Remove the single category once expired.
-- pg_cron 1.6.4 exists in production; confirm matching isolated setup first.
select cron.schedule('pr-next-presence-expiry','*/5 * * * *',
  $job$update public.pr_user_presence set connection_mode=null,mode_seen_at=null
    where mode_seen_at is not null and (mode_seen_at < now()-interval '5 minutes' or mode_seen_at is distinct from last_seen)$job$);

commit;

-- Rollback (only after disabling VITE_PR_NEXT_LIVE_PRESENCE and redeploying):
-- select cron.unschedule('pr-next-presence-expiry');
-- drop function public.pr_feed_daily_users_v2();
-- drop function public.pr_presence_heartbeat_v2(text);
-- drop function pr_owner_audit.presence_mode_eligible(text);
-- alter table public.pr_user_presence drop constraint pr_presence_mode_allowed,
--   drop column connection_mode, drop column mode_seen_at;
