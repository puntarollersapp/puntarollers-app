import {test} from 'node:test'
import assert from 'node:assert/strict'
import {membershipPlan,membershipForDue,paymentAmountForPlan,validMembershipAmount} from '../src/lib/membership2027.js'
test('Standard retains actual custom fee',()=>{for(const n of [1200,1500,1700,2000,2200])assert.equal(paymentAmountForPlan('standard',n),n)})
test('fixed rates independent of standard',()=>{assert.equal(paymentAmountForPlan('libre',1500),2000);assert.equal(paymentAmountForPlan('vip',1500),2200);assert.equal(validMembershipAmount('libre',1500),false);assert.equal(validMembershipAmount('vip',2000),false)})
test('plan is explicit and active only in January or later',()=>{assert.equal(membershipForDue({periodo:'2026-12-01',estado:'pagado',modalidad_2027:'vip'}),null);assert.equal(membershipForDue({periodo:'2027-01-01',estado:'pendiente',modalidad_2027:'vip'}),null);assert.equal(membershipForDue({periodo:'2027-01-01',estado:'pagado',monto:2200}),null);assert.equal(membershipForDue({periodo:'2027-01-01',estado:'pagado',monto:2200,modalidad_2027:'vip'}).id,'vip')})
test('Saturday remains one class across all plans',()=>{for(const p of ['standard','libre','vip'])assert.match(membershipPlan(p).description,/1 clase los sábados/);assert.equal(membershipPlan('vip').turn,'Con cambio de turno');assert.equal(membershipPlan('libre').turn,'Sin cambio de turno')})
