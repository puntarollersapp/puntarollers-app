import assert from 'node:assert/strict'
import test from 'node:test'
import { ownerPreviewStatus } from '../api/la-vuelta-preview.js'

const authorization = 'Bearer test.test.test.fake.invalid-token'
const args = { method:'GET', authorization, apiKey:'test-key' }
const fake = (id) => async (url, options) => {
  assert.equal(url, 'https://ycgxnzeaihuwlwfwalom.supabase.co/auth/v1/user')
  assert.equal(options.headers.Authorization, authorization)
  assert.equal(options.cache,'no-store')
  return { ok:true, json:async()=>({id, user_metadata:{id:'admin-claudio', role:'admin'}}) }
}

test('only the verified, canonical owner can open the preview', async () => {
  assert.equal(await ownerPreviewStatus({...args,request:fake('94f2147b-9251-4e2a-abe5-41a6ca8c0b1b')}),200)
  assert.equal(await ownerPreviewStatus({...args,request:fake('not-the-owner')}),403)
})
test('missing session and wrong method are rejected without querying Auth', async () => {
  let called = false
  const request = async()=>{called=true}
  assert.equal(await ownerPreviewStatus({...args,authorization:null,request}),401)
  assert.equal(await ownerPreviewStatus({...args,method:'POST',request}),405)
  assert.equal(called,false)
})
test('expired session or unavailable Auth fail closed', async () => {
  assert.equal(await ownerPreviewStatus({...args,request:async()=>({ok:false,status:401})}),401)
  assert.equal(await ownerPreviewStatus({...args,request:async()=>{throw new Error('network')}}),503)
  assert.equal(await ownerPreviewStatus({...args,apiKey:''}),503)
})
