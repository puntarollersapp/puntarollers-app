import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ecosystemPeriod,ecosystemMonths,comparableMonthTrend} from '../src/lib/ecosystemPresentation.js'
const row=(fecha_inicio,distancia_metros)=>({fecha_inicio,distancia_metros})
test('calendar buckets include today and respect Uruguay date boundary',()=>{
 const rows=[row('2026-12-20T02:59:00Z',9999),row('2026-12-20T03:00:00Z',2000),row('2026-12-26T04:00:00Z',3000),row('2026-12-26T05:00:00Z',4000)]
 const p=ecosystemPeriod(rows,7,new Date('2026-12-26T06:00:00Z'))
 assert.equal(p.start,'2026-12-20');assert.equal(p.end,'2026-12-26');assert.equal(p.meters,9000);assert.equal(p.count,3);assert.equal(p.activeDays,2);assert.equal(p.buckets.at(-1).count,2)
})
test('six month chart distinguishes incomplete current month; empty months are real zero',()=>{
 const rows=[row('2026-10-01T13:00:00Z',5000),row('2026-12-25T12:00:00Z',3000)]
 const m=ecosystemMonths(rows,new Date('2026-12-26T06:00:00Z'));assert.equal(m.length,6);assert.equal(m[0].key,'2026-07');assert.equal(m[3].meters,5000);assert.equal(m[4].count,0);assert.equal(m[5].current,true);assert.equal(m[5].days,1)
})
test('month comparison uses the same count of calendar days including short months',()=>{
 const rows=[row('2027-02-28T12:00:00Z',5000),row('2027-03-28T12:00:00Z',7500),row('2027-03-30T12:00:00Z',10000)]
 const d=comparableMonthTrend(rows,new Date('2027-03-31T12:00:00Z'));assert.equal(d.cutoff,28);assert.equal(d.percent,50);assert.equal(comparableMonthTrend([],new Date('2027-03-31T12:00:00Z')).percent,null)
})
test('only verified owner entry mounts new views; classic registry and activity controls remain',()=>{
 const s=readFileSync('src/pages/Ecosistema.jsx','utf8'),d=readFileSync('src/pages/EcosistemaModules.jsx','utf8'),p=readFileSync('src/components/ecosistema/PatchRegistry.jsx','utf8')
 assert.match(s,/isOwner2027Layout\(\(useEdition2027\(\).status==='allowed'\),params\)/);assert.match(s,/if\(summer\)return <AppLayout>/)
 assert.match(d,/edition=isOwner2027Layout\(\(useEdition2027\(\).status==='allowed'\),params\)/);assert.match(d,/if\(edition\)return <AppLayout>/)
 assert.match(p,/if\(edition2027\)return <Patch2027/);assert.match(p,/pr_set_equipped_frame/)
})
