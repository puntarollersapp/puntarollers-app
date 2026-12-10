import test from 'node:test'
import assert from 'node:assert/strict'
import { ROUTE_COMPARISONS, curiosityMetrics, walkingTime } from '../src/features/la-vuelta/curiosities.mjs'
test('144 km: compares to the verified 138 km to Montevideo', ()=>{
 const m=curiosityMetrics(144)
 assert.equal(m.route.place,'Montevideo')
 assert.equal(m.route.km,138)
 assert.equal(m.lapCount,360)
 assert.equal(walkingTime(m.walkingMinutes),'28 h 48 min')
})
test('starts honestly at zero and sums sub-kilometre distances', ()=>{
 for(const v of [null,0,-1,Infinity,NaN]){const m=curiosityMetrics(v);assert.equal(m.km,0);assert.equal(m.route,null)}
 assert.equal(curiosityMetrics(.4).lapCount,1)
 assert.equal(walkingTime(curiosityMetrics(.01).walkingMinutes),'Menos de 1 min')
})
test('new fact at exact thresholds, positive remainder just before',()=>{
 assert.equal(curiosityMetrics(137.999).gap,.01)
 assert.equal(curiosityMetrics('138').route.place,'Montevideo')
 assert.equal(curiosityMetrics(220).route.place,'Chuy')
})
test('above the last road comparison, calculations keep working',()=>{
 const m=curiosityMetrics(1000)
 assert.equal(m.next,null)
 assert.equal(walkingTime(m.walkingMinutes),'200 h')
 assert.equal(m.lapCount,2500)
 assert.ok(ROUTE_COMPARISONS.length>=15)
 assert.deepEqual(ROUTE_COMPARISONS.map(r=>r.km),ROUTE_COMPARISONS.map(r=>r.km).sort((a,b)=>a-b))
})
