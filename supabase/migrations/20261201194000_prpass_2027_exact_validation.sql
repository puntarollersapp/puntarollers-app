-- Exact lookup, serialized per merchant. No disclosure without documented permission.
-- No real validation is enabled by this migration.
create function public.prpass_validate(p_token text,p_document text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 c public.prpass_commerce_access%rowtype;
 cid uuid; sid uuid; p public.profiles%rowtype;
 permission public.prpass_disclosure_permissions%rowtype;
 membership public.prcard_membership_links%rowtype;
 d text; masked text; n_hour bigint; n_day bigint; matches bigint;
 now_at timestamptz; today date; dob date; result_status text; offers jsonb;
begin
 if not coalesce((select validation_enabled from public.prpass_config where singleton),false) then return jsonb_build_object('status','unavailable'); end if;
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('status','denied'); end if;
 select commerce_id into cid from public.prpass_commerce_sessions where token_hash=extensions.digest(p_token,'sha256');
 if not found then return jsonb_build_object('status','denied'); end if;
 select * into c from public.prpass_commerce_access where id=cid for update;
 if not found or c.state<>'enabled' then return jsonb_build_object('status','denied'); end if;
 now_at:=clock_timestamp(); today:=(now_at at time zone 'America/Montevideo')::date;
 select id into sid from public.prpass_commerce_sessions where commerce_id=cid and token_hash=extensions.digest(p_token,'sha256') and revoked_at is null and expires_at>now_at for update;
 if not found then return jsonb_build_object('status','denied'); end if;
 select count(*) filter(where created_at>now_at-interval '1 hour'),count(*) into n_hour,n_day from public.prpass_lookup_log where commerce_id=cid and event='lookup' and created_at>now_at-interval '24 hours';
 if n_hour>=30 or n_day>=100 then
   if not exists(select 1 from public.prpass_lookup_log where commerce_id=cid and event='rate_limited' and created_at>now_at-interval '1 minute') then
     insert into public.prpass_lookup_log(commerce_id,event,outcome) values(cid,'rate_limited','limited');
   end if;
   return jsonb_build_object('status','limited');
 end if;
 if p_document is null or p_document !~ '^[0-9. -]{7,20}$' then
   insert into public.prpass_lookup_log(commerce_id,event,outcome) values(cid,'lookup','not_found');
   return jsonb_build_object('status','not_found');
 end if;
 d:=regexp_replace(p_document,'[. -]','','g');
 if d !~ '^[0-9]{7,8}$' then
   insert into public.prpass_lookup_log(commerce_id,event,outcome) values(cid,'lookup','not_found');
   return jsonb_build_object('status','not_found');
 end if;
 -- Log no full document, no name, no profile identifier.
 masked:='****'||right(d,2);
 select coalesce(jsonb_agg(jsonb_build_object('title',b.title,'description',b.description,'until',m.valid_until)),'[]'::jsonb) into offers
 from public.prcard_benefits b join public.prpass_commerce_benefits m on m.benefit_id=b.id
 where m.commerce_id=cid and b.active and (m.valid_from is null or m.valid_from<=today) and (m.valid_until is null or m.valid_until>=today)
 and (b.valid_until_label is null or m.valid_until is not null);
 if jsonb_array_length(offers)=0 then
   insert into public.prpass_lookup_log(commerce_id,event,outcome) values(cid,'lookup','unavailable');
   return jsonb_build_object('status','unavailable');
 end if;
 select count(*) into matches from (select 1 from public.profiles where documento is not null and regexp_replace(documento,'[. -]','','g')=d limit 2) found_profiles;
 result_status:='not_found';
 if matches=1 then
   select * into p from public.profiles where documento is not null and regexp_replace(documento,'[. -]','','g')=d;
   select * into permission from public.prpass_disclosure_permissions where profile_id=p.id and consent_scope='commercial_card_validation' and revoked_at is null and verified_at<=now_at and expires_at>now_at;
   if found and p.auth_user_id is not null and p.fecha_nacimiento ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and pg_input_is_valid(p.fecha_nacimiento,'date') then
     dob:=p.fecha_nacimiento::date;
     if dob<=today and dob>=today-interval '120 years' and ((dob<=today-interval '18 years' and permission.grant_kind='adult_self') or (dob>today-interval '18 years' and permission.grant_kind='verified_guardian')) then
       select * into membership from public.prcard_membership_links where profile_id=p.id and review_status='verified';
       if found then
         result_status:=case when p.prcard_activa is true and lower(coalesce(membership.card_status,''))='active' and (membership.expires_date is null or membership.expires_date>=today) then 'enabled' else 'disabled' end;
       end if;
     end if;
   end if;
 end if;
 insert into public.prpass_lookup_log(commerce_id,event,outcome,masked_document) values(cid,'lookup',result_status,masked);
 if result_status='enabled' then
   return jsonb_build_object('status','enabled','name',concat_ws(' ',p.nombre,p.apellido),'document',masked,'benefits',offers);
 elsif result_status='disabled' then
   return jsonb_build_object('status','disabled','document',masked);
 else
   return jsonb_build_object('status','not_found');
 end if;
end;
$$;
revoke all on function public.prpass_validate(text,text) from public,anon,authenticated;
grant execute on function public.prpass_validate(text,text) to service_role;
