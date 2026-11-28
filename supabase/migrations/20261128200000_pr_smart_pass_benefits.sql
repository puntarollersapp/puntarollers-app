-- Read-only benefits for the identity bound to the verified pilot credential.
create or replace function public.pr_smart_pass_benefits(p_token text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v jsonb; i public.pr_check_ids%rowtype; p public.profiles%rowtype; eligible boolean:=false; own boolean:=false; benefits jsonb:='[]'::jsonb;
begin
 if not public.pr_smart_pass_admin() then return jsonb_build_object('status','private'); end if;
 v:=public.pr_smart_pass_read(p_token);
 if v->>'status' is distinct from 'active' then return jsonb_build_object('status',v->>'status'); end if;
 select ids.* into i from public.pr_smart_pass_credentials c join public.pr_check_ids ids on ids.id=c.identity_id where c.token=p_token and c.active and c.revoked_at is null and ids.enabled;
 if not found then return jsonb_build_object('status','inactive'); end if;
 if i.child_id is null then
   select * into p from public.profiles where id=i.profile_id;
   own:=coalesce(p.auth_user_id=auth.uid(),false);
   eligible:=coalesce(p.prcard_activa,false) and p.auth_user_id is not null and
     (select count(*) from public.profiles x where x.auth_user_id=p.auth_user_id)=1 and
     (select count(*) from public.prcard_membership_links l where l.profile_id=p.id)=1 and
     exists(select 1 from public.prcard_membership_links l where l.profile_id=p.id and l.review_status='verified' and lower(l.card_status)='active' and (l.expires_date is null or l.expires_date>=(now() at time zone 'UTC')::date));
 end if;
 if eligible then
   select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'commerce',b.commerce,'title',b.title,'description',b.description,'category',b.category,'until',b.valid_until_label,'logo',b.logo_url,'redeem',case when own then b.redeem end) order by b.sort_order,b.id),'[]'::jsonb) into benefits from public.prcard_benefits b where b.active is true;
 end if;
 return jsonb_build_object('status','active','eligible',eligible,'own',own,'benefits',benefits);
end $$;
revoke all on function public.pr_smart_pass_benefits(text) from public,anon,authenticated;
grant execute on function public.pr_smart_pass_benefits(text) to authenticated;
