-- REVIEW ONLY. Depends on both mail proposals; do not activate by default.
begin;
alter table public.pr_mail_2027_config add column contact_verification_enabled boolean not null default false;
create table public.pr_mail_2027_contacts (
 profile_id text primary key,auth_user_id uuid not null,email text not null unique,verified_at timestamptz not null default now()
);
create table public.pr_mail_2027_contact_challenges (
 id uuid primary key, profile_id text not null,auth_user_id uuid not null,email text not null,
 code_hash text not null check(length(code_hash)=64), created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '15 minutes',attempts int not null default 0,used_at timestamptz
);
create index pr_mail_contact_profile_time on public.pr_mail_2027_contact_challenges(profile_id,created_at);
create index pr_mail_contact_email_time on public.pr_mail_2027_contact_challenges(email,created_at);
alter table public.pr_mail_2027_contacts enable row level security;
alter table public.pr_mail_2027_contact_challenges enable row level security;
revoke all on public.pr_mail_2027_contacts,public.pr_mail_2027_contact_challenges from public,anon,authenticated;
-- Definer functions execute under trusted worker only. Own profile resolved from verified JWT by edge.
create function public.pr_mail_2027_contact_profile(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare p public.profiles%rowtype; e text;
begin
 if (select count(*) from public.profiles where auth_user_id=p_user)<>1 then return jsonb_build_object('status','unavailable');end if;
 select * into p from public.profiles where auth_user_id=p_user and role='alumno';
 if not found or exists(select 1 from public.pr_kids_children where treasury_profile_id=p.id) then return jsonb_build_object('status','unavailable');end if;
 e:=lower(trim(p.email));
 if e is null or length(e)>254 or e !~ '^[^[:space:]@<>]+@[^[:space:]@<>]+\.[^[:space:]@<>]+$' or e ~* '(@usuarios\.puntarollers\.app$|\.(invalid|test|example|local)$)' then return jsonb_build_object('status','invalid_email');end if;
 if (select count(*) from public.profiles where lower(trim(email))=e)<>1 then return jsonb_build_object('status','unavailable');end if;
 if exists(select 1 from public.pr_mail_2027_contacts where profile_id=p.id and auth_user_id=p_user and email=e) or exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null and lower(trim(email))=e) then
 return jsonb_build_object('status','verified','email',e,'profile_id',p.id);end if;
 return jsonb_build_object('status','unverified','email',e,'profile_id',p.id);
end $$;
create function public.pr_mail_2027_contact_start(p_user uuid,p_challenge uuid,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare x jsonb;e text;pid text;n int;
begin
 if not exists(select 1 from public.pr_mail_2027_config where singleton and contact_verification_enabled) then return jsonb_build_object('status','disabled');end if;
 perform 1 from public.profiles where auth_user_id=p_user for update;
 x:=public.pr_mail_2027_contact_profile(p_user);if x->>'status'<>'unverified' then return x-'email'-'profile_id';end if;
 e:=x->>'email';pid:=x->>'profile_id';
 perform pg_advisory_xact_lock(hashtext('prmail-contact-user:'||p_user::text));
 perform pg_advisory_xact_lock(hashtext('prmail-contact-email:'||e));
 -- Re-read after locking and reject any profile change.
 if public.pr_mail_2027_contact_profile(p_user) is distinct from x then return jsonb_build_object('status','unavailable');end if;
 select count(*) into n from public.pr_mail_2027_contact_challenges where (profile_id=pid or email=e or auth_user_id=p_user) and created_at>now()-interval '1 hour';
 if n>=3 or exists(select 1 from public.pr_mail_2027_contact_challenges where (profile_id=pid or email=e or auth_user_id=p_user) and created_at>now()-interval '1 minute') then return jsonb_build_object('status','rate_limited');end if;
 update public.pr_mail_2027_contact_challenges set used_at=now() where profile_id=pid and used_at is null;
 insert into public.pr_mail_2027_contact_challenges(id,profile_id,auth_user_id,email,code_hash) values(p_challenge,pid,p_user,e,p_hash);
 return jsonb_build_object('status','started','email',e);
end $$;
create function public.pr_mail_2027_contact_confirm(p_user uuid,p_challenge uuid,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare x jsonb;c public.pr_mail_2027_contact_challenges%rowtype;
begin
 if not exists(select 1 from public.pr_mail_2027_config where singleton and contact_verification_enabled) then return jsonb_build_object('status','disabled');end if;
 perform 1 from public.profiles where auth_user_id=p_user for update;
 x:=public.pr_mail_2027_contact_profile(p_user);
 if x->>'status'='verified' then return jsonb_build_object('status','verified');end if;
 if x->>'status'<>'unverified' then return jsonb_build_object('status','unavailable');end if;
 select * into c from public.pr_mail_2027_contact_challenges where id=p_challenge and auth_user_id=p_user and profile_id=x->>'profile_id' and email=x->>'email' for update;
 if not found or c.used_at is not null or c.expires_at<=now() or c.attempts>=5 then return jsonb_build_object('status','invalid');end if;
 update public.pr_mail_2027_contact_challenges set attempts=attempts+1 where id=c.id;
 if c.code_hash is distinct from p_hash then return jsonb_build_object('status','invalid');end if;
 if public.pr_mail_2027_contact_profile(p_user) is distinct from x then return jsonb_build_object('status','unavailable');end if;
 update public.pr_mail_2027_contact_challenges set used_at=now() where id=c.id;
 insert into public.pr_mail_2027_contacts(profile_id,auth_user_id,email) values(c.profile_id,p_user,c.email) on conflict(profile_id) do update set auth_user_id=excluded.auth_user_id,email=excluded.email,verified_at=now();
 return jsonb_build_object('status','verified');
end $$;
create function public.pr_mail_2027_contact_revoke_changed() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if lower(trim(old.email)) is distinct from lower(trim(new.email)) or old.auth_user_id is distinct from new.auth_user_id or old.role is distinct from new.role then
 delete from public.pr_mail_2027_contacts where profile_id=old.id;
 update public.pr_mail_2027_contact_challenges set used_at=now() where profile_id=old.id and used_at is null;
 end if;return new;
end $$;
create trigger pr_mail_contact_changed after update of email,auth_user_id,role on public.profiles for each row execute function public.pr_mail_2027_contact_revoke_changed();
revoke all on function public.pr_mail_2027_contact_profile(uuid),public.pr_mail_2027_contact_start(uuid,uuid,text),public.pr_mail_2027_contact_confirm(uuid,uuid,text),public.pr_mail_2027_contact_revoke_changed() from public,anon,authenticated;
grant execute on function public.pr_mail_2027_contact_profile(uuid),public.pr_mail_2027_contact_start(uuid,uuid,text),public.pr_mail_2027_contact_confirm(uuid,uuid,text) to service_role;
create or replace function public.pr_mail_2027_receipt_source(p_id uuid,p_token uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare j public.pr_mail_2027_outbox%rowtype; m public.pr_mensualidades%rowtype; p public.profiles%rowtype; recipient text; club boolean; chips boolean;
begin
 select o.* into j from public.pr_mail_2027_outbox o join public.pr_mail_2027_config c on c.singleton and c.receipt_delivery_enabled and (c.receipt_scope_profile_id is null or c.receipt_scope_profile_id=o.profile_id)
 where o.id=p_id and o.kind='receipt' and o.state='leased' and o.lease_token=p_token and o.lease_until>now();
 if not found then return jsonb_build_object('status','blocked');end if;
 select * into m from public.pr_mensualidades where id=(j.source->>'payment_id')::uuid and alumno_id=j.profile_id and periodo=j.period and estado='pagado';
 if not found then return jsonb_build_object('status','blocked');end if;
 select * into p from public.profiles where id=j.profile_id and role='alumno' and auth_user_id is not null;
 if not found then return jsonb_build_object('status','blocked');end if;
 if exists(select 1 from public.pr_kids_children where treasury_profile_id=p.id) or (select count(*) from public.profiles where auth_user_id=p.auth_user_id)<>1 then return jsonb_build_object('status','blocked');end if;
 select u.email into recipient from auth.users u where u.id=p.auth_user_id and u.email_confirmed_at is not null and lower(trim(u.email))=lower(trim(p.email))
 and (select count(*) from public.profiles x where lower(trim(x.email))=lower(trim(u.email)))=1;
 if recipient is null then
 select c.email into recipient from public.pr_mail_2027_contacts c where c.profile_id=p.id and c.auth_user_id=p.auth_user_id and c.email=lower(trim(p.email)) and (select count(*) from public.profiles x where lower(trim(x.email))=c.email)=1;
 end if;
 if recipient is null or length(recipient)>254 or recipient ~* '\\.(invalid|test|example|local)$' then return jsonb_build_object('status','contact_unverified');end if;
 select coalesce(p.prcard_activa,false) and (select count(*) from public.prcard_membership_links where profile_id=p.id)=1
 and exists(select 1 from public.prcard_membership_links where profile_id=p.id and review_status='verified' and lower(card_status)='active' and (expires_date is null or expires_date>=(now() at time zone 'America/Montevideo')::date))
 and exists(select 1 from public.pr_smart_pass_credentials c join public.pr_check_ids i on i.id=c.identity_id where i.profile_id=p.id and i.child_id is null and i.enabled and c.active and c.revoked_at is null)
 into club;
 select exists(select 1 from public.pr_check_ids i join public.pr_setup_2027 s on s.identity_id=i.id where i.profile_id=p.id and i.child_id is null and i.enabled and s.delivered_at is not null and
 (select count(*) from public.pr_setup_2027_slots ss join public.pr_track_items t on t.id=ss.item_id and t.alumno_id=p.id and t.estado='active' join public.pr_track_tags g on g.id=ss.tag_id and g.item_id=t.id and g.estado='active' where ss.identity_id=i.id and ss.programmed_at is not null)=2) into chips;
 return jsonb_build_object('status','ok','verified',true,'profile_id',p.id,'email',recipient,'nombre',p.nombre,'club_active',club,'chips_delivered',chips,'payment',jsonb_build_object('payment_id',m.id,'estado',m.estado,'modalidad_2027',m.modalidad_2027,'periodo',m.periodo,'monto',m.monto,'fecha_pago',m.fecha_pago));
end $$;
revoke all on function public.pr_mail_2027_receipt_source(uuid,uuid) from public,anon,authenticated;
grant execute on function public.pr_mail_2027_receipt_source(uuid,uuid) to service_role;

commit;
