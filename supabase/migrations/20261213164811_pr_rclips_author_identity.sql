-- Extend existing member-scoped read response with the shared avatar only.
create or replace function public.pr_rclips_list(p_target text default null,p_one uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare viewer text:=public.pr_current_profile_id();
begin
 if not public.community_is_active_member(viewer) then return '[]'::jsonb; end if;
 return coalesce((select jsonb_agg(t.item order by t.created_at desc) from (
  select p.created_at, jsonb_build_object('id',p.id,'media_path',v.object_path,'caption',p.body,'created_at',p.created_at,
   'author_brand',c.brand,'author_name',case when a.id='admin-claudio' then 'Claudinio' else concat_ws(' ',a.nombre,a.apellido) end,'author_photo',nullif(display.foto,''),'author_role',a.role,'verified',a.verificado or c.brand='punta_rollers',
   'overlay_text',c.overlay_text,'overlay_font',c.overlay_font,'overlay_location',c.overlay_location,'overlay_color',c.overlay_color,
   'clip_url',c.clip_url,'saved_at',mv.saved_at,'seen_at',mv.seen_at,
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
  order by p.created_at desc,p.id limit 60
 ) t),'[]'::jsonb);
end
$$;
