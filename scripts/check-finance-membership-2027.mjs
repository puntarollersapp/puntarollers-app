import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
test('authorized operator uses explicit plan, not amount, or a child',()=>{
 const s=read('src/pages/PRTesoreria.jsx'),sql=read('supabase/migrations/20261227141715_pr_membership_2027_finance_operator.sql')
 assert.match(s,/rpc\('pr_finance_role'\)/)
 assert.match(s,/financeRole==='operator'/)
 assert.match(s,/useState\(due\?\.modalidad_2027\|\|null\)/)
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
