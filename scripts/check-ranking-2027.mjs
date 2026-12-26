import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {routeScale,routeX,routeClusters,personalSummary} from '../src/features/la-vuelta/rankingMetrics.js'
test('route has a zero-based common scale and exact distinct positions',()=>{
 const r=[{km:5,name:'C'},{km:20,name:'A'},{km:20,name:'B'},{km:42,name:'D'}],scale=routeScale(r)
 assert.ok(scale>=42);assert.ok(routeX(0)>=0&&routeX(1)<=100)
 const clusters=routeClusters(r,scale)
 assert.equal(clusters.flat().length,4);assert.ok(clusters.some(g=>g.length===2&&g.every(x=>x.km===20)))
})
test('own distance and calories exclude unreported calories rather than inventing values',()=>{
 const r=[{fecha_inicio:'2026-12-25T14:00:00Z',distancia_metros:3000,calorias:140},{fecha_inicio:'2026-12-26T04:00:00Z',distancia_metros:2000,calorias:null},{fecha_inicio:'2026-11-25T14:00:00Z',distancia_metros:5000,calorias:100}]
 const s=personalSummary(r,'2026-12')
 assert.equal(s.totalKm,10);assert.equal(s.monthKm,5);assert.equal(s.calories,140);assert.equal(s.calorieCount,1);assert.equal(s.monthCount,2)
 assert.equal(personalSummary([{fecha_inicio:'2026-12-25T14:00:00Z',distancia_metros:2000}],'2026-12').calorieCount,0)
})
test('owner ranking is separate from previous prize campaign and queries own personal history only',()=>{
 const p=readFileSync('src/pages/PublicWeeklyRanking.jsx','utf8'),v=readFileSync('src/features/la-vuelta/VueltaRewardLine.jsx','utf8'),s=readFileSync('src/features/la-vuelta/RankingExperience.jsx','utf8')
 assert.match(p,/showingPreview = isOwner2027Layout\(showPreviewButton,params\)/);assert.match(p,/if\(showingPreview\)return/)
 assert.match(p,/participants=\{vueltaRows\}/);assert.match(s,/\.eq\('alumno_id',profileId\)/)
 assert.match(s,/Recorrido gráfico simbólico, no representa calles ni ubicaciones GPS/)
 assert.match(v,/Metas Punta Rollers en Calle/);assert.match(v,/No otorgan premios/);assert.doesNotMatch(v,/Ruta de premios|Revelar hito/)
})
