-- Attendance evidence from actual successful QR/NFC registrations by Claudio, starting Jan 2.
-- No student rows, no artificial scan, no payment or roster mutation.
create or replace function pr_check_internal.my_teacher_classes()
returns table(class_id uuid, scanned_at timestamptz)
language sql stable security invoker set search_path='' as $$
 select a.class_id,min(a.scanned_at)
 from public.pr_check_attendance a
 join public.pr_check_classes c on c.id=a.class_id
 join public.pr_check_ids i on i.id=a.identity_id
 where auth.uid() is not null
 and a.scanned_by=auth.uid()
 and exists(select 1 from public.profiles p where p.auth_user_id=auth.uid() and p.id='admin-claudio' and p.role='admin' and p.estado='Activo')
 and (i.child_id is not null or exists(select 1 from public.profiles student where student.id=i.profile_id and student.role='alumno'))
 and a.method in ('qr','smart_pass')
 and a.scanned_at >= timestamptz '2027-01-02 00:00:00-03'
 and (a.scanned_at at time zone 'America/Montevideo')::date=(c.starts_at at time zone 'America/Montevideo')::date
 and a.scanned_at<=now() and c.starts_at<=now()
 and c.is_test is false and not coalesce(c.classification_pending,false)
 and coalesce(c.status,'') not in ('cancelled','canceled','cancelado','cancelada','anulado','anulada')
 group by a.class_id
$$;
revoke all on function pr_check_internal.my_teacher_classes() from public,anon,authenticated;
create or replace function public.pr_check_my_teacher_attendance()
returns table(id uuid,class_id uuid,scanned_at timestamptz,class_title text,starts_at timestamptz)
language sql stable security definer set search_path='' as $$
 select t.class_id,t.class_id,t.scanned_at,c.title,c.starts_at
 from pr_check_internal.my_teacher_classes() t join public.pr_check_classes c on c.id=t.class_id
 -- Already in regular personal scan history: avoid duplicating the same class in the director's graphs.
 where not exists(select 1 from public.pr_check_attendance a join public.pr_check_ids i on i.id=a.identity_id join public.profiles p on p.id=i.profile_id where p.auth_user_id=auth.uid() and a.class_id=t.class_id and i.child_id is null)
 order by t.scanned_at desc
$$;
revoke all on function public.pr_check_my_teacher_attendance() from public,anon,authenticated;
grant execute on function public.pr_check_my_teacher_attendance() to authenticated;
CREATE OR REPLACE FUNCTION public.pr_check_my_attendance()
 RETURNS TABLE(class_title text, starts_at timestamp with time zone, scanned_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
 if auth.uid() is null then raise exception 'Autenticación requerida'; end if;
 return query select q.title,q.starts_at,q.scanned_at from (select c.id,c.title,c.starts_at,a.scanned_at
 from public.pr_check_attendance a join public.pr_check_classes c on c.id=a.class_id
 join public.pr_check_ids i on i.id=a.identity_id join public.profiles p on p.id=i.profile_id
 where p.auth_user_id=auth.uid() and c.is_test is false and c.status<>'cancelled'
 union all select t.class_id,t.class_title,t.starts_at,t.scanned_at from public.pr_check_my_teacher_attendance() t) q order by q.scanned_at desc limit 100;
end $function$
;
CREATE OR REPLACE FUNCTION public.pr_check_student_month(p_month date DEFAULT CURRENT_DATE)
 RETURNS TABLE(month_key text, attendance_count bigint, unique_days bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare begin_at timestamptz;end_at timestamptz;
begin
 if auth.uid() is null then raise exception 'Autenticación requerida'; end if;
 begin_at:=(date_trunc('month',p_month::timestamp) at time zone 'America/Montevideo');
 end_at:=((date_trunc('month',p_month::timestamp)+interval '1 month') at time zone 'America/Montevideo');
 return query select to_char(p_month,'YYYY-MM')::text,count(*),count(distinct (q.scanned_at at time zone 'America/Montevideo')::date) from (select c.id,a.scanned_at
 from public.pr_check_attendance a join public.pr_check_classes c on c.id=a.class_id
 join public.pr_check_ids i on i.id=a.identity_id join public.profiles p on p.id=i.profile_id
 where p.auth_user_id=auth.uid() and c.status<>'cancelled' and c.is_test is false
 and c.starts_at>=begin_at and c.starts_at<end_at union all select t.class_id,t.scanned_at from public.pr_check_my_teacher_attendance() t where t.starts_at>=begin_at and t.starts_at<end_at) q;
end $function$
;
CREATE OR REPLACE FUNCTION public.pr_sync_my_collectible_frames()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_profile text; v_attendance integer:=0; v_km numeric:=0; v_awarded text[]:=array[]::text[]; v_code text;
begin
v_profile:=public.pr_current_profile_id();
if auth.uid() is null or v_profile is null then raise exception 'Not authenticated'; end if;
select count(distinct verified.class_id) into v_attendance from (select a.class_id from public.pr_check_attendance a join public.pr_check_ids i on i.id=a.identity_id join public.pr_check_classes c on c.id=a.class_id where i.profile_id=v_profile and i.child_id is null and c.is_test is false and coalesce(c.status,'') not in ('cancelled','canceled','cancelado','cancelada','anulado','anulada') and c.starts_at<=now() and a.scanned_at<=now() union all select t.class_id from pr_check_internal.my_teacher_classes() t) verified;
-- Only validated skating activities with an unambiguous Strava ID count toward automatic rewards.
select coalesce(sum(t.distancia_metros),0)/1000 into v_km from (select distinct on (a.strava_activity_id) a.strava_activity_id,a.distancia_metros from public.pr_activities a where a.alumno_id=v_profile and a.fuente='strava' and a.strava_activity_id is not null and a.eliminada is false and a.fecha_inicio<=now() and a.distancia_metros>0 and lower(coalesce(a.tipo,'')) in ('rollerskating','inline skating','inline_skating','skating','patinaje','rollerblading') and lower(coalesce(a.estado_validacion,'')) in ('validada','validado','aprobada','aprobado','verified','approved') order by a.strava_activity_id,a.fecha_inicio desc) t;
for v_code in select f.code from public.pr_collectible_frames f where f.enabled and ((f.code='constancia' and v_attendance>=coalesce(f.threshold,10)) or (f.code='100km' and v_km>=coalesce(f.threshold,100)) or (f.code='navidad' and extract(month from now() at time zone 'America/Montevideo')=12)) loop
insert into public.pr_profile_frames(profile_id,frame_code,grant_source,evidence) values(v_profile,v_code,'automatic',jsonb_build_object('verified_at',now(),'attendance',v_attendance,'validated_strava_km',v_km,'rule','patch_auto_v1')) on conflict(profile_id,frame_code) do nothing;
if found then v_awarded:=array_append(v_awarded,v_code);end if;
end loop;
return jsonb_build_object('awarded',v_awarded,'attendance',v_attendance,'validated_strava_km',v_km);
end $function$
;
