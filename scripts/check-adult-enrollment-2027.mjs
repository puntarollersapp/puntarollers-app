import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('adult group plans use explicit server selection and existing payment flow',()=>{
 const ui=read('src/pages/Inscripciones2026.jsx'), db=read('supabase/migrations/20261227141828_pr_adult_enrollment_2027.sql')
 assert.match(ui,/EnrollmentPlanSelector/)
 assert.match(ui,/registrar_inscripcion_grupal_2027/)
 assert.match(ui,/pr_register_grupal_2027_with_equipment/)
 assert.match(ui,/registrar_espera_grupal_2027/)
 assert.match(ui,/RegistrationPayment/)
 assert.match(db,/case p_plan when 'standard' then 1700 when 'libre' then 2000 when 'vip' then 2200 end/)
 assert.match(db,/monto_original,monto_final,modalidad_2027/)
 assert.match(db,/v_final,'Prex','pre_reserva',false/)
})
test('enrollment receipts distinguish selected plan and regular price',()=>{
 const helper=read('supabase/functions/_shared/enrollment2027.ts')
 assert.match(helper,/price:1700/); assert.match(helper,/price:2000/); assert.match(helper,/price:2200/)
 for(const name of ['mercadopago-create-order','mercadopago-webhook','notificar-transferencia-inscripcion','notificar-accesos-inscripcion'])assert.match(read('supabase/functions/'+name+'/index.ts'),/enrollment2027Detail/)
})
