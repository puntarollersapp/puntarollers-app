
create schema pr_smart_pass_test_2027;
create table pr_smart_pass_test_2027.profiles(id text primary key,auth_user_id uuid,role text,nombre text,apellido text,foto text,grupos text[],miembro_desde text,verificado boolean,estado text,exento_mensualidad boolean,es_solo_personalizadas boolean,mensualidad_hasta date,acceso_habilitado boolean);
create table pr_smart_pass_test_2027.pr_kids_children(id uuid primary key,nombre_confirmado text,treasury_profile_id text);
create table pr_smart_pass_test_2027.pr_check_ids(id uuid primary key default gen_random_uuid(),profile_id text references pr_smart_pass_test_2027.profiles(id) on delete cascade,child_id uuid,qr_token uuid not null unique default gen_random_uuid(),enabled boolean not null default true,unique(profile_id),unique(child_id),check((profile_id is null)<>(child_id is null)));
create table pr_smart_pass_test_2027.pr_check_classes(id uuid primary key default gen_random_uuid(),title text not null,starts_at timestamptz not null,ends_at timestamptz,status text not null default 'scheduled',is_test boolean not null default true,venue text,audience text);
create table pr_smart_pass_test_2027.pr_check_attendance(id uuid primary key default gen_random_uuid(),class_id uuid not null references pr_smart_pass_test_2027.pr_check_classes(id),identity_id uuid not null references pr_smart_pass_test_2027.pr_check_ids(id) on delete cascade,scanned_at timestamptz not null default now(),scanned_by uuid,method text not null constraint pr_check_attendance_method_check check(method in ('qr','manual')),unique(class_id,identity_id));
create table pr_smart_pass_test_2027.pr_mensualidades(alumno_id text,periodo date,estado text,gracia_hasta date);

-- Apply the adapted PR Check and Smart Pass functions before this fixture test.

do $test$
declare adm uuid:=gen_random_uuid(); stu uuid:=gen_random_uuid(); i uuid; j uuid; a uuid; b uuid; q uuid; q2 uuid; tok text; tok2 text; c uuid; v jsonb; rejected boolean;
begin
 insert into pr_smart_pass_test_2027.profiles(id,auth_user_id,role,nombre,estado,exento_mensualidad) values('admin-claudio',adm,'admin','Test Admin','Activo',true),('synthetic-1',stu,'alumno','Test Student','Activo',true),('synthetic-2',gen_random_uuid(),'alumno','Test Other','Activo',true);
 insert into pr_smart_pass_test_2027.pr_check_ids(profile_id) values('synthetic-1') returning id,qr_token into i,q;
 insert into pr_smart_pass_test_2027.pr_check_ids(profile_id) values('synthetic-2') returning id,qr_token into j,q2;
 insert into pr_smart_pass_test_2027.pr_check_classes(title,starts_at,ends_at,venue,audience) values('Test A',now()-interval '1 minute',now()+interval '1 hour','pista','mixto') returning id into a;
 insert into pr_smart_pass_test_2027.pr_check_classes(title,starts_at,ends_at,venue,audience) values('Test B',now()-interval '1 minute',now()+interval '1 hour','pista','mixto') returning id into b;
 if has_function_privilege('anon','pr_smart_pass_test_2027.pr_smart_pass_read(text)','execute') or has_table_privilege('authenticated','pr_smart_pass_test_2027.pr_smart_pass_artwork','select') then raise exception 'permissions'; end if;
 perform set_config('request.jwt.claim.sub',stu::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',stu,'role','authenticated')::text,true);
 if pr_smart_pass_test_2027.pr_smart_pass_read(repeat('a',64))->>'status'<>'private' then raise exception 'student visibility'; end if;
 rejected:=false; begin perform pr_smart_pass_test_2027.pr_smart_pass_register(repeat('a',64)); exception when others then rejected:=true; end; if not rejected then raise exception 'student write'; end if;
 perform set_config('request.jwt.claim.sub',adm::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',adm,'role','authenticated')::text,true);
 v:=pr_smart_pass_test_2027.pr_smart_pass_manage(); if (v->'settings'->>'effective_attendance')::boolean or (v->'settings'->>'student_enabled')::boolean or (v->'settings'->>'artwork_enabled')::boolean then raise exception 'flags'; end if;
 perform pr_smart_pass_test_2027.pr_smart_pass_manage('issue',p_identity=>i); perform pr_smart_pass_test_2027.pr_smart_pass_manage('issue',p_identity=>j);
 select token,id into tok,c from pr_smart_pass_test_2027.pr_smart_pass_credentials where identity_id=i; select token into tok2 from pr_smart_pass_test_2027.pr_smart_pass_credentials where identity_id=j;
 if pr_smart_pass_test_2027.pr_smart_pass_read(tok)->>'name'<>'Test Student' then raise exception 'read'; end if;
 if (select count(*) from pr_smart_pass_test_2027.pr_check_attendance)<>0 then raise exception 'read mutated attendance'; end if;
 rejected:=false; begin perform pr_smart_pass_test_2027.pr_smart_pass_register(tok); exception when others then rejected:=true; end; if not rejected then raise exception 'disabled scan'; end if;
 perform pr_smart_pass_test_2027.pr_smart_pass_manage('open',p_class=>a,p_minutes=>10);
 v:=pr_smart_pass_test_2027.pr_smart_pass_register(tok); if (v->>'already_registered')::boolean then raise exception 'first duplicate'; end if;
 v:=pr_smart_pass_test_2027.pr_smart_pass_register(tok); if not (v->>'already_registered')::boolean then raise exception 'duplicate'; end if;
 v:=pr_smart_pass_test_2027.pr_check_register(a,q,'qr'); if not (v->>'already_registered')::boolean then raise exception 'NFC then QR'; end if;
 perform pr_smart_pass_test_2027.pr_check_register(a,q2,'qr'); v:=pr_smart_pass_test_2027.pr_smart_pass_register(tok2); if not (v->>'already_registered')::boolean then raise exception 'QR then NFC'; end if;
 if (select method from pr_smart_pass_test_2027.pr_check_attendance where identity_id=i and class_id=a)<>'smart_pass' or (select method from pr_smart_pass_test_2027.pr_check_attendance where identity_id=j and class_id=a)<>'qr' then raise exception 'method'; end if;
 perform pr_smart_pass_test_2027.pr_smart_pass_manage('open',p_class=>b,p_minutes=>10); v:=pr_smart_pass_test_2027.pr_smart_pass_register(tok); if (v->>'already_registered')::boolean then raise exception 'second session'; end if;
 perform pr_smart_pass_test_2027.pr_smart_pass_manage('revoke',p_credential=>c); if pr_smart_pass_test_2027.pr_smart_pass_read(tok)->>'status'<>'inactive' then raise exception 'revocation'; end if;
 if (select count(*) from pr_smart_pass_test_2027.pr_check_attendance where identity_id=i)<>2 then raise exception 'history'; end if;
 update pr_smart_pass_test_2027.pr_smart_pass_settings set expires_at=now()-interval '1 second'; rejected:=false; begin perform pr_smart_pass_test_2027.pr_smart_pass_register(tok2); exception when others then rejected:=true; end; if not rejected then raise exception 'expired'; end if;
 perform pr_smart_pass_test_2027.pr_smart_pass_manage('close');
end $test$;
drop schema pr_smart_pass_test_2027 cascade;
