import {test} from 'node:test'
import assert from 'node:assert/strict'
import {membershipPlan,membershipForDue,paymentAmountForPlan,validMembershipAmount,approximateClassValue} from '../src/lib/membership2027.js'
test('Standard retains actual custom fee',()=>{for(const n of [1200,1500,1700,2000,2200])assert.equal(paymentAmountForPlan('standard',n),n)})
test('fixed rates independent of standard',()=>{assert.equal(paymentAmountForPlan('libre',1500),2000);assert.equal(paymentAmountForPlan('vip',1500),2200);assert.equal(validMembershipAmount('libre',1500),false);assert.equal(validMembershipAmount('vip',2000),false)})
test('plan is explicit and active only in January or later',()=>{assert.equal(membershipForDue({periodo:'2026-12-01',estado:'pagado',modalidad_2027:'vip'}),null);assert.equal(membershipForDue({periodo:'2027-01-01',estado:'pendiente',modalidad_2027:'vip'}),null);assert.equal(membershipForDue({periodo:'2027-01-01',estado:'pagado',monto:2200}),null);assert.equal(membershipForDue({periodo:'2027-01-01',estado:'pagado',monto:2200,modalidad_2027:'vip'}).id,'vip')})
test('Saturday remains one class across all plans',()=>{for(const p of ['standard','libre','vip'])assert.match(membershipPlan(p).description,/1 clase los sábados/);assert.equal(membershipPlan('vip').turn,'Con cambio de turno');assert.equal(membershipPlan('libre').turn,'Sin cambio de turno')})

test('optional class price uses four weeks and real amounts',()=>{assert.deepEqual(approximateClassValue('standard',1200),{fee:1200,classes:8,value:150});assert.equal(approximateClassValue('standard',1500).value,188);assert.equal(approximateClassValue('standard',1700).value,213);assert.equal(approximateClassValue('libre',2000).value,167);assert.equal(approximateClassValue('vip',2200).value,183);assert.equal(approximateClassValue('standard',0),null)})

test('profile credential never invents a plan for an unassigned, blocked or personal profile',async()=>{
 const {membershipCardState}=await import('../src/lib/membership2027.js'),active={badge:'ACTIVA'},due={periodo:'2027-01-01',estado:'pagado',monto:2000}
 assert.equal(membershipCardState(due,active).plan,null)
 assert.equal(membershipCardState({...due,modalidad_2027:'standard'},active).plan.id,'standard')
 assert.equal(membershipCardState({...due,modalidad_2027:'libre'},active).plan.id,'libre')
 assert.equal(membershipCardState({...due,modalidad_2027:'vip'},{badge:'VENCIDA'}).plan,null)
 assert.equal(membershipCardState({...due,modalidad_2027:'vip'},{badge:'ACTIVA',personal:true}).kind,'personal')
 assert.equal(membershipCardState({...due,periodo:undefined,modalidad_2027:'vip'},active).plan,null)
})
test('private profile renders only the active credential and no modality picker',async()=>{
 const {readFileSync}=await import('node:fs')
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 const card=read('src/components/profile/Membership2027.jsx')
 assert.doesNotMatch(card,/MEMBERSHIP_PLANS|setSample|Ver modalidades|membership-picker|plan.price/)
 assert.match(card,/if\(!plan\)/);assert.match(card,/plan.days.map/);assert.match(card,/amount=\{due\?\.monto\}/)
 assert.match(card,/id="pr-membresia"/)
 assert.match(read('src/components/profile/ProfileSummer2027.jsx'),/profileHash!=='#pr-membresia'/)
 assert.match(read('src/components/MembershipLaunch2027.jsx'),/MEMBERSHIP_PLANS/)
})

test('campaign has a native horizontal carousel; the personal profile remains a single credential',async()=>{
 const {readFileSync}=await import('node:fs')
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 const launch=read('src/components/MembershipLaunch2027.jsx'),css=read('src/components/membership-launch-2027.css')
 assert.match(launch,/data-pr-no-swipe/)
 assert.match(launch,/el.scrollTo\(/)
 assert.match(launch,/aria-label="Membresía siguiente"/)
 assert.match(launch,/if\(ownerPreview!==true&&released!==true\)return null/)
 assert.match(launch,/<MembershipClassValue planId=\{plan.id\}/)
 assert.match(css,/scroll-snap-type:x mandatory/)
 assert.match(css,/scroll-snap-align:start/)
 assert.match(css,/prefers-reduced-motion:reduce/)
 assert.doesNotMatch(read('src/components/profile/Membership2027.jsx'),/MEMBERSHIP_PLANS/)
})

test('fourth card includes every adult time, Monday only Libre/VIP and fixed Saturday rule',async()=>{
 const {readFileSync}=await import('node:fs')
 const launch=readFileSync(new URL('../src/components/MembershipLaunch2027.jsx',import.meta.url),'utf8')
 for(const v of ['19:00–20:00','20:00–21:00','08:00–09:00','09:00–10:00','Libre y VIP','Una clase por semana','Solís 1169','segunda semana de enero']) assert.ok(launch.includes(v))
 assert.match(launch,/<ScheduleCard active=/)
 assert.match(launch,/const slides=\[\.\.\.plans,\{id:'horarios'/)
})
