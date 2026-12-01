-- Explicit disclosure enrollment, never automatically inferred from general consent.
-- No real permissions are seeded.
create function public.prpass_admin_disclosure(p_actor uuid,p_document text,p_action text,p_kind text default null,p_evidence text default null,p_expires date default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare p public.profiles%rowtype; grant_row public.prpass_disclosure_permissions%rowtype; d text; matches bigint; today date:=(now() at time zone 'America/Montevideo')::date; dob date; age_class text; expiry timestamptz;
begin
 if not public.prpass_is_admin(p_actor) then return jsonb_build_object('status','denied'); end if;
 if p_action not in ('inspect','grant','revoke') or p_document is null or p_document !~ '^[0-9. -]{7,20}$' then return jsonb_build_object('status','invalid'); end if;
 d:=regexp_replace(p_document,'[. -]','','g');
 if d !~ '^[0-9]{7,8}$' then return jsonb_build_object('status','invalid'); end if;
 select count(*) into matches from (select 1 from public.profiles where regexp_replace(documento,'[. -]','','g')=d limit 2) q;
 if matches<>1 then return jsonb_build_object('status','not_found'); end if;
 select * into p from public.profiles where regexp_replace(documento,'[. -]','','g')=d for update;
 if p.auth_user_id is null or not exists(select 1 from public.prcard_membership_links where profile_id=p.id and review_status='verified') then return jsonb_build_object('status','not_found'); end if;
 age_class:='unknown';
 if p.fecha_nacimiento ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and pg_input_is_valid(p.fecha_nacimiento,'date') then
  dob:=p.fecha_nacimiento::date;
  if dob<=today and dob>=today-interval '120 years' then age_class:=case when dob<=today-interval '18 years' then 'adult_self' else 'verified_guardian' end; end if;
 end if;
 if p_action='grant' then
  if age_class='unknown' or p_kind is distinct from age_class or p_evidence is null or p_evidence !~ '^[A-Za-z0-9_-]{8,80}$' or p_expires is null or p_expires<=today or p_expires>today+366 then return jsonb_build_object('status','invalid'); end if;
  expiry:=(p_expires+1)::timestamp at time zone 'America/Montevideo';
  insert into public.prpass_disclosure_permissions(profile_id,consent_scope,grant_kind,verified_at,verified_by,evidence_ref,expires_at,revoked_at)
  values(p.id,'commercial_card_validation',p_kind,clock_timestamp(),p_actor::text,p_evidence,expiry,null)
  on conflict(profile_id) do update set grant_kind=excluded.grant_kind,verified_at=excluded.verified_at,verified_by=excluded.verified_by,evidence_ref=excluded.evidence_ref,expires_at=excluded.expires_at,revoked_at=null;
 elsif p_action='revoke' then
  update public.prpass_disclosure_permissions set revoked_at=clock_timestamp() where profile_id=p.id and revoked_at is null;
 end if;
 select * into grant_row from public.prpass_disclosure_permissions where profile_id=p.id;
 return jsonb_build_object('status','ok','name',concat_ws(' ',p.nombre,p.apellido),'document','****'||right(d,2),'required_kind',age_class,'authorized',coalesce(grant_row.revoked_at is null and grant_row.expires_at>clock_timestamp() and grant_row.grant_kind=age_class,false),'expires_at',grant_row.expires_at);
end;
$$;
revoke all on function public.prpass_admin_disclosure(uuid,text,text,text,text,date) from public,anon,authenticated;
grant execute on function public.prpass_admin_disclosure(uuid,text,text,text,text,date) to service_role;
-- Identity changes invalidate a prior grant; ordinary profile activity is unaffected.
create function public.prpass_revoke_changed_identity() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if (old.auth_user_id,old.documento,old.nombre,old.apellido,old.fecha_nacimiento) is distinct from (new.auth_user_id,new.documento,new.nombre,new.apellido,new.fecha_nacimiento) then
   update public.prpass_disclosure_permissions set revoked_at=clock_timestamp() where profile_id=new.id and revoked_at is null;
 end if;
 return new;
end;
$$;
revoke all on function public.prpass_revoke_changed_identity() from public,anon,authenticated;
create trigger prpass_revoke_changed_identity after update of auth_user_id,documento,nombre,apellido,fecha_nacimiento on public.profiles for each row execute function public.prpass_revoke_changed_identity();
