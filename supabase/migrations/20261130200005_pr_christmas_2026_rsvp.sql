create schema if not exists pr_christmas_internal;
revoke all on schema pr_christmas_internal from public;
grant usage on schema pr_christmas_internal to authenticated;
create or replace function pr_christmas_internal.rsvp(p_attending boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare pid text; total integer; mine boolean; people jsonb; can_reply boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  pid := public.pr_current_profile_id();
  if pid is null or not exists(select 1 from public.profiles where id=pid and estado is distinct from 'Inactivo') then raise exception 'Profile unavailable'; end if;
  can_reply := now() >= timestamptz '2026-12-01 00:00:00-03' and now() < timestamptz '2026-12-23 20:00:00-03';
  if p_attending is not null then
    if not can_reply then raise exception 'RSVP not open'; end if;
    if p_attending then
      insert into public.pr_event_rsvps(event_slug,profile_id,status,updated_at)
      values('rolleada-navidad-2026',pid,'attending',now())
      on conflict(event_slug,profile_id) do update set status='attending',updated_at=now();
    else
      delete from public.pr_event_rsvps where event_slug='rolleada-navidad-2026' and profile_id=pid;
    end if;
  end if;
  select count(*)::integer,coalesce(bool_or(r.profile_id=pid),false) into total,mine
    from public.pr_event_rsvps r join public.profiles p on p.id=r.profile_id
    where r.event_slug='rolleada-navidad-2026' and r.status='attending' and p.estado is distinct from 'Inactivo';
  select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'nombre',q.nombre,'apellido',q.apellido,'foto',q.foto) order by q.created_at,q.id),'[]'::jsonb) into people
    from (select p.id,p.nombre,p.apellido,p.foto,r.created_at from public.pr_event_rsvps r join public.profiles p on p.id=r.profile_id
    where r.event_slug='rolleada-navidad-2026' and r.status='attending' and p.estado is distinct from 'Inactivo'
    and coalesce(p.profile_privacy->>'show_event_avatar','false')='true'
    order by r.created_at,p.id) q;
  return jsonb_build_object('count',total,'attending',mine,'people',people,'open',can_reply);
end $$;
revoke all on function pr_christmas_internal.rsvp(boolean) from public,anon;
grant execute on function pr_christmas_internal.rsvp(boolean) to authenticated;
create or replace function public.pr_christmas_2026_rsvp(p_attending boolean default null)
returns jsonb language sql security invoker set search_path='' as $$
  select pr_christmas_internal.rsvp(p_attending);
$$;
revoke all on function public.pr_christmas_2026_rsvp(boolean) from public,anon;
grant execute on function public.pr_christmas_2026_rsvp(boolean) to authenticated;
