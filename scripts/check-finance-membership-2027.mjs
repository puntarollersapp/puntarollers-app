import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
test('authorized operator uses explicit plan, not amount, or a child',()=>{
 const s=read('src/pages/PRTesoreria.jsx'),sql=read('supabase/migrations/20261227141715_pr_membership_2027_finance_operator.sql')
 assert.match(s,/rpc\('pr_finance_role'\)/)
 assert.match(s,/financeRole==='operator'/)
 assert.match(s,/const initialModalidad=due\?\.modalidad_2027\|\|requestedPlan\?\.id\|\|null/)
 assert.match(s,/!alreadyPaid&&!alreadyCovered\?membershipPlan\(membershipRequest\?\.plan\):null/)
 assert.match(s,/rpc\('pr_finance_membership_requests_2027'/)
 assert.match(s,/membershipOwner=\{membershipOwner&&!kidsIdentities\[selected.profile.id\]\}/)
 assert.match(sql,/auth.uid\(\) is null or not public.puedo_gestionar_pagos\(\)/)
 assert.match(sql,/public.pr_kids_children.+treasury_profile_id=p_alumno_id/)
 assert.match(sql,/perform public.pr_registrar_mensualidad\(/)
 assert.match(sql,/update public.pr_mensualidades set modalidad_2027=p_modalidad/)
 assert.match(sql,/modalidad_2027',case when m.estado in \('pendiente','vencido'\) or \(m.estado='pagado' and m.metodo='Transferencia Lucía'\) then m.modalidad_2027 else null end/)
})
test('even while full 2027 redesign remains owner-only, an own real active accreditation is visible',()=>{
 const s=read('src/pages/Profile2026.jsx')
 assert.match(s,/membershipNode=\{!editing&&user\?\.id&&profileId===user.id&&profile\?\.id===user.id\?<>\{membershipCardState/)
 assert.match(s,/membershipCardState\(membershipDue,paymentStatus\).plan&&<Membership2027 due=\{membershipDue\} paymentStatus=\{paymentStatus\}\/\>/)
 assert.match(s,/<JanuaryMembershipNotice notice=\{januaryNotice\}\/>/)
})

test('2027 Treasury defaults to the student list and separates operator surfaces',()=>{
 const s=read('src/pages/PRTesoreria.jsx'),coupon=read('src/features/coupons/CouponTreasury.jsx')
 assert.match(s,/const isAdmin=financeRole==='director'/)
 assert.match(s,/const canFinance=isAdmin\|\|financeRole==='operator'/)
 assert.match(s,/get\('section'\)==='cuponeras'\?'cuponeras':'cobros'/)
 assert.ok(s.indexOf('Listado de alumnos y mensualidades')<s.indexOf("activeView==='resumen'"),'Student list must precede long director summaries')
 assert.match(s,/activeView==='resumen'&&isAdmin/)
 assert.match(s,/activeView==='gestion'&&isAdmin/)
 assert.match(s,/activeView==='cuponeras'&&canFinance&&<CouponTreasury director=\{financeRole==='director'\} onPaid=\{load\} initialOpen/)
 assert.match(s,/showExcluded&&<button/)
 assert.match(coupon,/initialOpen\|\|new URLSearchParams/)
 assert.match(s,/shown\.slice\(0,listLimit\)/)
 assert.match(s,/!isAdmin&&<OperationalSummary snapshot=\{privateTotals\}/)
})
