import test from 'node:test'
import assert from 'node:assert/strict'
import {receiptEligible} from '../../supabase/functions/_shared/pr-mail-2027.mjs'
import {receiptMessage,processReceipt} from '../../supabase/functions/_shared/pr-mail-2027-worker.mjs'
const normal={payment_id:'p1',estado:'pagado',periodo:'2027-01-01',fecha_pago:'2027-01-01',modalidad_2027:'vip',monto:2200}
const family={...normal,monto:1850,family_payment_id:'10000000-0000-0000-0000-000000000001',family_base_amount:2200}
const make=(payment,sourcePayment=payment)=>[{status:'ok',verified:true,profile_id:'fixture',email:'fixture@unit.example.org',nombre:'Fixture',payment},{id:'fixture-job',kind:'receipt',profile_id:'fixture',period:payment.periodo,source:sourcePayment}]
test('regular fixed rates remain strict; authorized family receipt checks own price and marker',()=>{
 assert.ok(receiptEligible(normal))
 assert.ok(!receiptEligible({...normal,monto:1850}))
 assert.ok(receiptEligible(family))
 assert.ok(!receiptEligible({...family,family_base_amount:2000}))
 assert.ok(!receiptEligible({...family,family_payment_id:null}))
 assert.ok(!receiptEligible({...family,monto:2201}))
})
test('family amount and discount are individual; no opaque pair ID or partner data',()=>{
 const msg=receiptMessage(...make(family))
 assert.match(msg.text,/Núcleo familiar/)
 assert.match(msg.text,/350/)
 assert.ok(!msg.text.includes(family.family_payment_id))
 assert.ok(receiptMessage(...make({...normal,family_payment_id:null,family_base_amount:null},normal)))
})
test('paired correction invalidates queued source without duplicate or sending altered receipt',async()=>{
 assert.equal(receiptMessage(...make({...family,monto:1800},family)),null)
 assert.equal(receiptMessage(...make({...family,family_payment_id:'10000000-0000-0000-0000-000000000002'},family)),null)
 const [src,job]=make({...family,monto:1800},family);let calls=[]
 const r=await processReceipt(job,{source:async()=>src,complete:async(j,state)=>{calls.push(state);return true},prepare:async()=>{throw Error('unexpected prepare')},send:async()=>{throw Error('unexpected provider')}})
 assert.equal(r,'review');assert.deepEqual(calls,['review'])
})
