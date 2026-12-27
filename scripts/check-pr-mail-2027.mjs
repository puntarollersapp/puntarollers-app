import test from 'node:test';
import assert from 'node:assert/strict';
import {renderReceipt,renderRecap,endOfMonthWindow,receiptEligible} from '../supabase/functions/_shared/pr-mail-2027.mjs';
import {MEMBERSHIP_PLANS} from '../src/lib/membership2027.js';
const base={nombre:'Ana <img>',estado:'pagado',periodo:'2027-01-01',fecha_pago:'2027-01-10',monto:1500,modalidad_2027:'standard'};
test('real amounts and explicit plan, no hidden benefits',()=>{
 for(const p of MEMBERSHIP_PLANS){
 const r=renderReceipt({...base,modalidad_2027:p.id,monto:p.price??1500});
 assert.ok(r.text.includes(p.name));assert.ok(!r.html.includes('<img>'));assert.ok(!r.text.includes('PR Club'));assert.ok(r.text.includes('2 chips NFC gratuitos'));assert.ok(!r.text.includes('ya figura entregado'));
 if(p.id==='standard')assert.ok(!r.text.includes('Lunes'));
 }
 assert.equal(receiptEligible({...base,modalidad_2027:null}),false);
 assert.equal(receiptEligible({...base,estado:'bonificado'}),false);
 assert.equal(receiptEligible({...base,modalidad_2027:'vip'}),false);
 assert.equal(receiptEligible({...base,periodo:'2026-12-01'}),false);
});
test('conditional verified chips and club',()=>{assert.match(renderReceipt({...base,chips_delivered:true,club_active:true}).text,/2 chips.*[\s\S]*PR Club/);assert.doesNotMatch(renderReceipt({...base,club_active:'true'}).text,/PR Club/)});
test('recap distinguishes no activity, missing data and not connected',()=>{
 const d={nombre:'Ana',period_start:'2027-01-01',cutoff_label:'31/01/2027 21:30',strava:{status:'ok',km:0},homework:{status:'ok',completed:0,assigned:3},attendance:{status:'unavailable',count:null}};
 const r=renderRecap(d);assert.match(r.text,/0 km/);assert.match(r.text,/no completaste/);assert.match(r.text,/Asistencias: Datos no disponibles/);
 assert.match(renderRecap({...d,strava:{status:'not_connected'},homework:{status:'ok',assigned:0,completed:0},attendance:{status:'ok',count:0}}).text,/Sin conexión[\s\S]*Sin deberes asignados[\s\S]*0 clases registradas/);
});
test('Uruguay last day window and cutoff',()=>{
 assert.equal(endOfMonthWindow(new Date('2027-02-01T00:29:00Z')),null);
 assert.deepEqual(endOfMonthWindow(new Date('2027-02-01T00:30:00Z')),{period_start:'2027-01-01',period_end:'2027-02-01',cutoff_label:'31/01/2027 21:30'});
 assert.equal(endOfMonthWindow(new Date('2027-02-01T03:00:00Z')),null);
 assert.ok(endOfMonthWindow(new Date('2027-03-01T00:30:00Z')));
});

test('preview clearly marked and direct authenticated destinations',()=>{const r=renderReceipt({...base,preview:true});assert.match(r.subject,/^\[PRUEBA\]/);assert.match(r.html,/DATOS FICTICIOS/);assert.match(r.html,/app\/perfil#pr-membresia/);assert.doesNotMatch(renderReceipt(base).html,/DATOS FICTICIOS/)});
