import test from 'node:test';import assert from 'node:assert/strict';
import {processReceipt,receiptMessage} from '../supabase/functions/_shared/pr-mail-2027-worker.mjs';
const payment={payment_id:'payment',estado:'pagado',modalidad_2027:'vip',monto:2200,periodo:'2027-01-01',fecha_pago:'2027-01-10'};
const job={id:'job',kind:'receipt',profile_id:'p1',period:payment.periodo,source:payment};
const source={status:'ok',verified:true,profile_id:'p1',email:'test@unit.example.org',nombre:'Demo',payment,club_active:false,chips_delivered:false};
test('strict source verification and immutable paid snapshot',()=>{
 assert.ok(receiptMessage(source,job));
 for(const s of [{...source,verified:false},{...source,email:'user@example.invalid'},{...source,profile_id:'p2'},{...source,payment:{...payment,monto:2000}},{...source,payment:{...payment,estado:'vencido'}}])assert.equal(receiptMessage(s,job),null);
 assert.doesNotMatch(receiptMessage(source,job).text,/Tarjeta PR Club/);
 assert.match(receiptMessage({...source,club_active:true,chips_delivered:true},job).text,/PR Club 2027/);
});
function harness(opts={}){
 let frozen=null,reads=0;const calls=[];
 return {calls,io:{source:async()=>opts.read?.(++reads)||source,prepare:async(j,m)=>frozen??=m,complete:async(j,s,p,r)=>{calls.push(['complete',s,p,r]);return true;},send:async(m,k)=>{calls.push(['send',k,m]);return opts.result||{id:'provider'};}}};
}
test('provider accepted once and exact key frozen',async()=>{
 const h=harness();assert.equal(await processReceipt(job,h.io),'sent');assert.equal(h.calls[0][1],'pr-mail-2027/job');assert.equal(h.calls[1][1],'sent');
});
test('unverified recipient and changes between read and send fail closed',async()=>{
 for(const h of [harness({read:()=>({...source,verified:false})}),harness({read:n=>n===2?{...source,email:'other@unit.example.org'}:source})]){
 assert.equal(await processReceipt(job,h.io),'review');assert.ok(h.calls.every(c=>c[0]!=='send'));
 }
});
test('timeout retry uses identical persisted payload/key; change after uncertainty blocks',async()=>{
 const h=harness({result:{}});assert.equal(await processReceipt(job,h.io),'retry');assert.equal(await processReceipt(job,h.io),'retry');const sent=h.calls.filter(c=>c[0]==='send');assert.deepEqual(sent[0],sent[1]);
 h.io.source=async()=>({...source,club_active:true});assert.equal(await processReceipt(job,h.io),'review');assert.equal(h.calls.filter(c=>c[0]==='send').length,2);
});
test('permanent provider rejection goes review and recap is not claimed by worker',async()=>{
 const h=harness({result:{permanent:true}});assert.equal(await processReceipt(job,h.io),'review');assert.equal(await processReceipt({...job,kind:'recap'},h.io),'ignored');
});
