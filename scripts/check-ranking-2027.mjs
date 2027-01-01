import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {routeScale,routeX,routeClusters,routeCallouts,routeColor,personalSummary} from '../src/features/la-vuelta/rankingMetrics.js'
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
test('new La Vuelta renders shared monthly ranking plus own personal history, not classic rankings',()=>{
 const p=readFileSync('src/pages/PublicWeeklyRanking.jsx','utf8'),v=readFileSync('src/features/la-vuelta/VueltaRewardLine.jsx','utf8'),s=readFileSync('src/features/la-vuelta/RankingExperience.jsx','utf8')
 assert.match(p,/showingPreview = useEdition2027\(\)\.status==='allowed'/);assert.doesNotMatch(p,/Ver ranking anterior|toggleVuelta|isOwner2027Layout/);assert.match(p,/next\.delete\('vista'\)/);assert.match(p,/if\(showingPreview\|\|topRankingClosed\)\{setLoading\(false\);return\}/)
 assert.match(p,/participants=\{vueltaRows\}/);assert.match(p,/if\(!showingPreview\|\|!user\?\.authUserId\)/);assert.match(p,/select\('id,nombre,apellido,foto'\)/);assert.match(p,/profileMap\.has\(String\(r\.alumno_id\)\)/);const view=readFileSync('src/features/la-vuelta/LaVueltaPreview.jsx','utf8');assert.match(view,/<JourneyMap/);assert.match(view,/<VueltaRewardLine/);assert.match(view,/<VueltaCommunity/);assert.match(view,/<PersonalDistance viewer=\{viewer\} profileId=\{profileId\}/);assert.match(view,/showHistory && <VueltaHistory/);assert.match(s,/\.eq\('alumno_id',profileId\)/)
 assert.match(s,/Recorrido gráfico simbólico, no representa calles ni ubicaciones GPS/)
 assert.match(v,/Metas Punta Rollers en Calle/);assert.match(v,/No otorgan premios/);assert.doesNotMatch(v,/Ruta de premios|Revelar hito/)
})

test('class-sized roster gets one readable callout per member; precise distance positions are never moved',()=>{
 const roster=Array.from({length:16},(_,i)=>({alumnoId:String(i),name:'Persona '+i,km:i===15?190:1+i/4}))
 const scale=routeScale(roster),layout=routeCallouts(roster,scale,true)
 assert.equal(layout.markers.length,16)
 const compact=routeCallouts(roster,scale);assert.ok(compact.markers.length<16);assert.equal(compact.markers.flatMap(m=>m.group).length,16)
 assert.ok(layout.markers.every(m=>m.group.length===1&&m.actual===m.group[0].km/scale))
 for(const side of [0,1]){
  const lane=layout.markers.filter(m=>m.side===side).sort((a,b)=>a.display-b.display)
  for(let i=1;i<lane.length;i++)assert.ok((lane[i].display-lane[i-1].display)*layout.plotHeight>=71.99)
  assert.ok(lane.every(m=>m.display>=0&&m.display<=1))
 }
 assert.equal(routeColor(0),'#ff3f1c');assert.equal(routeColor(1),'#00c8ff')
})

test('ranking route and badges use pre-rendered art and avoid complex composited scrolling surfaces',()=>{
 const s=readFileSync('src/features/la-vuelta/RankingExperience.jsx','utf8')
 const goals=readFileSync('src/features/la-vuelta/VueltaRewardLine.jsx','utf8')
 const css=readFileSync('src/features/la-vuelta/rankingExperience.css','utf8')
 const global=readFileSync('src/styles/editorial-2027.css','utf8')
 assert.match(s,/\/ranking-2027\/relief\.webp/)
 assert.doesNotMatch(s,/clipPath|rk27-ribbon-motion|length:155/)
 assert.match(s,/bottom:Number\(r.km\)\/scale\*100/)
 assert.match(goals,/\/ranking-2027\/badge-/)
 assert.match(goals,/strokeDasharray=\{/)
 assert.match(css,/contain:none;isolation:auto/)
 assert.match(global,/background:#1b201a!important;backdrop-filter:none!important/)
 for(const name of ['relief','badge-0','badge-1','badge-2']){
  const buf=readFileSync('public/ranking-2027/'+name+'.webp')
  assert.equal(buf.toString('ascii',8,12),'WEBP')
 }
})

test('monthly community targets are 400, 800 and 1200 km and final level also needs 25 contributors',()=>{
 const preview=readFileSync('src/features/la-vuelta/LaVueltaPreview.jsx','utf8'), rewards=readFileSync('src/features/la-vuelta/VueltaRewardLine.jsx','utf8')
 assert.match(preview,/const GOAL = 1200/);assert.match(preview,/const COMMUNITY_GOAL = 25/);assert.match(preview,/const MILESTONES = \[400, 800, GOAL\]/)
 assert.match(preview,/<JourneyMap roster=\{roster\} km=\{km\} goal=\{GOAL\} countGoal=\{COMMUNITY_GOAL\}/)
 assert.match(preview,/<VueltaRewardLine km=\{km\} milestones=\{MILESTONES\} people=\{roster.length\} countGoal=\{COMMUNITY_GOAL\}/)
 assert.match(rewards,/open:km>=m&&\(i!==2\|\|people>=countGoal\)/);assert.match(rewards,/No otorgan premios/)
})
