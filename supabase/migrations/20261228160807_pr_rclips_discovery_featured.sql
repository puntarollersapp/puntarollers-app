-- RClips 2027: viewer-specific discovery and one-time earned recognition.
-- Preserve the existing member, block and storage guards; no data backfill.
alter table pr_social_internal.rclips add column if not exists featured_at timestamptz;
create function pr_social_internal.rclip_page(p_target text,p_one uuid,p_saved boolean,p_exclude uuid[],p_seed text,p_limit integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare viewer text:=public.pr_current_profile_id();
begin
 if not public.community_is_active_member(viewer) then return '[]'::jsonb; end if;
 return coalesce((select jsonb_agg(t.item order by t.seen_rank,t.bank_rank,t.new_rank desc nulls last,t.shuffle_rank,t.created_at desc,t.clip_id) from (
  select p.created_at,p.id clip_id,
    case when p_seed is not null and mv.seen_at is not null then 1 else 0 end seen_rank,
    case when p_seed is not null and c.brand='punta_rollers' then 1 else 0 end bank_rank,
    case when p_seed is not null and c.brand='profile' and mv.seen_at is null then p.created_at end new_rank,
    case when p_seed is not null then md5(p_seed||p.id::text) else '' end shuffle_rank,
    jsonb_build_object('id',p.id,'media_path',v.object_path,'caption',p.body,'created_at',p.created_at,
   'author_brand',c.brand,'author_name',case when a.id='admin-claudio' then 'Claudinio' else concat_ws(' ',a.nombre,a.apellido) end,'author_photo',nullif(display.foto,''),'author_role',a.role,'verified',a.verificado or c.brand='punta_rollers',
   'overlay_text',c.overlay_text,'overlay_font',c.overlay_font,'overlay_location',c.overlay_location,'overlay_color',c.overlay_color,
   'clip_url',c.clip_url,'featured_at',c.featured_at,'saved_at',mv.saved_at,'seen_at',mv.seen_at,
   'reaction',(select r.reaction from public.community_post_reactions r where r.post_id=p.id and r.profile_id=viewer),
   'counts',coalesce((select jsonb_object_agg(r.reaction,r.n) from
     (select reaction,count(*) n from public.community_post_reactions where post_id=p.id group by reaction) r),'{}'::jsonb),
   'like_count',(select count(*) from public.community_post_reactions r where r.post_id=p.id and r.reaction='heart')
  ) item
  from pr_social_internal.rclips c join public.community_posts p on p.id=c.post_id
    join pr_social_internal.videos v on v.post_id=p.id join public.profiles a on a.id=p.author_id
    left join public.profiles_feed display on display.id=a.id
    left join pr_social_internal.rclip_views mv on mv.post_id=p.id and mv.viewer_id=viewer
  where (p_target is null or p.author_id=p_target) and (p_one is null or p.id=p_one)
   and pr_social_internal.rclip_visible(p.id,viewer)
   and (not p_saved or mv.saved_at is not null)
   and not (p.id = any(coalesce(p_exclude,'{}'::uuid[])))
  order by seen_rank,bank_rank,new_rank desc nulls last,shuffle_rank,p.created_at desc,p.id limit p_limit
 ) t),'[]'::jsonb);
end
$$;

revoke all on function pr_social_internal.rclip_page(text,uuid,boolean,uuid[],text,integer) from public,anon,authenticated;

create or replace function public.pr_rclips_list(p_target text default null,p_one uuid default null)
returns jsonb language sql stable security definer set search_path='' as $$
 select pr_social_internal.rclip_page(p_target,p_one,false,'{}'::uuid[],null,60)
$$;

create function public.pr_rclips_discovery(p_saved boolean default false,p_exclude uuid[] default '{}',p_seed text default '')
returns jsonb language sql stable security definer set search_path='' as $$
 select pr_social_internal.rclip_page(null,null,coalesce(p_saved,false),coalesce(p_exclude,'{}'::uuid[]),left(coalesce(p_seed,''),64),24)
 where cardinality(coalesce(p_exclude,'{}'::uuid[]))<=5000
$$;
revoke all on function public.pr_rclips_discovery(boolean,uuid[],text) from public,anon,authenticated;
grant execute on function public.pr_rclips_discovery(boolean,uuid[],text) to authenticated;

create or replace function public.pr_rclips_interact(p_clip uuid,p_action text,p_value text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare viewer text:=public.pr_current_profile_id(); clip_author text; awarded uuid;
begin
 if not public.community_is_active_member(viewer) or not pr_social_internal.rclip_visible(p_clip,viewer) then
   raise exception 'Clip no disponible' using errcode='42501';
 end if;
 if p_action='react' then
   -- Serialize RClip reactions; count distinct other profiles, not repeated taps/self-likes.
   perform 1 from pr_social_internal.rclips where post_id=p_clip for update;
   perform public.pr_social_react(p_clip,p_value);
   select p.author_id into clip_author from public.community_posts p where p.id=p_clip;
   if viewer<>clip_author and p_value='heart' and
      (select count(*) from public.community_post_reactions r where r.post_id=p_clip and r.reaction='heart' and r.profile_id<>clip_author)>=3 then
     update pr_social_internal.rclips set featured_at=now()
       where post_id=p_clip and brand='profile' and featured_at is null returning post_id into awarded;
     if awarded is not null then
       insert into public.community_notifications(recipient_id,actor_id,kind,entity_type,entity_id,text)
       values(clip_author,viewer,'rclip_featured','rclip',p_clip,'¡Felicitaciones! Tu video es destacado. Alcanzó 3 Me gusta en RClips.');
     end if;
   end if;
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

