-- RClips live in the existing social posts/video system, but only intentional
-- RClips publications appear in the swipe feed. Never read the private beta.
create table pr_social_internal.rclips (
 post_id uuid primary key references public.community_posts(id) on delete cascade,
 brand text not null default 'profile' check(brand in ('profile','punta_rollers')),
 overlay_text text not null default '' check(length(overlay_text)<=110),
 overlay_font text not null default 'impact' check(overlay_font in ('impact','editorial','sport','mono')),
 overlay_location text not null default 'center' check(overlay_location in ('top','center','bottom')),
 overlay_color text not null default 'white' check(overlay_color in ('white','mint','gold')),
 clip_url text check(clip_url is null or (length(clip_url)<=500 and position(chr(92) in clip_url)=0 and clip_url ~ '^https://([a-z0-9]+([a-z0-9-]*[a-z0-9])?[.])+[a-z]{2,}(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]]*)?$'))
);
create table pr_social_internal.rclip_views (
 post_id uuid references pr_social_internal.rclips(post_id) on delete cascade,
 viewer_id text not null references public.profiles(id) on delete cascade,
 saved_at timestamptz,
 seen_at timestamptz,
 primary key (post_id,viewer_id)
);
alter table pr_social_internal.rclips enable row level security;
alter table pr_social_internal.rclip_views enable row level security;
revoke all on pr_social_internal.rclips,pr_social_internal.rclip_views from public,anon,authenticated;

create function pr_social_internal.rclip_visible(p_clip uuid,p_viewer text)
returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from pr_social_internal.rclips c join public.community_posts p on p.id=c.post_id
   where p.id=p_clip and p.deleted_at is null and p.visibility='members'
   and not exists(select 1 from public.community_blocks b
    where (b.blocker_profile_id=p_viewer and b.blocked_profile_id=p.author_id)
       or (b.blocker_profile_id=p.author_id and b.blocked_profile_id=p_viewer)));
$$;
revoke all on function pr_social_internal.rclip_visible(uuid,text) from public,anon,authenticated;

create function public.pr_rclips_storage_access(p_path text)
returns boolean language sql stable security definer set search_path='' as $$
 select case when x.id is null then true else
  public.community_is_active_member(public.pr_current_profile_id()) and
  pr_social_internal.rclip_visible(x.id,public.pr_current_profile_id()) end
 from (select (select v.post_id from pr_social_internal.videos v
  join pr_social_internal.rclips c on c.post_id=v.post_id where v.object_path=p_path limit 1) id) x;
$$;
revoke all on function public.pr_rclips_storage_access(text) from public,anon,authenticated;
grant execute on function public.pr_rclips_storage_access(text) to authenticated;
create policy pr_rclips_members_read on storage.objects as restrictive for select to authenticated
 using (case when bucket_id='pr-social-videos' then public.pr_rclips_storage_access(name) else true end);

create function public.pr_rclips_list(p_target text default null,p_one uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare viewer text:=public.pr_current_profile_id();
begin
 if not public.community_is_active_member(viewer) then return '[]'::jsonb; end if;
 return coalesce((select jsonb_agg(t.item order by t.created_at desc) from (
  select p.created_at, jsonb_build_object('id',p.id,'media_path',v.object_path,'caption',p.body,'created_at',p.created_at,
   'author_brand',c.brand,'author_name',concat_ws(' ',a.nombre,a.apellido),'author_role',a.role,'verified',a.verificado or c.brand='punta_rollers',
   'overlay_text',c.overlay_text,'overlay_font',c.overlay_font,'overlay_location',c.overlay_location,'overlay_color',c.overlay_color,
   'clip_url',c.clip_url,'saved_at',mv.saved_at,'seen_at',mv.seen_at,
   'reaction',(select r.reaction from public.community_post_reactions r where r.post_id=p.id and r.profile_id=viewer),
   'counts',coalesce((select jsonb_object_agg(r.reaction,r.n) from
     (select reaction,count(*) n from public.community_post_reactions where post_id=p.id group by reaction) r),'{}'::jsonb),
   'like_count',(select count(*) from public.community_post_reactions r where r.post_id=p.id and r.reaction='heart')
  ) item
  from pr_social_internal.rclips c join public.community_posts p on p.id=c.post_id
    join pr_social_internal.videos v on v.post_id=p.id join public.profiles a on a.id=p.author_id
    left join pr_social_internal.rclip_views mv on mv.post_id=p.id and mv.viewer_id=viewer
  where (p_target is null or p.author_id=p_target) and (p_one is null or p.id=p_one)
   and pr_social_internal.rclip_visible(p.id,viewer)
  order by p.created_at desc,p.id limit 60
 ) t),'[]'::jsonb);
end
$$;

create function public.pr_rclips_publish(p_request uuid,p_caption text,p_object text,p_brand text,p_overlay text,p_font text,p_location text,p_color text,p_url text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare pid text:=public.pr_current_profile_id(); result_id uuid;
begin
 if not public.community_is_active_member(pid) or p_request is null or nullif(btrim(p_caption),'') is null or length(p_caption)>180
    or p_object not in (pid||'/'||p_request||'.mp4',pid||'/'||p_request||'.webm')
    or coalesce(p_brand,'') not in ('profile','punta_rollers') or (p_brand='punta_rollers' and not pr_social_internal.is_owner()) then
   raise exception 'No tenés permiso para publicar este clip' using errcode='42501';
 end if;
 -- Guard against promoting any preexisting regular/friends-only post.
 if exists(select 1 from public.community_posts p where p.id=p_request)
 and not exists(select 1 from pr_social_internal.rclips c join public.community_posts p on p.id=c.post_id where p.id=p_request and p.author_id=pid and p.visibility='members' and p.deleted_at is null) then
   raise exception 'Usá una carga nueva para publicar un RClip';
 end if;
 result_id:=public.pr_social_publish_video(p_request,btrim(p_caption),p_object,'members');
 insert into pr_social_internal.rclips(post_id,brand,overlay_text,overlay_font,overlay_location,overlay_color,clip_url)
 values(result_id,p_brand,coalesce(p_overlay,''),p_font,p_location,p_color,p_url)
 on conflict(post_id) do nothing;
 return public.pr_rclips_list(null,result_id)->0;
end
$$;

create function public.pr_rclips_interact(p_clip uuid,p_action text,p_value text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare viewer text:=public.pr_current_profile_id();
begin
 if not public.community_is_active_member(viewer) or not pr_social_internal.rclip_visible(p_clip,viewer) then
   raise exception 'Clip no disponible' using errcode='42501';
 end if;
 if p_action='react' then
   perform public.pr_social_react(p_clip,p_value);
 elsif p_action='comment' and length(btrim(p_value)) between 1 and 800 then
   perform public.community_add_comment(p_clip,p_value);
 elsif p_action in ('seen','save','unsave') then
   insert into pr_social_internal.rclip_views(post_id,viewer_id,saved_at,seen_at)
    values(p_clip,viewer,case when p_action='save' then now() end,case when p_action='seen' then now() end)
    on conflict(post_id,viewer_id) do update
     set saved_at=case when p_action='seen' then pr_social_internal.rclip_views.saved_at else excluded.saved_at end,
         seen_at=coalesce(pr_social_internal.rclip_views.seen_at,excluded.seen_at);
 else
   raise exception 'Acción no disponible';
 end if;
 return public.pr_rclips_list(null,p_clip)->0;
end
$$;

create function public.pr_rclips_comments(p_clip uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare viewer text:=public.pr_current_profile_id();
begin
 if not public.community_is_active_member(viewer) or not pr_social_internal.rclip_visible(p_clip,viewer) then return '[]'::jsonb; end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from
  (select c.id,c.body,c.created_at,p.nombre from public.community_post_comments c join public.profiles p on p.id=c.profile_id
    where c.post_id=p_clip and not exists(select 1 from public.community_blocks b
     where (b.blocker_profile_id=viewer and b.blocked_profile_id=c.profile_id)
        or (b.blocker_profile_id=c.profile_id and b.blocked_profile_id=viewer))
    order by c.created_at desc limit 50)x),'[]'::jsonb);
end
$$;

-- Keep clips out of the standard card list; only the swipe viewer shows them.
create function public.pr_rclips_rollerfeed()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(x.item order by x.pos),'[]'::jsonb)
 from jsonb_array_elements(public.community_social_feed()) with ordinality as x(item,pos)
 where not exists(select 1 from pr_social_internal.rclips c where c.post_id=(x.item->>'id')::uuid)
$$;

revoke all on function public.pr_rclips_list(text,uuid),public.pr_rclips_publish(uuid,text,text,text,text,text,text,text,text),
 public.pr_rclips_interact(uuid,text,text),public.pr_rclips_comments(uuid),public.pr_rclips_rollerfeed() from public,anon,authenticated;
grant execute on function public.pr_rclips_list(text,uuid),public.pr_rclips_publish(uuid,text,text,text,text,text,text,text,text),
 public.pr_rclips_interact(uuid,text,text),public.pr_rclips_comments(uuid),public.pr_rclips_rollerfeed() to authenticated;
