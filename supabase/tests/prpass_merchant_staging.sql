-- Staging only. Synthetic test rows never commit.
begin;
do $test$
declare a uuid; b uuid; ba bigint; bb bigint; pin text; wrong text; token text; token2 text; r jsonb; i integer; t timestamptz;
begin
 if (select catalog_enabled or validation_enabled or login_enabled from public.prpass_config where singleton) or exists(select 1 from public.prpass_commerce_access) then raise exception 'Expected closed empty staging'; end if;
 pin:=lpad((floor(random()*1000000000000))::bigint::text,12,'0'); wrong:=case when pin='000000000000' then '111111111111' else '000000000000' end;
 insert into public.prpass_commerce_access(code,name,state,pin_hash) values('qa-test-merchant-a','QA merchant A','enabled',extensions.crypt(pin,extensions.gen_salt('bf',10))) returning id into a;
 insert into public.prpass_commerce_access(code,name,state,pin_hash) values('qa-test-merchant-b','QA merchant B','enabled',extensions.crypt(pin,extensions.gen_salt('bf',10))) returning id into b;
 insert into public.prcard_benefits(commerce,title,active) values('QA merchant A','QA offer A',true) returning id into ba;
 insert into public.prcard_benefits(commerce,title,active) values('QA merchant B','QA offer B',true) returning id into bb;
 insert into public.prpass_commerce_benefits(benefit_id,commerce_id) values(ba,a),(bb,b);
 if public.prpass_login_limited('qa-test-merchant-a',pin)->>'status' is distinct from 'unavailable' then raise exception 'Closed gate failed'; end if;
 update public.prpass_config set validation_enabled=true, login_enabled=true where singleton;
 for i in 1..5 loop
  if public.prpass_login_limited('qa-test-merchant-a',wrong)->>'status' is distinct from 'denied' then raise exception 'Invalid PIN accepted'; end if;
 end loop;
 if not exists(select 1 from public.prpass_commerce_access where id=a and failed_attempts=5 and locked_until>clock_timestamp()+interval '14 minutes') then raise exception 'Lockout not applied'; end if;
 if public.prpass_login_limited('qa-test-merchant-a',pin)->>'status' is distinct from 'denied' then raise exception 'Locked account accepted'; end if;
 update public.prpass_commerce_access set locked_until=clock_timestamp()-interval '1 second' where id=a;
 r:=public.prpass_login_limited('qa-test-merchant-a',pin);
 if r->>'status' is distinct from 'ok' then raise exception 'Valid login failed'; end if;
 token:=r->>'token';
 update public.prpass_config set validation_enabled=false where singleton;
 if public.prpass_session(token)->>'status' is distinct from 'ok' then raise exception 'Login depends on disclosure'; end if;
 if public.prpass_validate(token,'invalid')->>'status' is distinct from 'unavailable' then raise exception 'Closed disclosure accepted'; end if;
 update public.prpass_config set validation_enabled=true where singleton;
  if length(token)<>64 then raise exception 'Unexpected token'; end if;
 r:=public.prpass_session(token);
 if r->>'status' is distinct from 'ok' or r->>'commerce' is distinct from 'QA merchant A' or r->'benefits'->0->>'title' is distinct from 'QA offer A' or jsonb_array_length(r->'benefits')<>1 then raise exception 'Merchant isolation failed'; end if;
 if not exists(select 1 from public.prpass_commerce_sessions where commerce_id=a and token_hash=extensions.digest(token,'sha256') and expires_at-created_at=interval '8 hours') then raise exception 'Session persistence failed'; end if;
 for i in 1..30 loop
  if public.prpass_validate(token,'invalid')->>'status' is distinct from 'not_found' then raise exception 'Malformed lookup failed'; end if;
 end loop;
 if public.prpass_validate(token,'invalid')->>'status' is distinct from 'limited' then raise exception 'Hourly limit failed'; end if;
 update public.prpass_lookup_log set created_at=clock_timestamp()-interval '2 hours' where commerce_id=a and event='lookup';
 insert into public.prpass_lookup_log(commerce_id,event,outcome,created_at) select a,'lookup','not_found',clock_timestamp()-interval '2 hours' from generate_series(1,70);
 if public.prpass_validate(token,'invalid')->>'status' is distinct from 'limited' then raise exception 'Daily limit failed'; end if;
 update public.prpass_commerce_access set state='paused' where id=a;
 if public.prpass_session(token)->>'status' is distinct from 'denied' or public.prpass_validate(token,'invalid')->>'status' is distinct from 'denied' then raise exception 'Pause failed'; end if;
 update public.prpass_commerce_access set state='retired' where id=a;
 if public.prpass_session(token)->>'status' is distinct from 'denied' then raise exception 'Retirement failed'; end if;
 r:=public.prpass_login_limited('qa-test-merchant-b',pin);
 if r->>'status' is distinct from 'ok' then raise exception 'Second merchant login failed'; end if;
 token2:=r->>'token';perform public.prpass_logout(token2);
 if public.prpass_session(token2)->>'status' is distinct from 'denied' then raise exception 'Logout revocation failed'; end if;
 r:=public.prpass_login_limited('qa-test-merchant-b',pin);
 if r->>'status' is distinct from 'ok' then raise exception 'Second login failed'; end if;
 token2:=r->>'token';t:=clock_timestamp();
 update public.prpass_commerce_sessions set created_at=t-interval '9 hours',expires_at=t-interval '1 hour' where token_hash=extensions.digest(token2,'sha256');
 if public.prpass_session(token2)->>'status' is distinct from 'denied' then raise exception 'Expiry failed'; end if;
 update public.prpass_login_budget set attempts=60,window_start=clock_timestamp() where singleton;
 if public.prpass_login_limited('qa-test-merchant-b',pin)->>'status' is distinct from 'limited' then raise exception 'Global budget failed'; end if;
end;
$test$;
rollback;
select 'PRPASS_MERCHANT_TESTS_OK' as result;
