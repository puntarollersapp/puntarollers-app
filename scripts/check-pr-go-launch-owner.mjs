import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isPrGoOwnerCandidate, confirmPrGoLaunchOwner, PR_GO_LAUNCH_PATH } from '../src/lib/prGoLaunchAccess.js'
import { ownerPreviewStatus } from '../api/la-vuelta-preview.js'

test('only the designated linked admin qualifies for a menu check', () => {
  assert.equal(isPrGoOwnerCandidate(null), false)
  assert.equal(isPrGoOwnerCandidate({id:'another-admin',role:'admin',authUserId:'other'}), false)
  assert.equal(isPrGoOwnerCandidate({id:'admin-claudio',role:'alumno',authUserId:'other'}), false)
  assert.equal(isPrGoOwnerCandidate({id:'admin-claudio',role:'admin'}), false)
  assert.equal(isPrGoOwnerCandidate({id:'admin-claudio',role:'admin',authUserId:'owner'}), true)
  assert.equal(PR_GO_LAUNCH_PATH, '/app/pr-go?vista=lanzamiento')
})

test('a stale profile/session mismatch never reaches the authorization endpoint', async () => {
  const allowed = await confirmPrGoLaunchOwner({
    authId:'owner',
    getSession: async () => ({ data:{session:{access_token:'token',user:{id:'other'}}} }),
    request: () => assert.fail('should not call endpoint'),
  })
  assert.equal(allowed, false)
})

test('a matching session still needs the server owner authorization', async () => {
  const opts={authId:'owner', getSession:async()=>({data:{session:{access_token:'token',user:{id:'owner'}}}})}
  assert.equal(await confirmPrGoLaunchOwner({...opts,request:async()=>({ok:false,status:403})}),false)
  assert.equal(await confirmPrGoLaunchOwner({...opts,request:async()=>({ok:true,json:async()=>({allowed:false})})}),false)
  assert.equal(await confirmPrGoLaunchOwner({...opts,request:async(path, req)=>{
    assert.equal(path,'/api/pr-go-launch-preview')
    assert.equal(req.headers.Authorization,'Bearer token')
    return {ok:true,json:async()=>({allowed:true})}
  }}),true)
  const signal=AbortSignal.abort()
  assert.equal(await confirmPrGoLaunchOwner({...opts,signal,request:()=>assert.fail('no request after abort')}),false)
})

test('server rejects anonymous traffic and non-owner administrators', async () => {
  const defaults={method:'GET',apiKey:'public-key'}
  assert.equal(await ownerPreviewStatus(defaults),401)
  assert.equal(await ownerPreviewStatus({...defaults,authorization:'Bearer '+'a'.repeat(20),request:async()=>({ok:true,json:async()=>({id:'different-auth-uuid',role:'admin'})})}),403)
})
