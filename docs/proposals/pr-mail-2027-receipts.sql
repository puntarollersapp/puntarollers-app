-- REVIEW ONLY: run only after the prior proposal is installed and verified in an isolated DB.
begin;
alter table public.pr_mail_2027_config add column receipt_delivery_enabled boolean not null default false;
-- Optional exact owner/QA scope; NULL permits all only when explicit delivery switch enabled.
alter table public.pr_mail_2027_config add column receipt_scope_profile_id text;
-- Deferred capture sees the final authoritative row after Tesorería's paid row + explicit
-- modalidad_2027 update, and avoids an intermediate plan value during the same transaction.
drop trigger pr_mail_2027_receipt on public.pr_mensualidades;
create or replace function public.pr_mail_2027_capture_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
declare m public.pr_mensualidades%rowtype;
begin
 if tg_op='UPDATE' then
  if old.estado is not distinct from new.estado and old.modalidad_2027 is not distinct from new.modalidad_2027 then return new;end if;
 end if;
 if not exists(select 1 from public.pr_mail_2027_config where singleton and capture_payments and (receipt_scope_profile_id is null or receipt_scope_profile_id=new.alumno_id)) then return new; end if;
 select * into m from public.pr_mensualidades where id=new.id;
 if not found then return new;end if;
 if m.estado='pagado' and m.modalidad_2027 in ('standard','libre','vip')
  and m.periodo>=date '2027-01-01' and extract(day from m.periodo)=1 and m.fecha_pago is not null and m.monto>0 and m.monto<=1000000
  and (m.modalidad_2027='standard' or (m.modalidad_2027='libre' and m.monto=2000) or (m.modalidad_2027='vip' and m.monto=2200))
 then
 insert into public.pr_mail_2027_outbox(kind,profile_id,period,source) values('receipt',m.alumno_id,m.periodo,jsonb_build_object('payment_id',m.id,'estado',m.estado,'modalidad_2027',m.modalidad_2027,'periodo',m.periodo,'monto',m.monto,'fecha_pago',m.fecha_pago))
 on conflict(kind,profile_id,period) do nothing;
 end if;return new;
end $$;
revoke all on function public.pr_mail_2027_capture_receipt() from public,anon,authenticated;
create constraint trigger pr_mail_2027_receipt after insert or update on public.pr_mensualidades deferrable initially deferred for each row execute function public.pr_mail_2027_capture_receipt();
create function public.pr_mail_2027_claim_receipts(p_limit int default 5)
returns setof public.pr_mail_2027_outbox language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.pr_mail_2027_config where singleton and receipt_delivery_enabled) then return; end if;
 update public.pr_mail_2027_outbox set state='review',reason='retry_window_closed',lease_token=null,lease_until=null where kind='receipt' and state in ('retry','leased') and (first_attempt_at<now()-interval '20 hours' or attempts>=5) and (lease_until is null or lease_until<=now());
 return query with selected as (
 select o.id from public.pr_mail_2027_outbox o join public.pr_mail_2027_config c on c.singleton and c.receipt_delivery_enabled and (c.receipt_scope_profile_id is null or c.receipt_scope_profile_id=o.profile_id)
 where o.kind='receipt' and (o.state in ('pending','retry') or (o.state='leased' and o.lease_until<=now()))
 and o.next_attempt_at<=now() and o.attempts<5 and (o.first_attempt_at is null or o.first_attempt_at>now()-interval '20 hours')
 order by o.created_at limit greatest(1,least(coalesce(p_limit,5),5)) for update of o skip locked
 ) update public.pr_mail_2027_outbox o set state='leased',lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',attempts=o.attempts+1,first_attempt_at=coalesce(o.first_attempt_at,now()) from selected where selected.id=o.id returning o.*;
end $$;
revoke all on function public.pr_mail_2027_claim_receipts(int) from public,anon,authenticated;
grant execute on function public.pr_mail_2027_claim_receipts(int) to service_role;
-- Narrow definer requires lease, configured scope, exact current payment and a verified contact.
-- Returns no credentials or contact from profile-only/child/duplicate identities.
create function public.pr_mail_2027_receipt_source(p_id uuid,p_token uuid)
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
