import {test} from 'node:test'
import assert from 'node:assert/strict'
import {classifyPresence,visiblePresenceMode,noticeAcknowledged,presenceNoticeKey,isMissingPresenceRPC,LIVE_PRESENCE_ENABLED} from '../src/lib/prLivePresence.js'

test('PR NEXT is based on the active interface rather than device or viewport',()=>{
 assert.equal(classifyPresence({desktop:true,platform:'MacIntel'}),'pr_next')
 assert.equal(classifyPresence({desktop:false,platform:'MacIntel'}),'desktop_classic')
 assert.equal(classifyPresence({desktop:false,platform:'Win32'}),'desktop_classic')
 assert.equal(classifyPresence({desktop:false,platform:'Linux x86_64'}),'desktop_classic')
})
test('mobile, tablet and unknown platforms do not become desktop premium',()=>{
 assert.equal(classifyPresence({platform:'MacIntel',touchPoints:5}),'mobile')
 assert.equal(classifyPresence({userAgent:'Mozilla Android',platform:'Linux armv8l'}),'mobile')
 assert.equal(classifyPresence({mobileHint:true}),'mobile')
 assert.equal(classifyPresence({platform:'iPhone'}),'mobile')
 assert.equal(classifyPresence({}),null)
})
test('only online profiles with recognized categories display a device badge',()=>{
 for(const mode of ['mobile','desktop_classic','pr_next']){
  assert.equal(visiblePresenceMode({is_online:true,connection_mode:mode}),mode)
  assert.equal(visiblePresenceMode({is_online:false,connection_mode:mode}),null)
 }
 assert.equal(visiblePresenceMode({is_online:true,connection_mode:'unknown'}),null)
 assert.equal(visiblePresenceMode({is_online:true}),null)
})
test('disclosure state is scoped to the current profile and fails closed',()=>{
 const storage={getItem:key=>key===presenceNoticeKey('fixture-a')?'yes':null}
 assert.equal(noticeAcknowledged('fixture-a',storage),true)
 assert.equal(noticeAcknowledged('fixture-b',storage),false)
 assert.equal(noticeAcknowledged('',storage),false)
 assert.equal(noticeAcknowledged('fixture-a',{getItem(){throw new Error('denied')}}),false)
})
test('legacy fallback is limited to unavailable RPCs; feature is off by default',()=>{
 assert.equal(isMissingPresenceRPC({code:'PGRST202'}),true)
 assert.equal(isMissingPresenceRPC({code:'42883'}),true)
 assert.equal(isMissingPresenceRPC({code:'42501'}),false)
 assert.equal(LIVE_PRESENCE_ENABLED,false)
})
