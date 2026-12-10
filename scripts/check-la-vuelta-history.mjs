import test from 'node:test'
import assert from 'node:assert/strict'
import { serveLaVueltaHistory } from '../api/la-vuelta-history.js'

function res() {
  return {
    headers:{}, setHeader(k,v){ this.headers[k]=v },
    status(code){ this.code=code;return this },
    json(body){ this.body=body;return this },
  }
}

test('private history denies non-owner access without returning any totals',async()=>{
  for(const status of [401,403,405,503]) {
    const reply=res()
    await serveLaVueltaHistory({method:'GET',headers:{}},reply,async()=>status)
    assert.equal(reply.code,status)
    assert.equal(reply.body.months,undefined)
    assert.equal(reply.headers.Vary,'Authorization')
  }
})

test('owner gets only post-sync months; first and current months are partial',async()=>{
  const reply=res()
  await serveLaVueltaHistory({method:'GET',headers:{authorization:'Bearer test'}},reply,async ({authorization})=>{
    assert.equal(authorization,'Bearer test')
    return 200
  })
  assert.equal(reply.code,200)
  const {months,source,asOf,from}=reply.body
  assert.equal(source,'strava')
  assert.equal(asOf,'2026-12-10')
  assert.equal(from,'2026-07-23')
  assert.equal(months.length,6)
  assert.deepEqual(months[0],{month:'2026-07',metres:478731,partial:true})
  assert.deepEqual(months.at(-1),{month:'2026-12',metres:175890,partial:true})
  assert.equal(months.filter(m=>m.partial).length,2)
  assert.ok(months.every(m=>Object.keys(m).length===3&&m.metres>0))
  assert.deepEqual(months.map(m=>m.month),Array.from({length:6},(_,i)=>new Date(Date.UTC(2026,6+i,1)).toISOString().slice(0,7)))
})
