-- Owner-only read of confirmed future classes; no new table permissions or writes.
begin;
create function public.pr_weekly_my_upcoming() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare pid text; out_rows jsonb;
begin
 if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
 select p.id into pid from public.profiles p where p.auth_user_id=auth.uid() and p.id='admin-claudio' and p.role='admin';
 if pid is null then raise exception 'NOT_AUTHORIZED'; end if;
 if not exists(select 1 from public.pr_check_turn_memberships m join public.pr_check_schedule s on s.id=m.schedule_id and s.enabled where m.profile_id=pid and m.child_id is null and m.subject_key='p:'||pid) then return null; end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.starts_at),'[]'::jsonb) into out_rows from (
   select distinct c.title,c.starts_at,c.venue from public.pr_check_classes c join public.pr_check_turn_memberships m on m.schedule_id=c.schedule_id join public.pr_check_schedule s on s.id=m.schedule_id and s.enabled
   where m.profile_id=pid and m.child_id is null and m.subject_key='p:'||pid and c.is_test is false and c.status='scheduled' and c.classification_pending is false and c.starts_at>=now() and c.starts_at<now()+interval '14 days' order by c.starts_at limit 10
 ) x;
 return out_rows;
end $$;
revoke all on function public.pr_weekly_my_upcoming() from public,anon,authenticated;
grant execute on function public.pr_weekly_my_upcoming() to authenticated;
commit;
