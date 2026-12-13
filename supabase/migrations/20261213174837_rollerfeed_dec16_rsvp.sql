
create schema if not exists pr_rollerfeed_event_private;
revoke all on schema pr_rollerfeed_event_private from public, anon;
grant usage on schema pr_rollerfeed_event_private to authenticated;


create policy dec16_event_insert_through_rpc on public.pr_event_rsvps as restrictive
for insert to authenticated with check (event_slug <> 'rollerfeed-clase-especial-2026-12-16');
create policy dec16_event_update_through_rpc on public.pr_event_rsvps as restrictive
for update to authenticated using (event_slug <> 'rollerfeed-clase-especial-2026-12-16')
with check (event_slug <> 'rollerfeed-clase-especial-2026-12-16');
create policy dec16_event_delete_through_rpc on public.pr_event_rsvps as restrictive
for delete to authenticated using (event_slug <> 'rollerfeed-clase-especial-2026-12-16');

create function pr_rollerfeed_event_private.dec16_adult_profile(p_id text)
returns boolean language sql stable set search_path = '' as $$
select exists (
  select 1 from public.profiles p where p.id = p_id
    and p.role in ('alumno','admin','profesor') and p.verificado is true
    and exists (select 1 from public.pr_kids_guardians g where g.adult_profile_id = p.id and g.auth_user_id = p.auth_user_id and g.estado = 'activo')
    and p.estado is distinct from 'Inactivo'
    and not exists (select 1 from public.pr_kids_children k where k.treasury_profile_id = p.id)
    and case when pg_catalog.btrim(p.fecha_nacimiento) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
              and pg_catalog.pg_input_is_valid(pg_catalog.btrim(p.fecha_nacimiento), 'date')
      then pg_catalog.btrim(p.fecha_nacimiento)::date <=
        ((pg_catalog.now() at time zone 'America/Montevideo')::date - interval '18 years')::date
      else false end
)
$$;
revoke all on function pr_rollerfeed_event_private.dec16_adult_profile(text) from public, anon, authenticated;

create function pr_rollerfeed_event_private.dec16_rsvp(p_attending boolean, p_show_avatar boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pid text;
  slug constant text := 'rollerfeed-clase-especial-2026-12-16';
  can_reply boolean;
  can_share boolean;
  my_attendance boolean;
  my_visible boolean;
  event_time timestamptz;
  total integer;
  people jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  pid := public.pr_current_profile_id();
  if pid is null or not exists (select 1 from public.profiles_feed f where f.id = pid) then
    raise exception 'Profile unavailable' using errcode = '42501';
  end if;
  select n.event_at into event_time from public.pr_feed_news n
    where n.id = '48d4f77a-44d5-4fb7-b4e4-ee6384201612'::uuid
      and n.published and n.kind = 'event' and n.allow_rsvp;
  if not found or event_time is null then raise exception 'Event unavailable'; end if;
  can_reply := pg_catalog.now() < event_time;
  can_share := pr_rollerfeed_event_private.dec16_adult_profile(pid)
    and exists (select 1 from public.profiles_feed f where f.id = pid and nullif(pg_catalog.btrim(f.foto),'') is not null);
  if p_attending = false and p_show_avatar is not null then raise exception 'Conflicting RSVP options'; end if;
  if p_attending is not null or p_show_avatar is not null then
    if (p_attending = true or p_show_avatar = true) and not can_reply then raise exception 'RSVP not open'; end if;
    if p_show_avatar = true and not can_share then raise exception 'Foto no disponible para este perfil'; end if;
    if p_attending = true then
      insert into public.pr_event_rsvps(event_slug, profile_id, status, event_avatar_visible)
      values(slug, pid, 'attending', coalesce(p_show_avatar,false))
      on conflict (event_slug,profile_id) do update
        set status = 'attending',
            event_avatar_visible = case when pr_event_rsvps.status = 'attending'
              then coalesce(p_show_avatar, pr_event_rsvps.event_avatar_visible, false)
              else coalesce(p_show_avatar,false) end,
            updated_at = pg_catalog.now();
    elsif p_attending = false then
      delete from public.pr_event_rsvps r where r.event_slug = slug and r.profile_id = pid;
    else
      update public.pr_event_rsvps r set event_avatar_visible = p_show_avatar, updated_at = pg_catalog.now()
        where r.event_slug = slug and r.profile_id = pid and r.status = 'attending';
      if not found then raise exception 'Confirmá asistencia primero'; end if;
    end if;
  end if;
  select count(*)::integer, coalesce(bool_or(r.profile_id = pid), false),
    coalesce(bool_or(r.profile_id = pid and r.event_avatar_visible is true), false)
  into total, my_attendance, my_visible
  from public.pr_event_rsvps r join public.profiles_feed f on f.id = r.profile_id
  where r.event_slug = slug and r.status = 'attending';
  select coalesce(jsonb_agg(jsonb_build_object('photo_url',q.foto,'display_name',q.display_name)
    order by q.created_at,q.row_id), '[]'::jsonb) into people
  from (
    select f.foto, pg_catalog.left(pg_catalog.btrim(pg_catalog.concat_ws(' ',f.nombre,f.apellido)),80)
      as display_name, r.created_at, r.id as row_id
    from public.pr_event_rsvps r join public.profiles_feed f on f.id = r.profile_id
    where r.event_slug = slug and r.status = 'attending' and r.event_avatar_visible is true
      and nullif(pg_catalog.btrim(f.foto),'') is not null
      and pr_rollerfeed_event_private.dec16_adult_profile(r.profile_id)
    order by r.created_at,r.id limit 12
  ) q;
  return jsonb_build_object('count',total,'attending',my_attendance,'open',can_reply,
    'people',people,'can_share_avatar',can_share,'event_avatar_visible',can_share and my_visible);
end;
$$;
revoke all on function pr_rollerfeed_event_private.dec16_rsvp(boolean,boolean) from public, anon;
grant execute on function pr_rollerfeed_event_private.dec16_rsvp(boolean,boolean) to authenticated;

create function public.pr_feed_dec16_rsvp(p_attending boolean default null, p_show_avatar boolean default null)
returns jsonb language sql set search_path = '' as $$
  select pr_rollerfeed_event_private.dec16_rsvp(p_attending,p_show_avatar)
$$;
revoke all on function public.pr_feed_dec16_rsvp(boolean,boolean) from public, anon;
grant execute on function public.pr_feed_dec16_rsvp(boolean,boolean) to authenticated;

