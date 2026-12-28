-- Public-by-link is opt-in for each RClip. Existing member-only clips stay private.
-- No storage policy or existing RClip visibility rule is changed.
create table pr_social_internal.rclip_public_links (
  post_id uuid primary key references pr_social_internal.rclips(post_id) on delete cascade,
  token uuid unique not null default gen_random_uuid(),
  enabled boolean not null default true,
  enabled_at timestamptz not null default now(),
  revoked_at timestamptz
);
create table pr_social_internal.rclip_public_guests (
  post_id uuid not null references pr_social_internal.rclip_public_links(post_id) on delete cascade,
  guest_hash text not null check(guest_hash ~ '^[0-9a-f]{64}$'),
  network_hash text not null check(network_hash ~ '^[0-9a-f]{64}$'),
  first_at timestamptz not null default now(),
  viewed_at timestamptz,
  signed_at timestamptz,
  reaction text check(reaction in ('heart','fire','skate','clap')),
  reacted_at timestamptz,
  primary key(post_id,guest_hash)
);
create index rclip_public_guests_network_day on pr_social_internal.rclip_public_guests(post_id,network_hash,first_at);
create index rclip_public_guests_clip_day on pr_social_internal.rclip_public_guests(post_id,first_at);
alter table pr_social_internal.rclip_public_links enable row level security;
alter table pr_social_internal.rclip_public_guests enable row level security;
revoke all on pr_social_internal.rclip_public_links,pr_social_internal.rclip_public_guests from public,anon,authenticated;

-- Personal clips require a verified adult date, or adult staff. Never grant
-- public publishing via the PR Kids/family/linked-child identity.
create function pr_social_internal.rclip_public_adult(p_id text)
returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=p_id
  and p.estado='Activo' and p.acceso_habilitado is true and p.auth_user_id is not null
  and p.role in ('admin','profesor','alumno')
  and (p.role in ('admin','profesor') or case when pg_catalog.btrim(p.fecha_nacimiento) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and pg_catalog.pg_input_is_valid(pg_catalog.btrim(p.fecha_nacimiento),'date')
    then pg_catalog.btrim(p.fecha_nacimiento)::date <= ((now() at time zone 'America/Montevideo')::date-interval '18 years')::date else false end)
  and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id))
$$;
revoke all on function pr_social_internal.rclip_public_adult(text) from public,anon,authenticated;

-- Only the authenticated author may enable/revoke. Other active members may
-- share an already-authorized public URL but cannot publish a private clip.
create function public.pr_rclips_share_manage(p_clip uuid,p_action text default 'status')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me text:=public.pr_current_profile_id();
 c record; l record; can_manage boolean:=false; can_enable boolean:=false;
begin
 if auth.uid() is null or not coalesce(public.community_is_active_member(me),false) then raise exception 'Acceso requerido' using errcode='42501'; end if;
 select p.author_id,r.brand into c from public.community_posts p join pr_social_internal.rclips r on r.post_id=p.id
 join pr_social_internal.videos v on v.post_id=p.id
 where p.id=p_clip and p.deleted_at is null and p.visibility='members'
  and pr_social_internal.rclip_visible(p.id,me);
 if not found then raise exception 'Clip no disponible' using errcode='42501'; end if;
 can_manage:=case when c.brand='punta_rollers' then c.author_id=me and pr_social_internal.is_owner() else c.author_id=me end;
 can_enable:=can_manage and pr_social_internal.rclip_public_adult(c.author_id);
 if p_action='enable' then
  if not can_enable then raise exception 'No podés habilitar este enlace público' using errcode='42501'; end if;
  insert into pr_social_internal.rclip_public_links(post_id) values(p_clip)
  on conflict(post_id) do update set enabled=true,
    token=case when pr_social_internal.rclip_public_links.enabled then pr_social_internal.rclip_public_links.token else gen_random_uuid() end,
    enabled_at=case when pr_social_internal.rclip_public_links.enabled then pr_social_internal.rclip_public_links.enabled_at else now() end,
    revoked_at=null;
 elsif p_action='revoke' then
  if not can_manage then raise exception 'Solo el autor puede desactivar este enlace' using errcode='42501'; end if;
  update pr_social_internal.rclip_public_links set enabled=false,revoked_at=now() where post_id=p_clip;
 elsif p_action<>'status' or p_action is null then raise exception 'Acción no disponible'; end if;
 select * into l from pr_social_internal.rclip_public_links where post_id=p_clip;
 return jsonb_build_object(
  'can_manage',can_manage,'can_enable',can_enable,
  'token',case when l.enabled and pr_social_internal.rclip_public_adult(c.author_id) then l.token else null end,
  'guest_views',(select count(*) from pr_social_internal.rclip_public_guests where post_id=p_clip and viewed_at is not null),
  'guest_reactions',(select count(*) from pr_social_internal.rclip_public_guests where post_id=p_clip and reaction is not null)
 );
end $$;
revoke all on function public.pr_rclips_share_manage(uuid,text) from public,anon,authenticated;
grant execute on function public.pr_rclips_share_manage(uuid,text) to authenticated;

-- Only the public Edge Function, acting as service_role, can resolve the
-- token to a media path and register a pseudonymous guest reaction/view.
-- It never returns a profile ID, avatar URL, comment, raw visitor ID or IP.
-- Guests are a separate ledger: member counts and featured_at are untouched.
create function public.pr_rclips_guest_access(p_token uuid,p_guest text,p_network text,p_action text default 'load',p_reaction text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c record; guest record; has_guest boolean:=false; clip_key uuid; limited boolean:=false;
begin
 if p_guest is null or p_guest !~ '^[0-9a-f]{64}$' or p_network is null or p_network !~ '^[0-9a-f]{64}$'
  or p_action is null or p_action not in ('load','view','react')
  or (p_action='react' and p_reaction is not null and p_reaction not in ('heart','fire','skate','clap'))
 then return null; end if;
 select l.post_id into clip_key from pr_social_internal.rclip_public_links l
 join public.community_posts p on p.id=l.post_id
 where l.token=p_token and l.enabled and p.deleted_at is null and p.visibility='members'
  and pr_social_internal.rclip_public_adult(p.author_id);
 if not found then return null; end if;
 -- Serialize admission/writes per link and check status again under the same row lock.
  perform 1 from pr_social_internal.rclip_public_links l where l.post_id=clip_key and l.token=p_token and l.enabled for update;
  if not found then return null; end if;
 select p.id,p.body,r.brand,r.overlay_text,r.overlay_font,r.overlay_location,r.overlay_color,v.object_path,
  case when r.brand='punta_rollers' then 'Punta Rollers' when a.id='admin-claudio' then 'Claudinio' else coalesce(nullif(trim(concat_ws(' ',a.nombre,a.apellido)),''),'Punta Rollers') end as author_name
 into c from public.community_posts p join pr_social_internal.rclips r on r.post_id=p.id
 join pr_social_internal.videos v on v.post_id=p.id join public.profiles a on a.id=p.author_id
 where p.id=clip_key and p.deleted_at is null and p.visibility='members'
  and v.object_path in (p.author_id||'/'||p.id||'.mp4',p.author_id||'/'||p.id||'.webm')
  and pr_social_internal.rclip_public_adult(p.author_id);
 if not found then return null; end if;
 select * into guest from pr_social_internal.rclip_public_guests where post_id=clip_key and guest_hash=p_guest;
 has_guest:=found;
 if not has_guest then
   -- Cap fresh guest identities per network/day and clip/day. Rate limiting
   -- protects counters, not proof of identity; no guest can earn featured.
   if (select count(*) from pr_social_internal.rclip_public_guests where post_id=clip_key and network_hash=p_network and first_at>now()-interval '24 hours')>=25
      or (select count(*) from pr_social_internal.rclip_public_guests where post_id=clip_key and first_at>now()-interval '24 hours')>=5000 then
    limited:=true;
   else
    insert into pr_social_internal.rclip_public_guests(post_id,guest_hash,network_hash) values(clip_key,p_guest,p_network);
    has_guest:=true;
   end if;
  end if;
  if has_guest and not limited then
   if p_action='load' then
    update pr_social_internal.rclip_public_guests set signed_at=now() where post_id=clip_key and guest_hash=p_guest and (signed_at is null or signed_at<=now()-interval '2 seconds');
    if not found then limited:=true; end if;
   elsif p_action='view' then
    update pr_social_internal.rclip_public_guests set viewed_at=now() where post_id=clip_key and guest_hash=p_guest and viewed_at is null;
   elsif p_action='react' then
    update pr_social_internal.rclip_public_guests set reaction=p_reaction,reacted_at=now()
    where post_id=clip_key and guest_hash=p_guest and (reacted_at is null or reacted_at<=now()-interval '2 seconds');
    if not found then limited:=true; end if;
   end if;
  end if;
 return jsonb_build_object('caption',c.body,'author_name',c.author_name,'brand',c.brand,
  'overlay_text',c.overlay_text,'overlay_font',c.overlay_font,'overlay_location',c.overlay_location,'overlay_color',c.overlay_color,
  'media_path',case when p_action='load' and not limited then c.object_path else null end,
  'views',(select count(*) from pr_social_internal.rclip_public_guests where post_id=clip_key and viewed_at is not null),
  'counts',coalesce((select jsonb_object_agg(reaction,n) from (select reaction,count(*) n from pr_social_internal.rclip_public_guests where post_id=clip_key and reaction is not null group by reaction) x),'{}'::jsonb),
  'reaction',(select reaction from pr_social_internal.rclip_public_guests where post_id=clip_key and guest_hash=p_guest),
  'limited',limited);
end $$;
revoke all on function public.pr_rclips_guest_access(uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.pr_rclips_guest_access(uuid,text,text,text,text) to service_role;
