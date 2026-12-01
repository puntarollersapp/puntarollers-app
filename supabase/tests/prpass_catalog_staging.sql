-- Run ONLY in isolated staging. All synthetic rows and changes roll back.
begin;
do $test$
declare cid uuid; bid bigint; found_count integer;
begin
 if (select catalog_enabled or validation_enabled from public.prpass_config where singleton) then raise exception 'Expected closed environment'; end if;
 if exists(select 1 from public.prpass_commerce_access) then raise exception 'Expected empty synthetic environment'; end if;
 insert into public.prpass_commerce_access(code,name,state,pin_hash) values('qa-catalog-fixture','QA comercio ficticio','enabled',extensions.crypt(encode(extensions.gen_random_bytes(16),'hex'),extensions.gen_salt('bf',10))) returning id into cid;
 insert into public.prcard_benefits(commerce,title,description,active) values('QA comercio ficticio','QA beneficio ficticio','Prueba sin datos de alumnos',true) returning id into bid;
 insert into public.prpass_commerce_benefits(benefit_id,commerce_id,public_visible,public_reviewed_at,valid_until) values(bid,cid,true,clock_timestamp(),current_date+1);
 if jsonb_array_length(public.prpass_catalog())<>0 then raise exception 'Closed gate returned offers'; end if;
 update public.prpass_config set catalog_enabled=true where singleton;
 select count(*) into found_count from jsonb_array_elements(public.prpass_catalog()) j where (j->>'id')::bigint=bid;
 if found_count<>1 then raise exception 'Approved active benefit missing'; end if;
 update public.prpass_commerce_access set state='paused' where id=cid;
 if jsonb_array_length(public.prpass_catalog())<>0 then raise exception 'Paused merchant visible'; end if;
 update public.prpass_commerce_access set state='enabled' where id=cid;
 update public.prpass_commerce_benefits set valid_until=current_date-1 where benefit_id=bid;
 if jsonb_array_length(public.prpass_catalog())<>0 then raise exception 'Expired benefit visible'; end if;
 update public.prpass_commerce_benefits set valid_until=current_date+1 where benefit_id=bid;
 update public.prcard_benefits set active=false where id=bid;
 if jsonb_array_length(public.prpass_catalog())<>0 then raise exception 'Inactive benefit visible'; end if;
 update public.prcard_benefits set active=true,title='QA beneficio editado' where id=bid;
 if jsonb_array_length(public.prpass_catalog())<>0 then raise exception 'Unreviewed edit visible'; end if;
 if exists(select 1 from public.prpass_commerce_benefits where benefit_id=bid and (public_visible or public_reviewed_at is not null)) then raise exception 'Review not invalidated'; end if;
 raise notice 'PRPASS_CATALOG_TESTS_OK';
end;
$test$;
rollback;
