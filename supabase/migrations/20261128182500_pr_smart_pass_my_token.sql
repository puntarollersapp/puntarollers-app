create or replace function public.pr_smart_pass_my_token() returns text
language sql stable security definer set search_path='' as $$
 select c.token
 from public.pr_smart_pass_credentials c
 join public.pr_check_ids i on i.id=c.identity_id
 join public.profiles p on p.id=i.profile_id
 where public.pr_smart_pass_admin() and p.auth_user_id=auth.uid()
 and i.enabled and i.child_id is null and c.active and c.revoked_at is null
 order by c.issued_at desc limit 1;
$$;
revoke all on function public.pr_smart_pass_my_token() from public,anon,authenticated;
grant execute on function public.pr_smart_pass_my_token() to authenticated;
