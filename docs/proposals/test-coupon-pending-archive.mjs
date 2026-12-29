import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
const db=new PGlite()
await db.exec(`
create role anon; create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('qa.uid',true),'')::uuid$$;
create table public.profiles(id text primary key,nombre text,apellido text,auth_user_id uuid);
create table public.pr_tesoreria_movimientos(id uuid primary key default gen_random_uuid(),fecha date,tipo text,categoria text,concepto text,monto numeric,metodo text,registrado_por_id text,registrado_por_nombre text,observacion text,alumno_id text,mensualidad_id uuid);
create table public.pr_tesoreria_correcciones(movimiento_id uuid);
create table public.pr_check_classes(id uuid primary key,title text,starts_at timestamptz,status text,is_test boolean,classification_pending boolean);
insert into public.profiles values('director','QA Director','', '11111111-1111-4111-8111-111111111111'),('operator','QA Operator','','22222222-2222-4222-8222-222222222222');
create function public.pr_finance_role() returns text language sql stable security definer as $$select case auth.uid()::text when '11111111-1111-4111-8111-111111111111' then 'director' when '22222222-2222-4222-8222-222222222222' then 'operator' else null end$$;
create function public.pr_check_staff() returns boolean language sql stable security definer as $$select coalesce(public.pr_finance_role() in ('director','operator'),false)$$;
create function public.pr_check_resolve_class(timestamptz) returns jsonb language sql security definer as $$select jsonb_build_object('id','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1')$$;
`)
await db.exec(await fs.readFile(new URL('../../supabase/migrations/20261229161526_pr_coupon_2027.sql',import.meta.url),'utf8'))
await db.exec(await fs.readFile(new URL('../../supabase/migrations/20261229162145_pr_coupon_2027_approval.sql',import.meta.url),'utf8'))
await db.exec(await fs.readFile(new URL('../../supabase/migrations/20261229163611_pr_coupon_pending_test_archive.sql',import.meta.url),'utf8'))
// Clock override only in disposable QA. Four real-date-independent classes and a cancelled test.
await db.exec(`create or replace function pr_coupon27_private.today() returns date language sql stable set search_path='' as $$select date '2027-01-11'$$; insert into public.pr_check_classes select ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa'||i)::uuid,'QA class '||i,'2027-01-11 18:00-03','scheduled',false,false from generate_series(1,5) i; insert into public.pr_check_classes values('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6','QA cancelled','2027-01-11 18:00-03','cancelled',false,false)`)
const row=async(sql,params=[]) => (await db.query(sql,params)).rows[0]
const call=async(fn,params=[]) => (await row('select public.pr_coupon27_'+fn+'('+params.map((_,i)=>'$'+(i+1)).join(',')+') v',params)).v
const email='qa@example.invalid',secretA='a'.repeat(64),secretB='b'.repeat(64),secretC='c'.repeat(64),phone='099000001',photo='data:image/jpeg;base64,/9j/AAAA'
const director='11111111-1111-4111-8111-111111111111',operator='22222222-2222-4222-8222-222222222222'
const actor=async id=>db.exec(`reset role; select set_config('qa.uid','${id||''}',false); set role ${id?'authenticated':'anon'}`)
await actor(null); assert.deepEqual(await call('config'),{enabled:false,armed:false,price:2000,classes:4,validity_months:2})
await assert.rejects(call('register',[phone,'QA Adult',email,25,null,photo,true,secretA]),/todavía no está abierta/);await assert.rejects(call('admin_list'),/permission denied/)
await actor(operator);await assert.rejects(call('set_enabled',[true]),/No autorizado/)
await actor(director);assert.equal(await call('set_enabled',[true]),true)
await actor(null)
await assert.rejects(call('register',[phone,'QA Child',email,10,'',photo,true,secretA]),/Revisá/); await assert.rejects(call('register',[phone,'QA Adult','',25,null,photo,true,secretA]),/Revisá/); await assert.rejects(call('register',[phone,'QA Adult',25,null,photo,true,secretA]),/permission denied/)
const a=await call('register',[phone,'QA Adult',email,25,null,photo,true,secretA]); const b=await call('register',[phone,'QA Child',email,10,'QA Guardian',photo,true,secretB])
assert.equal(a.status,'pending_approval');assert.equal(a.qr,null);assert.equal(b.status,'pending_approval');assert.equal(a.email,email);assert.notEqual(a.id,b.id)
assert.equal((await call('my_card',['+59899000001',secretA])).name,'QA Adult');assert.equal(await call('my_card',[phone,'d'.repeat(64)]),null);assert.equal(await call('my_card',['099000222',secretA]),null)
await assert.rejects(db.query('select * from pr_coupon27_private.cards'),/permission denied/)
await actor(operator);await assert.rejects(call('pending_count'),/No autorizado/)
const list=await call('admin_list');assert.equal(list.length,2);assert.equal(list[0].photo,null);assert.equal((await call('admin_card',[a.id])).email,email);await assert.rejects(call('approve',[a.id]),/Solo dirección/)
const request='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1'
const credited=await call('credit',[a.id,request,'Efectivo']);assert.equal(credited.remaining,0);assert.equal(credited.payment_received,true);assert.equal(credited.status,'pending_approval')
assert.equal((await call('credit',[a.id,request,'Efectivo'])).remaining,0)
await assert.rejects(call('credit',[a.id,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2','Efectivo']),/vigente/)
await actor(null);const pending=await call('my_card',[phone,secretA]);assert.equal(pending.qr,null);assert.equal(pending.status,'pending_approval');await actor(director);assert.equal((await call('approve',[a.id])).remaining,4);await actor(null);const c=await call('my_card',[phone,secretA]);assert.equal(c.status,'active');assert.equal(c.remaining,4);assert.ok(c.qr)
await assert.rejects(call('scan',[c.qr,null]),/permission denied/)
await actor(director)
const scan=await call('scan',[c.qr,null]);assert.equal(scan.remaining,3);assert.equal(scan.already_registered,false)
const repeat=await call('scan',[c.qr,null]);assert.equal(repeat.remaining,3);assert.equal(repeat.already_registered,true);assert.equal((await call('staff_attendance',[scan.class_id])).length,1);assert.deepEqual(await call('staff_monthly',['2027-01-01']),{stamps:1,students:1})
await assert.rejects(call('scan',[c.qr,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6']),/oficial/)
for(let i=2;i<=4;i++)await call('scan',[c.qr,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa'+i])
await assert.rejects(call('scan',[c.qr,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5']),/sin clases/)
assert.equal((await call('void_stamp',[scan.attendance_id,'QA accidental scan'])).remaining,1)
await call('scan',[c.qr,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5'])
const recovery=await call('issue_recovery',[a.id])
await actor(null);assert.equal(await call('claim',['099000222',recovery,secretC]),null)
const recovered=await call('claim',[phone,recovery,secretC]);assert.equal(recovered.qr,c.qr);assert.equal(recovered.remaining,0);assert.equal(await call('my_card',[phone,secretA]),null);assert.equal(await call('claim',[phone,recovery,'d'.repeat(64)]),null)
await actor(director);await call('credit',[a.id,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3','Mercado Pago']);const child=await call('approve_and_credit',[b.id,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4','Efectivo']);assert.equal(child.status,'active');assert.equal(child.remaining,4);await call('approve_and_credit',[b.id,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4','Efectivo'])
await actor(null);assert.equal((await call('my_card',[phone,secretC])).qr,c.qr)
await db.exec('reset role');assert.equal(Number((await row('select count(*) n from public.pr_tesoreria_movimientos')).n),3)
assert.equal(Number((await row('select count(*) n from pr_coupon27_private.stamps where voided_at is null')).n),4)
console.log('Coupon 2027: required email, old RPC disabled, director approval, operator payment before approval, combined director approval/payment, kids consent, same-phone isolation, no QR until approval/payment, stable QR and scan idempotency PASS')

await actor(null);const newTest=await call('register',['099000099','Claudio prueba',email,25,null,photo,true,'f'.repeat(64)]);const real=await call('register',['099000098','Otra Alumna',email,25,null,photo,true,'e'.repeat(64)]);await assert.rejects(call('pending_count'),/permission denied/)
await actor(director);assert.equal(await call('pending_count'),2)
const paidTest=await call('approve_and_credit',[newTest.id,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5','Efectivo']);assert.equal(paidTest.remaining,4);assert.equal(await call('pending_count'),1)
await actor(operator);await assert.rejects(call('archive_test',[newTest.id,'Prueba sin cobro real']),/Solo dirección/)
await actor(director);await assert.rejects(call('archive_test',[real.id,'Prueba sin cobro real']),/Solo se pueden anular/);await assert.rejects(call('archive_test',[a.id,'Prueba sin cobro real']),/Solo se pueden anular/)
assert.equal(await call('archive_test',[newTest.id,'Prueba sin cobro real']),true);assert.equal(await call('archive_test',[newTest.id,'Prueba sin cobro real']),true);assert.equal(await call('pending_count'),1);assert.ok(!(await call('admin_list')).some(c=>c.id===newTest.id));assert.ok((await call('admin_list')).some(c=>c.id===real.id))
await db.exec('reset role');const voided=await row("select m.monto,m.categoria,c.disabled,c.archived_at is not null archived,p.amount as original_amount from pr_coupon27_private.cards c join pr_coupon27_private.packs p on c.id=p.card_id join public.pr_tesoreria_movimientos m on m.id=p.movement_id where c.id=$1",[newTest.id]);assert.equal(Number(voided.monto),0);assert.equal(voided.categoria,'cuponera_anulada');assert.equal(voided.archived,true);assert.equal(voided.disabled,true);assert.equal(Number(voided.original_amount),2000);
console.log('Pending count director-only, updates on approval, unrelated enrollment protected, reversible audit-preserving void, test income net zero PASS')
await db.close()

