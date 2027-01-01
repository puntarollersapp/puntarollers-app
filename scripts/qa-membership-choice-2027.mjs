// Synthetic SQL test only, no production credentials or data. Run with PGlite installed.
// node scripts/qa-membership-choice-2027.mjs
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
const db=new PGlite()
const period='2027-01-01'
const uid=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0')
const ids={m1:uid(101),m2:uid(102),w1:uid(103),w2:uid(104),s1:uid(105),s2:uid(106),s3:uid(107),kids:uid(108),disabled:uid(109),future:uid(110)}
let checks=0
const q=(sql,params=[])=>db.query(sql,params)
const ok=(name)=>{checks++;console.log('PASS',name)}
const setActor=async(n)=>{await db.exec('reset role;');await q("select set_config('request.jwt.claim.sub',$1,false)",[n?uid(n):'']);await db.exec('set role authenticated;')}
const admin=async()=>db.exec('reset role;')
const call=async(fn,params=[])=>{const a=params.map((_,i)=>'$'+(i+1));return (await q('select public.'+fn+'('+a.join(',')+') as x',params)).rows[0].x}
const fail=async(fn,p,pattern)=>assert.rejects(call(fn,p),pattern)
await db.exec(`
create role anon; create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create table public.profiles(id text primary key,auth_user_id uuid,role text,estado text,acceso_habilitado bool,es_tesoreria bool default false,es_profesor bool default false,exento_mensualidad bool default false,es_solo_personalizadas bool default false);
create table public.pr_tesoreria_exclusiones(profile_id text primary key);
create table public.pr_kids_children(treasury_profile_id text primary key);
create table public.pr_mensualidades(id uuid default gen_random_uuid(),alumno_id text,periodo date,monto numeric,estado text,vencimiento date,gracia_hasta date,fecha_pago date,modalidad_2027 text,unique(alumno_id,periodo));
create table public.pr_check_schedule(id uuid primary key,weekday smallint,title text,start_time time,end_time time,audience text,venue text,enabled bool,effective_from date);
create table public.pr_check_turn_memberships(subject_key text,profile_id text,child_id uuid,schedule_id uuid);
create function public.pr_current_profile_id() returns text language sql stable security definer as $$select id from public.profiles where auth_user_id=auth.uid() limit 1$$;
create function public.pr_finance_role() returns text language sql stable security definer as $$select case when role='admin' then 'director' when es_tesoreria then 'operator' end from public.profiles where auth_user_id=auth.uid()$$;
create function public.puedo_gestionar_pagos() returns bool language sql stable as $$select coalesce(public.pr_finance_role() in ('director','operator'),false)$$;
create function public.pr_finance_is_director() returns bool language sql stable as $$select coalesce(public.pr_finance_role()='director',false)$$;`)
const profiles=[['adult-a',1,'alumno','Activo',true],['adult-b',2,'alumno','Activo',true],['director',3,'admin','Activo',true],['lucia',4,'alumno','Activo',true],['child',5,'alumno','Activo',true],['personal_qa',6,'alumno','Activo',true],['exempt',7,'alumno','Activo',true],['prof',8,'profesor','Activo',true],['excluded',9,'alumno','Activo',true],['blocked',10,'alumno','Activo',false],['paid',11,'alumno','Activo',true],['special',12,'alumno','Activo',true],['inactive',13,'alumno','Pausado',true],['no-due',14,'alumno','Activo',true]]
for(const [id,n,role,state,access] of profiles)await q('insert into profiles(id,auth_user_id,role,estado,acceso_habilitado) values($1,$2,$3,$4,$5)',[id,uid(n),role,state,access])
await db.exec("update profiles set es_tesoreria=true where id='lucia';update profiles set exento_mensualidad=true where id='exempt';update profiles set es_solo_personalizadas=true where id='personal_qa';insert into pr_kids_children values('child');insert into pr_tesoreria_exclusiones values('excluded');")
for(const [key,day,title,time,aud,venue,enabled,from] of [
 ['m1',1,'Lunes principiantes','19:00','principiantes','aire_libre',true,'2027-01-11'],
 ['m2',1,'Lunes avanzados','20:00','intermedios_avanzados','aire_libre',true,'2027-01-11'],
 ['w1',3,'Miércoles principiantes','19:00','principiantes','aire_libre',true,'1900-01-01'],
 ['w2',3,'Miércoles intermedios y avanzados','20:00','intermedios_avanzados','aire_libre',true,'1900-01-01'],
 ['s1',6,'Sábado intermedios y avanzados','08:00','intermedios_avanzados','aire_libre',true,'1900-01-01'],
 ['s2',6,'Sábado principiantes','09:00','principiantes','aire_libre',true,'1900-01-01'],
 ['s3',6,'Sábado adultos mixto','20:00','mixto','pista',true,'1900-01-01'],
 ['kids',6,'PR Kids','19:00','kids','pista',true,'1900-01-01'],
 ['disabled',6,'Desactivado','14:00','mixto','pista',false,'1900-01-01'],
 ['future',6,'Futuro','16:00','mixto','pista',true,'2027-02-01']])await q("insert into pr_check_schedule values($1,$2,$3,$4::time,$4::time+interval '1 hour',$5,$6,$7,$8)",[ids[key],day,title,time,aud,venue,enabled,from])
await q("insert into pr_check_turn_memberships values('p:adult-a','adult-a',null,$1)",[ids.s2])
for(const [id,status,plan,paid,monto] of [['adult-a','pendiente',null,null,1700],['adult-b','pendiente',null,null,1700],['paid','pagado','vip','2027-01-01',2200],['special','bonificado','standard',null,1700]])
 await q('insert into pr_mensualidades(alumno_id,periodo,estado,modalidad_2027,fecha_pago,monto) values($1,$2,$3,$4,$5,$6)',[id,period,status,plan,paid,monto])
const actual=readFileSync(new URL('../supabase/migrations/20270101162500_pr_membership_choice_2027.sql',import.meta.url),'utf8')
// Freeze the synthetic business clock (no production manipulation); test real SQL otherwise.
const migration=actual.replaceAll("(now() at time zone 'America/Montevideo')::date","date '2027-01-01'").replaceAll("date_trunc('month',timezone('America/Montevideo',now()))::date","date '2027-01-01'")
await db.exec(migration)
const get=()=>call('pr_membership_choice_2027'),submit=(p,m,w,s)=>call('pr_membership_choice_submit_2027',[p,m,w,s])
await setActor(null);assert.equal(await get(),null);await fail('pr_membership_choice_submit_2027',['standard',null,ids.w1,ids.s2],/No autorizado/);ok('anonymous auth.uid null denied')
await admin();await db.exec('set role anon;');await assert.rejects(get(),/permission denied/);ok('anonymous execute grant denied')
for(const n of [3,4,5,6,7,8,9,10,13]){await setActor(n);assert.equal(await get(),null);await fail('pr_membership_choice_submit_2027',['standard',null,ids.w1,ids.s2],/No autorizado/)}ok('staff, Kids, Personalizadas, exempt, excluded, blocked and inactive rejected')
await setActor(1);const initial=await get();assert.equal(initial.profile_id,'adult-a');assert.equal(initial.periodo,period);assert.equal(initial.due.estado,'pendiente');assert.equal(initial.request,null);assert.equal(initial.can_request,true);assert.equal(initial.turns.length,7);assert.equal(initial.assigned.length,1);assert.equal(initial.assigned[0].title,'Sábado principiantes');assert.equal(initial.turns.find(t=>t.weekday===1).effective_from,'2027-01-11');ok('eligible adult receives own due and 7 official adult turns, current assignment, Monday date')
await assert.rejects(q('select * from pr_membership_choice_private.requests'),/permission denied/);ok('direct table access denied')
await assert.rejects(submit('standard',ids.m1,ids.w1,ids.s2),/membresía/);await assert.rejects(submit('libre',null,ids.w1,ids.s2),/membresía/);ok('Standard cannot select Monday and Libre/VIP require Monday')
for(const s of [ids.kids,ids.disabled,ids.future,ids.w1])await assert.rejects(submit('standard',null,ids.w1,s),/turnos/);await assert.rejects(submit('vip',ids.w1,ids.w1,ids.s3),/turnos/);ok('wrong day, child, disabled and future schedule invalid')
const a=await submit('standard',null,ids.w1,ids.s2);assert.equal(a.plan,'standard');assert.equal(a.turns.length,2);assert.equal((await get()).request.plan,'standard');ok('Standard selection recorded, not paid')
await setActor(2);assert.equal((await get()).request,null);await fail('pr_finance_membership_requests_2027',[period],/No autorizado/);await submit('vip',ids.m2,ids.w2,ids.s3);ok('self requests isolated, VIP selects exactly 3, staff projection forbidden to member')
await setActor(1);const replacement=await submit('libre',ids.m1,ids.w1,ids.s1);assert.equal(replacement.plan,'libre');assert.equal((await get()).request.saturday_id,ids.s1);ok('member modifies only own one request')
await setActor(11);assert.equal((await get()).can_request,false);await assert.rejects(submit('standard',null,ids.w1,ids.s2),/cubierta/);await setActor(12);assert.equal((await get()).can_request,false);await assert.rejects(submit('standard',null,ids.w1,ids.s2),/cubierta/);ok('paid and bonified cannot request change')
await setActor(14);assert.equal((await get()).due,null);await submit('standard',null,ids.w1,ids.s2);ok('new eligible account without due can submit request (no due created)')
await setActor(3);const staff=await call('pr_finance_membership_requests_2027',[period]);assert.equal(staff.length,3);assert.equal(staff.find(x=>x.alumno_id==='adult-b').plan,'vip');assert.equal(staff.find(x=>x.alumno_id==='adult-b').turns.length,3);assert.ok(!('monto' in staff[0]));ok('directory projections only authorized request fields')
await setActor(4);assert.equal((await call('pr_finance_membership_requests_2027',[period])).length,3);await fail('pr_finance_membership_requests_2027',['2027-02-01'],/Período/);ok('operator current period only')
await admin();assert.equal((await q('select count(*)::int n from pr_mensualidades')).rows[0].n,4);assert.equal((await q("select count(*)::int n from pr_mensualidades where estado='pagado'")).rows[0].n,1);assert.equal((await q('select count(*)::int n from pr_check_turn_memberships')).rows[0].n,1);ok('no payment, due, assignment or attendance writes')
await q("update pr_mensualidades set estado='pagado',modalidad_2027='libre',fecha_pago='2027-01-01' where alumno_id='adult-a'")
await setActor(1);const after=await get();assert.equal(after.due.modalidad_2027,'libre');assert.equal(after.due.estado,'pagado');assert.equal(after.can_request,false);assert.equal(after.request.plan,'libre');await assert.rejects(submit('vip',ids.m2,ids.w2,ids.s3),/cubierta/);ok('real accredited plan visible, choice locked on payment')
console.log(checks+' synthetic PostgreSQL checks passed')
await db.close()
