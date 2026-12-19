import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readDisplayedQr, saveDisplayedQr, clearDisplayedQr, getOrLoadDisplayedQr, hasQrProfileCheck, rememberQrProfileCheck, withQrDeadline } from '../src/lib/prCheckQrCache.js'
const image='data:image/png;base64,AAAA'
const storage=()=>{
  const m=new Map()
  return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}
}
test('reopening reads the same image with no network and only for its owner',()=>{
  const s=storage()
  saveDisplayedQr('A',image,s,1000)
  assert.equal(readDisplayedQr('A',s,2000),image)
  assert.equal(readDisplayedQr('B',s,2000),'')
  assert.equal(readDisplayedQr('',s,2000),'')
})
test('the same permanent QR survives the old deadline and clears at logout',()=>{
  const s=storage()
  saveDisplayedQr('A',image,s,1000)
  assert.equal(readDisplayedQr('A',s,1000+365*24*3600*1000),image)
  clearDisplayedQr(s)
  assert.equal(readDisplayedQr('A',s,2000),'')
})
test('a shared tab never returns the previous account image',()=>{
  const s=storage()
  saveDisplayedQr('A',image,s,1000)
  saveDisplayedQr('B','data:image/png;base64,BBBB',s,2000)
  assert.equal(readDisplayedQr('A',s,3000),'')
  assert.equal(readDisplayedQr('B',s,3000),'data:image/png;base64,BBBB')
})
test('browser storage being unavailable is harmless',()=>{
  const fail=()=>{ throw Error('Storage blocked') }
  const s={getItem:fail,setItem:fail,removeItem:fail}
  assert.doesNotThrow(()=>saveDisplayedQr('A',image,s))
  assert.equal(readDisplayedQr('A',s),'')
  assert.doesNotThrow(()=>clearDisplayedQr(s))
})
test('deadline aborts stalled requests and successful requests return normally',async()=>{
  assert.equal(await withQrDeadline(()=>Promise.resolve(image)),image)
  let signal
  await assert.rejects(withQrDeadline(s=>{signal=s;return new Promise(()=>{})},15),/no respondió/)
  assert.equal(signal.aborted,true)
})


test('an existing session QR is migrated without regenerating its image',()=>{
  const s=storage()
  s.setItem('pr-check:private-qr:1',JSON.stringify({owner:'A',image,until:1}))
  assert.equal(readDisplayedQr('B',s,200000),'')
  assert.equal(readDisplayedQr('A',s,200000),image)
  assert.equal(s.getItem('pr-check:private-qr:1'),undefined)
  assert.equal(readDisplayedQr('A',s,300000),image)
})
test('prefetch and QR opening share one fetch; reopening requires no request',async()=>{
  clearDisplayedQr()
  let calls=0, finish
  const load=()=>{calls++;return new Promise(resolve=>{finish=resolve})}
  const first=getOrLoadDisplayedQr('A',load)
  const second=getOrLoadDisplayedQr('A',load)
  assert.equal(first,second)
  await Promise.resolve()
  finish(image)
  assert.equal(await first,image)
  assert.equal(await getOrLoadDisplayedQr('A',load),image)
  assert.equal(calls,1)
  clearDisplayedQr()
})
test('a request finishing after logout never reinstates the old QR',async()=>{
  clearDisplayedQr()
  let finish
  const request=getOrLoadDisplayedQr('A',()=>new Promise(resolve=>{finish=resolve}))
  await Promise.resolve()
  clearDisplayedQr()
  finish(image)
  await assert.rejects(request,/sesión cambió/)
  assert.equal(readDisplayedQr('A'),'')
})
test('a slow previous-account request cannot overwrite the active account',async()=>{
  clearDisplayedQr()
  let finish
  const old=getOrLoadDisplayedQr('A',()=>new Promise(resolve=>{finish=resolve}))
  await Promise.resolve()
  const next='data:image/png;base64,BBBB'
  assert.equal(await getOrLoadDisplayedQr('B',()=>Promise.resolve(next)),next)
  finish(image)
  await assert.rejects(old,/sesión cambió/)
  assert.equal(readDisplayedQr('A'),'')
  assert.equal(readDisplayedQr('B'),next)
  clearDisplayedQr()
})

test('QR path reuses only a recent verified mandatory profile of the same account',()=>{
  clearDisplayedQr()
  assert.equal(hasQrProfileCheck('A',1000),false)
  rememberQrProfileCheck('A',true,1000)
  assert.equal(hasQrProfileCheck('A',2000),true)
  assert.equal(hasQrProfileCheck('B',2000),false)
  assert.equal(hasQrProfileCheck('A',1000+30*60*1000),false)
  rememberQrProfileCheck('A',false)
  assert.equal(hasQrProfileCheck('A',2000),false)
  rememberQrProfileCheck('A',true,1000)
  clearDisplayedQr()
  assert.equal(hasQrProfileCheck('A',2000),false)
})
