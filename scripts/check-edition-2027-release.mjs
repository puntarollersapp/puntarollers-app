import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {memberEdition2027,visualEditionStatus,EDITION_2027_START} from '../src/lib/edition2027Access.js'
import {isPrGoOwnerCandidate} from '../src/lib/prGoLaunchAccess.js'
const user={id:'student-qa',authUserId:'synthetic-auth',role:'alumno',accesoHabilitado:true}
const input={user,sessionAuthId:user.authUserId,loading:false,enabled:true,now:EDITION_2027_START}
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('release begins precisely at midnight Uruguay and flag fails closed',()=>{
 assert.equal(new Date(EDITION_2027_START).toISOString(),'2027-01-01T03:00:00.000Z')
 assert.equal(memberEdition2027({...input,now:EDITION_2027_START-1}),false)
 assert.equal(memberEdition2027(input),true)
 for(const enabled of [false,undefined,'1',null])assert.equal(memberEdition2027({...input,enabled}),false)
})
test('no cached/mismatched/blocked/family profile can opt into member edition',()=>{
 for(const overrides of [{loading:true},{sessionAuthId:null},{sessionAuthId:'previous-session'},{user:null},{user:{...user,accesoHabilitado:false}},{user:{...user,id:null}},{user:{...user,role:'familiar'}}])assert.equal(memberEdition2027({...input,...overrides}),false)
})
test('member visual release leaves owner authorization independent',()=>{
 const ctx={ownerStatus:'denied',ownerAuthId:null,user,memberActive:true}
 assert.deepEqual(visualEditionStatus(ctx),{status:'allowed',authId:user.authUserId})
 assert.equal(isPrGoOwnerCandidate(user),false)
 assert.deepEqual(visualEditionStatus({...ctx,memberActive:false}),{status:'denied',authId:null})
 const provider=read('src/lib/prGoLaunchOwner.js')
 assert.match(provider,/VITE_PR_EDITION_2027_PUBLIC === '1'/)
 assert.match(provider,/isPrGoOwnerCandidate\(user\) && authId && user.authUserId===authId && status==='allowed'/)
 assert.match(read('src/pages/PRGo.jsx'),/memberActive&&!owner&&params.get\('vista'\)==='lanzamiento'/)
 assert.match(read('src/pages/PRTesoreria.jsx'),/ownerPreview=usePrGoLaunchOwner\(user,true\)/)
 assert.match(read('src/pages/Activity.jsx'),/officialClips=\{summerOwner\}/)
 assert.match(read('src/components/OwnerQuickProfile.jsx'),/ownerPilot\?readPrGoActivities\(session.access_token\):Promise.resolve\(\[\]\)/)
 assert.match(read('src/components/profile/ProfileSummer2027.jsx'),/<PilotFrame authId=\{ownerPilot\?authId:null\}/)
 assert.match(read('src/components/OwnerQuickProfile.jsx'),/to!=='\/admin'\|\|\['admin','profesor'\].includes\(user\?\.role\)/)
})
