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
 assert.match(read('src/pages/PRGo.jsx'),/if\(memberActive\|\|owner\)return <PRGoMemberView/)
 assert.match(read('src/pages/PRGo.jsx'),/if\(params.get\('vista'\)==='lanzamiento'\)return <AppLayout/)
 assert.match(read('src/pages/PRGoLaunch.jsx'),/No asignado aún/)
 assert.match(read('src/pages/PRTesoreria.jsx'),/ownerPreview=usePrGoLaunchOwner\(user,true\)/)
 assert.match(read('src/pages/Activity.jsx'),/officialClips=\{summerOwner\}/)
 assert.match(read('src/components/OwnerQuickProfile.jsx'),/ownerPilot\?readPrGoActivities\(session.access_token\):Promise.resolve\(\[\]\)/)
 assert.match(read('src/components/profile/ProfileSummer2027.jsx'),/<PilotFrame authId=\{ownerPilot\?authId:null\}/)
 assert.match(read('src/components/OwnerQuickProfile.jsx'),/to!=='\/admin'\|\|\['admin','profesor'\].includes\(user\?\.role\)/)
})

import {memberStandings,projectMemberStandings} from '../api/pr-go-member-standings.js'
const testStandings={
 schema:1,teamMeters:{blue:100,green:200,pink:0},teamTrainingMeters:{blue:150,green:210,pink:0},
 me:{teamId:null,savedOutings:0,privateMeters:0,sharedMeters:0,privateHistory:['private']},
 standings:[{name:'private',id:'private',photo:'private'}],
 zones:[{id:'dedos',owner:{id:'private',name:'private',photo:'private',teamId:'blue'},ownOutingId:'private',coordinates:[1,2]}]
}
test('official web view does not create a gym and only returns own metrics plus aggregate teams',()=>{
 const value=projectMemberStandings(testStandings)
 assert.equal(value.me.teamId,null)
 assert.deepEqual(value.standings,[])
 assert.deepEqual(value.zones,[{id:'dedos',owner:{teamId:'blue'}}])
 assert.ok(!JSON.stringify(value).includes('private\\"'))
 assert.equal(projectMemberStandings({...testStandings,me:{...testStandings.me,teamId:'pink'}}).me.teamId,'pink')
 assert.throws(()=>projectMemberStandings({...testStandings,me:{...testStandings.me,teamId:'unexpected'}}))
})
test('member standings respects release gate and server-authorized official read; no game writes',async()=>{
 const token='Bearer '+'a'.repeat(80)
 const calls=[]
 const request=async(url,opts)=>{calls.push([url,opts]);return {ok:true,status:200,json:async()=>testStandings}}
 const args={method:'GET',authorization:token,apiKey:'public-test',request,publicEnabled:true,now:EDITION_2027_START,ownerCheck:async()=>403}
 const before=await memberStandings({...args,now:EDITION_2027_START-1})
 assert.equal(before.status,403);assert.equal(calls.length,0)
 assert.equal((await memberStandings({...args,publicEnabled:false})).status,403)
 assert.equal((await memberStandings({...args,method:'POST'})).status,405)
 assert.equal((await memberStandings({...args,authorization:''})).status,401)
 assert.equal(calls.length,0)
 const result=await memberStandings(args)
 assert.equal(result.status,200);assert.equal(result.data.me.teamId,null);assert.equal(calls.length,1)
 assert.match(calls[0][0],/ycgxnzeaihuwlwfwalom\.supabase\.co\/functions\/v1\/prgo-private\/api\/standings$/)
 assert.deepEqual(JSON.parse(calls[0][1].body),{token:token.slice(7)})
 const denied=await memberStandings({...args,request:async()=>({ok:false,status:403})})
 assert.equal(denied.status,403);assert.equal(denied.data,undefined)
 assert.equal((await memberStandings({...args,publicEnabled:false,ownerCheck:async()=>200})).status,200)
})
