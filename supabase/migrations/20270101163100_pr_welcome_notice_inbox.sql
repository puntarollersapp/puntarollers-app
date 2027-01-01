-- Welcome notices: records manual delivery confirmation; never sends messages or stores links.
create schema if not exists pr_welcome_private;
revoke all on schema pr_welcome_private from public, anon, authenticated;
create table pr_welcome_private.manual_students (
 profile_id text primary key, activated_at timestamptz not null default now(), recorded_by uuid not null
);
create table pr_welcome_private.delivery (
 kind text not null check (kind in ('student','coupon')),
 entity text not null,
 sent boolean not null,
 sent_at timestamptz,
 updated_at timestamptz not null default now(),
 updated_by uuid not null,
 primary key(kind,entity),
 check ((sent is true and sent_at is not null) or (sent is false and sent_at is null))
);
alter table pr_welcome_private.manual_students enable row level security;
alter table pr_welcome_private.delivery enable row level security;
revoke all on all tables in schema pr_welcome_private from public, anon, authenticated;

create function pr_welcome_private.student_eligible(p_id text) returns boolean language sql stable set search_path='' as $$
 select exists(
  select 1 from public.profiles p where p.id=p_id and p.role='alumno'
   and p.acceso_habilitado is true and p.estado='Activo' and p.auth_user_id is not null
   and p.es_solo_personalizadas is not true and p.es_tesoreria is not true and p.es_profesor is not true
   and left(p.id,9)<>'personal_'
   and not exists(select 1 from public.pr_kids_children k where k.treasury_profile_id=p.id)
 )
$$;
revoke all on function pr_welcome_private.student_eligible(text) from public,anon,authenticated;

create function pr_welcome_private.eligible_notices()
returns table(kind text, entity text, name text, guardian text, phone text, activated_at timestamptz)
language sql stable set search_path='' as $$
 with access_events as (
   select r.profile_id, r.updated_at as at from public.student_access_requests r
   where r.status in ('active','profile_created') and r.profile_id is not null
   union all
   select profile_id,activated_at from pr_welcome_private.manual_students
 ), latest_access as (
   select profile_id,max(at) at from access_events group by profile_id
 )
 select 'student'::text,p.id,trim(concat_ws(' ',p.nombre,nullif(p.apellido,'-'))),null::text,p.telefono,a.at
 from latest_access a join public.profiles p on p.id=a.profile_id
 where pr_welcome_private.student_eligible(p.id)
 union all
 select 'coupon'::text,c.id::text,c.full_name,c.guardian,c.phone,p.activated_at
 from pr_coupon27_private.cards c join lateral (
   select x.id,x.activated_at,x.expires_on,x.total from pr_coupon27_private.packs x
   where x.card_id=c.id order by x.activated_at desc,x.id desc limit 1
 ) p on true
 where c.approved_at is not null and c.archived_at is null and not c.disabled
   and p.expires_on>=pr_coupon27_private.today()
   and (select count(*) from pr_coupon27_private.stamps s where s.pack_id=p.id and s.voided_at is null)<p.total
   and (c.age>=18 or nullif(trim(c.guardian),'') is not null)
$$;
revoke all on function pr_welcome_private.eligible_notices() from public,anon,authenticated;

create function public.pr_welcome_notice_inbox() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(public.pr_finance_role(),'')<>'director' then
  raise exception 'Solo dirección' using errcode='42501';
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
  'kind',n.kind,'entity',n.entity,'name',n.name,'guardian',n.guardian,'phone',n.phone,
  'activated_at',n.activated_at,'sent',coalesce(d.sent and d.sent_at>=n.activated_at,false),
  'sent_at',case when d.sent and d.sent_at>=n.activated_at then d.sent_at else null end
 ) order by coalesce(d.sent and d.sent_at>=n.activated_at,false),n.activated_at desc,n.entity)
 from pr_welcome_private.eligible_notices() n
 left join pr_welcome_private.delivery d on d.kind=n.kind and d.entity=n.entity),'[]'::jsonb);
end $$;

create function public.pr_welcome_notice_mark(p_kind text,p_entity text,p_sent boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(public.pr_finance_role(),'')<>'director' then
  raise exception 'Solo dirección' using errcode='42501';
 end if;
 if p_sent is null or p_kind not in ('student','coupon') or p_entity is null or
  not exists(select 1 from pr_welcome_private.eligible_notices() n where n.kind=p_kind and n.entity=p_entity) then
  raise exception 'Aviso no disponible';
 end if;
 insert into pr_welcome_private.delivery(kind,entity,sent,sent_at,updated_at,updated_by)
 values(p_kind,p_entity,p_sent,case when p_sent then now() else null end,now(),auth.uid())
 on conflict(kind,entity) do update set sent=excluded.sent,
 sent_at=excluded.sent_at,
 updated_at=now(),updated_by=auth.uid();
 return jsonb_build_object('ok',true,'sent',p_sent);
end $$;

-- Called only after the existing director-confirmed manual access activation.
-- Manual enrolment does not send a message or mutate the profile/payment.
create function public.pr_welcome_notice_enqueue_student(p_profile_id text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(public.pr_finance_role(),'')<>'director' then
  raise exception 'Solo dirección' using errcode='42501';
 end if;
 if not pr_welcome_private.student_eligible(p_profile_id) then raise exception 'Perfil no elegible';end if;
 insert into pr_welcome_private.manual_students(profile_id,recorded_by)
 values(p_profile_id,auth.uid()) on conflict(profile_id) do update set activated_at=now(), recorded_by=auth.uid();
 return true;
end $$;
revoke all on function public.pr_welcome_notice_inbox(),public.pr_welcome_notice_mark(text,text,boolean),public.pr_welcome_notice_enqueue_student(text) from public,anon,authenticated;
grant execute on function public.pr_welcome_notice_inbox(),public.pr_welcome_notice_mark(text,text,boolean),public.pr_welcome_notice_enqueue_student(text) to authenticated;
