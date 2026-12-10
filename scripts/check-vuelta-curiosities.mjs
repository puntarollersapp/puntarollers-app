import test from 'node:test'
import assert from 'node:assert/strict'
import {DISTANCES,FACT_EDITIONS,factPicks} from '../src/features/la-vuelta/curiosities.mjs'

test('144 km: correct walking time, scale of the body, and distance benchmark',()=>{
  const [where,walk,body]=factPicks(144)
  assert.equal(where.id,'karman')
  assert.equal(where.title,'Hasta el borde del espacio')
  assert.match(where.detail,/100 km de altura/)
  assert.match(where.detail,/1,44/)
  assert.equal(walk.title,'28 h 48 min')
  assert.equal(body.title,'19,2 mil millones')
})
test('one distinct reference per threshold and no duplicate fact in any set',()=>{
  assert.equal(new Set(DISTANCES.map(d=>d.id)).size,DISTANCES.length)
  assert.equal(new Set(DISTANCES.map(d=>d.km)).size,DISTANCES.length)
  const seen=new Set()
  for(let i=0;i<FACT_EDITIONS;i++){
    const ids=factPicks(144,i).map(x=>x.id)
    assert.equal(new Set(ids).size,3)
    seen.add(ids.join(','))
  }
  assert.equal(seen.size,FACT_EDITIONS)
})
test('honest empty and pre-threshold comparisons, plus above maximum',()=>{
  for(const v of [0,-1,NaN,Infinity])assert.deepEqual(factPicks(v),[])
  assert.match(factPicks(.1)[0].title,/230 m/)
  assert.equal(factPicks(8000)[0].id,'moon')
})
test('skin conversion uses area, water conversion uses volume',()=>{
  assert.match(factPicks(144,2)[2].detail,/1 m de ancho/)
  assert.match(factPicks(144,3)[2].detail,/144\.000 litros/)
})

