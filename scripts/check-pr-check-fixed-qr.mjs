import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readDisplayedQr, saveDisplayedQr, clearDisplayedQr, withQrDeadline } from '../src/lib/prCheckQrCache.js'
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
test('the cache expires and clears at logout',()=>{
  const s=storage()
  saveDisplayedQr('A',image,s,1000)
  assert.equal(readDisplayedQr('A',s,1000+12*3600*1000),'')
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
