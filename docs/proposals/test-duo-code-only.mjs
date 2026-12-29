import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite')
const db=new PGlite()
const rows=async(q)=>(await db.query(q)).rows
const scalar=async(q)=>Object.values((await rows(q))[0])[0]
try{
await db.exec("CREATE SCHEMA auth;\nCREATE SCHEMA pr_duo_internal;\nCREATE SCHEMA pr_team_internal;\nCREATE ROLE anon;\nCREATE ROLE authenticated;\nCREATE FUNCTION auth.uid() returns uuid language sql as $$ select '10000000-0000-4000-8000-000000000001'::uuid; $$;\nCREATE FUNCTION pr_frames_is_admin() returns boolean language sql as $$ select true; $$;\nCREATE FUNCTION pr_current_profile_id() returns text language sql as $$ select 'D1'; $$;\nCREATE TABLE pr_duo_internal.activity_claims (mission_id uuid, profile_id text, segment integer, activity_id uuid);\nCREATE TABLE pr_duo_internal.missions (id uuid DEFAULT gen_random_uuid() PRIMARY KEY, duty_id uuid, cycle_month date, creator_id text, invited_id text, status text, code text, created_at timestamp with time zone DEFAULT now(), accepted_at timestamp with time zone, completed_at timestamp with time zone, rule jsonb);\nCREATE TABLE pr_team_internal.groups (id uuid DEFAULT gen_random_uuid() PRIMARY KEY, duty_id uuid, cycle_month date, creator_id text, status text, created_at timestamp with time zone DEFAULT now(), evidence_path text, reviewer_id text, reviewer_note text, reviewed_at timestamp with time zone);\nCREATE TABLE pr_team_internal.members (group_id uuid, profile_id text, accepted_at timestamp with time zone);\nCREATE TABLE public.pr_training_v2_assignment_duties (id uuid DEFAULT gen_random_uuid() PRIMARY KEY, assignment_id uuid, duty_id uuid, slot smallint, duty_snapshot jsonb, created_at timestamp with time zone DEFAULT now());\nCREATE TABLE public.pr_training_v2_assignments (id uuid DEFAULT gen_random_uuid() PRIMARY KEY, cycle_id uuid, profile_id text, level_code text, selection_version integer, rules_snapshot jsonb, spin_discovered boolean, created_at timestamp with time zone DEFAULT now());\nCREATE TABLE public.pr_training_v2_cycles (id uuid DEFAULT gen_random_uuid() PRIMARY KEY, cycle_month date, catalog_version integer, is_visible boolean, assignments_enabled boolean, created_at timestamp with time zone DEFAULT now());\nCREATE TABLE public.pr_training_v2_duties (id uuid DEFAULT gen_random_uuid() PRIMARY KEY, duty_code text, title text, level_code text, instructions text, evidence_type text, repetitions integer, duration_seconds integer, demo_video_path text, metadata jsonb, catalog_version integer, active boolean, created_at timestamp with time zone DEFAULT now(), demo_ready boolean, requires_explicit_enable boolean);\nCREATE TABLE public.pr_training_v2_submissions (id uuid DEFAULT gen_random_uuid() PRIMARY KEY, assignment_duty_id uuid, profile_id text, evidence jsonb, status text, reviewer_id text, reviewer_note text, submitted_at timestamp with time zone DEFAULT now(), reviewed_at timestamp with time zone);\nCREATE TABLE public.profiles(id text primary key,nombre text,apellido text,role text,estado text);\nCREATE TABLE public.pr_kids_children(treasury_profile_id uuid);\nCREATE TABLE public.pr_training_v2_progression(profile_id text,level_code text);\nCREATE TABLE public.pr_training_v2_exclusions(profile_id text,duty_id uuid);\nCREATE TABLE public.pr_activities(id uuid primary key default gen_random_uuid(),alumno_id text,strava_athlete_id text,fuente text,deporte_strava text,strava_activity_id text,eliminada boolean,es_privada boolean,estado_validacion text,distancia_metros numeric,tiempo_total_segundos int,nombre text,fecha_inicio timestamptz);\nCREATE TABLE public.pr_strava_connections(alumno_id text,strava_athlete_id text,conectado boolean);\nCREATE TABLE public.community_notifications(recipient_id text,actor_id text,kind text,entity_type text,entity_id uuid,text text);\nALTER TABLE pr_duo_internal.activity_claims ADD UNIQUE(activity_id);\nCREATE OR REPLACE FUNCTION pr_duo_internal.open_month()\n RETURNS date\n LANGUAGE sql\n STABLE\n SET search_path TO ''\nAS $function$\n select date_trunc('month',now() at time zone 'America/Montevideo')::date\n$function$\n;\nCREATE OR REPLACE FUNCTION pr_duo_internal.assigned(p_id text, p_duty uuid, p_month date)\n RETURNS boolean\n LANGUAGE sql\n STABLE\n SET search_path TO ''\nAS $function$ select exists(select 1 from public.pr_training_v2_assignments a join public.pr_training_v2_cycles c on c.id=a.cycle_id join public.pr_training_v2_assignment_duties ad on ad.assignment_id=a.id where a.profile_id=p_id and c.cycle_month=p_month and ad.duty_id=p_duty and ad.slot between 1 and 6) $function$\n;\nCREATE FUNCTION pr_duo_internal.eligible(text,text) returns boolean language sql as $$select true;$$;\nCREATE FUNCTION pr_duo_internal.allowed_pair(text,text) returns boolean language sql as $$select true;$$;\nCREATE FUNCTION pr_duo_internal.selectable(text,uuid,date) returns boolean language sql as $$select true;$$;\nCREATE FUNCTION pr_duo_internal.planning_selectable(text,uuid,date) returns boolean language sql as $$select true;$$;\nCREATE FUNCTION pr_duo_internal.december_plan(text,date) returns text[] language sql as $$select null::text[];$$;\nCREATE FUNCTION pr_team_internal.selectable(text,uuid,date) returns boolean language sql as $$select true;$$;\n")
await db.exec(await readFile(new URL('./training-2027-carry-forward.sql',import.meta.url),'utf8'))
await db.exec(await readFile(new URL('./duo-code-only.sql',import.meta.url),'utf8'))
await db.exec(`
insert into profiles values ('P1','Fixture','Uno','alumno','Activo'),('P2','Fixture','Dos','alumno','Activo'),('D1','Fixture','Duo A','alumno','Activo'),('D2','Fixture','Duo B','alumno','Activo');
insert into pr_training_v2_progression values ('P1','B1'),('P2','B1'),('D1','B2'),('D2','B2');
insert into pr_training_v2_cycles(cycle_month,is_visible,assignments_enabled) values ('2026-11-01',true,true),('2026-12-01',true,true),('2027-01-01',false,false),('2027-02-01',false,false);
insert into pr_training_v2_duties(duty_code,title,level_code,instructions,evidence_type,metadata,catalog_version,active,demo_ready,requires_explicit_enable)
select 'X'||lpad(i::text,2,'0'),'synthetic duty','B1','fixture','video',jsonb_build_object('pedagogical_key','K'||i),2,true,true,false from generate_series(1,12)i;
insert into pr_training_v2_duties(duty_code,title,level_code,instructions,evidence_type,metadata,catalog_version,active,demo_ready,requires_explicit_enable)
values ('X15','variant completed','B1','fixture','video','{"pedagogical_key":"K1"}',3,true,true,false),('X16','variant unfinished','B1','fixture','video','{"pedagogical_key":"K3"}',3,true,true,false),('DUO_TEST','test duo','B2','fixture','strava','{"category":"duo","pedagogical_key":"duo_test"}',2,true,true,false),('X17','disabled','B1','fixture','video','{}',2,false,true,false),('X18','requires enable','B1','fixture','video','{}',2,true,true,true);
insert into pr_training_v2_assignments(cycle_id,profile_id,level_code)
select id,p,'B1' from pr_training_v2_cycles cross join (values ('P1'),('P2'))x(p) where cycle_month='2026-11-01';
insert into pr_training_v2_assignment_duties(assignment_id,duty_id,slot,duty_snapshot)
select a.id,d.id,row_number() over(partition by a.id order by d.duty_code)::smallint,jsonb_build_object('metadata',d.metadata,'code',d.duty_code)
from pr_training_v2_assignments a cross join pr_training_v2_duties d where d.duty_code in ('X01','X02','X03','X04','X05','X06');
insert into pr_training_v2_submissions(assignment_duty_id,profile_id,status)
select ad.id,a.profile_id,case when d.duty_code='X01' then 'approved' else 'under_review' end
from pr_training_v2_assignment_duties ad join pr_training_v2_assignments a on a.id=ad.assignment_id join pr_training_v2_duties d on d.id=ad.duty_id where d.duty_code in ('X01','X02');
`)
let h=await rows(`select d.duty_code,h.* from pr_training_v2_duties d cross join lateral pr_duo_internal.training_history_2027('P1',d.id,'2027-01-01') h where d.duty_code in ('X01','X02','X03','X15','X16','X07') order by d.duty_code`)
assert.deepEqual(h.map(({duty_code,approved,review_pending})=>[duty_code,approved,review_pending]),[['X01',true,false],['X02',false,true],['X03',false,false],['X07',false,false],['X15',true,false],['X16',false,false]])
assert.equal(await scalar(`select has_function_privilege('authenticated','pr_duo_internal.training_history_2027(text,uuid,date)','EXECUTE')`),false)
assert.equal(await scalar(`select has_function_privilege('anon','pr_duo_internal.training_history_allows_2027(text,uuid,date)','EXECUTE')`),false)
console.log('PASS histórico: aprobados, equivalencias, en revisión, pendientes y acceso a helpers')
let preview=await scalar(`select pr_tareas_admin_monthly_batch_preview('2027-01-01')`)
assert.equal(preview.students.find(s=>s.id==='P1').status,'ready')
let assigned=await scalar(`select pr_tareas_admin_assign_batch('2027-01-01',array['P1'])`)
assert.equal(assigned.saved.length,1)
let duties=await rows(`select d.duty_code,d.metadata->>'pedagogical_key' as family from pr_training_v2_assignment_duties x join pr_training_v2_assignments a on a.id=x.assignment_id join pr_training_v2_cycles c on c.id=a.cycle_id join pr_training_v2_duties d on d.id=x.duty_id where a.profile_id='P1' and c.cycle_month='2027-01-01' order by x.slot`)
assert.equal(duties.length,6);assert.equal(new Set(duties.map(d=>d.family)).size,6)
assert.ok(duties.filter(d=>['K3','K4','K5','K6'].includes(d.family)).length===3)
assert.ok(duties.every(d=>!['K1','K2'].includes(d.family)))
assert.equal((await scalar(`select pr_tareas_admin_assign_batch('2027-01-01',array['P1'])`)).skipped[0].reason,'ALREADY_ASSIGNED')
assert.equal(await scalar(`select count(*)::integer from pr_training_v2_submissions`),4)
assert.equal(await scalar(`select is_visible or assignments_enabled from pr_training_v2_cycles where cycle_month='2027-01-01'`),false)
await assert.rejects(scalar(`select pr_tareas_admin_assign_month('P2','2027-01-01',array['X01','X03','X04','X07','X08','X09'])`),/REPEATED_OR_UNREADY_DUTY/)
await assert.rejects(scalar(`select pr_tareas_admin_assign_month('P2','2027-01-01',array['X02','X03','X04','X07','X08','X09'])`),/REPEATED_OR_UNREADY_DUTY/)
assert.equal((await scalar(`select pr_tareas_admin_assign_month('P2','2027-01-01',array['X03','X04','X05','X07','X08','X09'])`)).count,6)
console.log('PASS enero: mezcla 3 pendientes y 3 nuevas, aprobadas/espera excluidas, seis familias, no reasigna ni publica, manual coherente')
await db.exec(`
insert into pr_training_v2_assignments(cycle_id,profile_id,level_code)
select id,p,'B2' from pr_training_v2_cycles cross join (values ('D1'),('D2'))x(p) where cycle_month='2026-11-01';
insert into pr_training_v2_assignment_duties(assignment_id,duty_id,slot)
select a.id,d.id,1 from pr_training_v2_assignments a cross join pr_training_v2_duties d where a.profile_id in ('D1','D2') and d.duty_code='DUO_TEST';
insert into pr_strava_connections values ('D1','ATH1',true),('D2','ATH2',true);
insert into pr_duo_internal.missions(duty_id,cycle_month,creator_id,invited_id,status,code,accepted_at,rule)
select id,'2026-11-01','D1','D2','accepted','DUO-00112233445566778899AABBCCDDEEFF','2026-11-01 00:00:00+00','{"series_count":1,"distance_m":8000}' from pr_training_v2_duties where duty_code='DUO_TEST';
insert into pr_activities(alumno_id,strava_athlete_id,fuente,deporte_strava,strava_activity_id,eliminada,es_privada,estado_validacion,distancia_metros,tiempo_total_segundos,nombre,fecha_inicio)
values ('D1','ATH1','strava','InlineSkate','attempt1',false,false,'sincronizada',8000,1200,'DUO-00112233445566778899AABBCCDDEEFF','2026-11-02 15:00:00+00'),
('D1','ATH1','strava','InlineSkate','attempt2',false,false,'sincronizada',8100,1200,'DUO-00112233445566778899AABBCCDDEEFF','2026-11-03 16:00:00+00'),
('D2','ATH2','strava','InlineSkate','private',false,true,'sincronizada',8100,1200,'DUO-00112233445566778899AABBCCDDEEFF','2026-11-03 16:01:00+00'),
('D2','ATH2','strava','InlineSkate','wrongcode',false,false,'sincronizada',100,1200,'DUO-00112233445566778899AABBCCDDEEF0','2026-11-03 16:01:00+00'),
('D2','ATHX','strava','InlineSkate','wrongathlete',false,false,'sincronizada',100,1200,'DUO-00112233445566778899AABBCCDDEEFF','2026-11-03 16:01:00+00'),
('D2','ATH2','strava','InlineSkate','early',false,false,'sincronizada',100,1200,'DUO-00112233445566778899AABBCCDDEEFF','2026-10-31 23:59:00+00'),
('D2','ATH2','strava','InlineSkate','late',false,false,'sincronizada',100,1200,'DUO-00112233445566778899AABBCCDDEEFF','2026-12-01 03:00:00+00'),
('D2','ATH2','strava','InlineSkate','removed',true,false,'sincronizada',100,1200,'DUO-00112233445566778899AABBCCDDEEFF','2026-11-03 16:01:00+00'),
('D2','ATH2','strava','InlineSkate','invalid',false,false,'rechazada',100,1200,'DUO-00112233445566778899AABBCCDDEEFF','2026-11-03 16:01:00+00');
`)
assert.equal(await scalar(`select pr_duo_internal.training_history_allows_2027('D1',(select id from pr_training_v2_duties where duty_code='DUO_TEST'),'2027-01-01')`),false)
assert.equal(await scalar(`select pr_duo_refresh()`),0)
await db.exec(`
insert into pr_activities(alumno_id,strava_athlete_id,fuente,deporte_strava,strava_activity_id,eliminada,es_privada,estado_validacion,distancia_metros,tiempo_total_segundos,nombre,fecha_inicio)
values ('D2','ATH2','strava','InlineSkate','valid',false,false,'sincronizada',0,0,'00112233445566778899aabbccddeeff','2026-11-09 18:01:00+00');`)
assert.equal(await scalar(`select pr_duo_refresh()`),1)
assert.deepEqual((await rows(`select x.strava_activity_id from pr_duo_internal.activity_claims c join pr_activities x on x.id=c.activity_id order by x.strava_activity_id`)).map(x=>x.strava_activity_id),['attempt1','valid'])
assert.equal(await scalar(`select count(*)::int from pr_training_v2_submissions where profile_id in ('D1','D2') and status='approved'`),2)
assert.equal(await scalar(`select pr_duo_refresh()`),0)
assert.equal(await scalar(`select count(*)::int from community_notifications`),2)
console.log('PASS Dúo por código: solo participantes/Strava/código/fecha originales, rechaza privado/cancelado/código incorrecto o atleta ajeno; acepta cero metros y duración, sin coincidencia GPS ni temporal; dos créditos únicos')
await db.exec(`
insert into pr_training_v2_duties(duty_code,title,level_code,instructions,evidence_type,metadata,catalog_version,active,demo_ready,requires_explicit_enable)
values ('DUO_SERIES','series duo','B2','fixture','strava','{"category":"duo","pedagogical_key":"duo_series"}',2,true,true,false);
insert into pr_training_v2_assignment_duties(assignment_id,duty_id,slot)
select a.id,d.id,2 from pr_training_v2_assignments a cross join pr_training_v2_duties d where a.profile_id in ('D1','D2') and d.duty_code='DUO_SERIES';
insert into pr_duo_internal.missions(duty_id,cycle_month,creator_id,invited_id,status,code,accepted_at,rule)
select id,'2026-11-01','D1','D2','accepted','DUO-11112233445566778899AABBCCDDEEFF','2026-11-01 00:00:00+00','{"series_count":2,"distance_m":500,"recovery_minutes":3}' from pr_training_v2_duties where duty_code='DUO_SERIES';
insert into pr_activities(alumno_id,strava_athlete_id,fuente,deporte_strava,strava_activity_id,eliminada,es_privada,estado_validacion,distancia_metros,tiempo_total_segundos,nombre,fecha_inicio)
values ('D1','ATH1','strava','InlineSkate','old-a',false,false,'sincronizada',500,120,'DUO-11112233445566778899AABBCCDDEEFF-S1','2026-11-04 12:00:00+00'),
('D2','ATH2','strava','InlineSkate','old-b',false,false,'sincronizada',500,120,'DUO-11112233445566778899AABBCCDDEEFF-S1','2026-11-04 12:00:00+00'),
('D1','ATH1','strava','InlineSkate','valid-a1',false,false,'sincronizada',500,120,'DUO-11112233445566778899AABBCCDDEEFF-S1','2026-11-05 12:00:00+00'),
('D2','ATH2','strava','InlineSkate','valid-b1',false,false,'sincronizada',500,120,'DUO-11112233445566778899AABBCCDDEEFF-S1','2026-11-05 12:00:30+00'),
('D1','ATH1','strava','InlineSkate','valid-a2',false,false,'sincronizada',500,120,'DUO-11112233445566778899AABBCCDDEEFF-S2','2026-11-05 12:05:00+00');
`)
assert.equal(await scalar(`select pr_duo_refresh()`),0)
await db.exec(`
insert into pr_activities(alumno_id,strava_athlete_id,fuente,deporte_strava,strava_activity_id,eliminada,es_privada,estado_validacion,distancia_metros,tiempo_total_segundos,nombre,fecha_inicio)
values ('D2','ATH2','strava','InlineSkate','valid-b2',false,false,'sincronizada',505,120,'11112233445566778899AABBCCDDEEFF-S2','2026-11-05 12:05:30+00');`)
assert.equal(await scalar(`select pr_duo_refresh()`),1)
assert.equal(await scalar(`select count(*)::int from pr_duo_internal.activity_claims c join pr_activities x on x.id=c.activity_id where x.strava_activity_id in ('old-a','old-b','valid-a2','valid-b2')`),4)
assert.equal(await scalar(`select count(*)::int from pr_training_v2_submissions where profile_id in ('D1','D2') and status='approved'`),4)
assert.equal(await scalar(`select pr_duo_refresh()`),0)
console.log('PASS Dúo series por códigos: espera todos los códigos de ambos; no exige mismo día/descanso; dos créditos únicos')

}catch(e){console.error(e);process.exitCode=1}finally{await db.close()}

