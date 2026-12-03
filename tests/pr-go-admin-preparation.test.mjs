import test from 'node:test'
import assert from 'node:assert/strict'
import {preparationGuide} from '../src/pages/pr-go-setup-guide.mjs'
import {diagnosticError,diagnosticRequest,runDiagnosticChecks,validReadiness} from '../src/pages/pr-go-diagnostic.mjs'

const row=(kind,id)=>({kind,id,entry:{id,status:'draft'}})
function draft() {
  return {rows:[
    ...Array.from({length:50},(_,i)=>row('item','IT-'+String(i+1).padStart(3,'0'))),
    ...Array.from({length:17},(_,i)=>row('product','STORE-2027-'+String(i+1).padStart(3,'0'))),
  ],back:{id:'PR-ITEMS-BACK'}}
}
test('known empty counts differ from unavailable or structurally invalid data',()=>{
  assert.equal(preparationGuide(null).next,'connection')
  assert.equal(preparationGuide(null).steps[1].value,null)
  const catalog=draft(), plan=preparationGuide(catalog)
  assert.equal(plan.steps[1].value,0)
  assert.equal(plan.next,'items')
  catalog.rows[2]=catalog.rows[1]
  assert.equal(preparationGuide(catalog).next,'connection')
  assert.equal(preparationGuide(catalog).steps[1].value,null)
})
test('next task uses only observed records; image names and presence checks never imply publication',()=>{
  const catalog=draft()
  for(const row of catalog.rows.filter(r=>r.kind==='item')) Object.assign(row.entry,{imageKey:'fixture'})
  assert.equal(preparationGuide(catalog).steps[1].value,50)
  catalog.back.imageKey='fixture'
  assert.equal(preparationGuide(catalog).next,'planning')
  for(const row of catalog.rows.filter(r=>r.kind==='item'))Object.assign(row.entry,{
    location:{lat:0,lon:0}, locationSafetyConfirmed:true, referenceImageKey:'fixture', hint:'Prueba',
  })
  assert.equal(preparationGuide(catalog).next,'store')
  for(const row of catalog.rows.filter(r=>r.kind==='product'))Object.assign(row.entry,{imageKey:'fixture',stock:1,costUyu:0})
  assert.equal(preparationGuide(catalog).next,'backup')
  assert.ok(catalog.rows.every(r=>r.entry.status==='draft'))
})
test('failed session does not fan out to other endpoints and technical errors are not exported',async()=>{
  let requests=0
  const done=await runDiagnosticChecks({
    session:async()=>{throw new Error('login_required')},
    checks:[()=>requests++,()=>requests++],
  })
  assert.equal(done,false)
  assert.equal(requests,0)
  assert.match(diagnosticError(Object.assign(Error('private response'),{status:403})),/administradora/)
  assert.doesNotMatch(diagnosticError(Error('https://private.local?token=secret')),/private|secret/)
})
test('runs at most two diagnostic reads concurrently and stops scheduling on abort',async()=>{
  const controller=new AbortController()
  let inFlight=0,maximum=0,starts=0
  const checks=Array.from({length:5},()=>async catalog=>{
    assert.equal(catalog,'verified')
    starts++;maximum=Math.max(maximum,++inFlight)
    if(starts===2)controller.abort()
    await Promise.resolve();inFlight--
  })
  assert.equal(await runDiagnosticChecks({session:async()=>'verified',checks,signal:controller.signal}),false)
  assert.equal(maximum,2)
  assert.equal(starts,2)
})
test('timeout or cancellation stops waiting and propagates signal to transport',async()=>{
  let observed
  const never=(_path,_body,{signal})=>{observed=signal;return new Promise(()=>{})}
  await assert.rejects(diagnosticRequest(never,'/summary',{},null,8),{name:'TimeoutError'})
  assert.equal(observed.aborted,true)
  const parent=new AbortController()
  const waiting=diagnosticRequest(never,'/summary',{},parent.signal,1000)
  await Promise.resolve()
  parent.abort()
  await assert.rejects(waiting,{name:'AbortError'})
  assert.equal(observed.aborted,true)
})
test('invalid readiness rows cannot crash the checklist renderer',()=>{
  const yes={total:1,ready:0,records:[{id:'IT-001',ready:false,missing:['front']}]}
  assert.equal(validReadiness({issues:[],items:yes,products:yes}),true)
  assert.equal(validReadiness({issues:[],items:{...yes,records:[null]},products:yes}),false)
  assert.equal(validReadiness({issues:[],items:{...yes,ready:2},products:yes}),false)
})
