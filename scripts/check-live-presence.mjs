import {test} from 'node:test'
import assert from 'node:assert/strict'
import {classifyPresence,visiblePresenceMode,visiblePresenceModes,canSendPresence,isMissingPresenceRPC,LIVE_PRESENCE_ENABLED} from '../src/lib/prLivePresence.js'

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
test('current and latest same-day categories remain distinct',()=>{
 for(const mode of ['mobile','desktop_classic','pr_next']){
  assert.equal(visiblePresenceMode({is_online:true,connection_mode:mode}),mode)
  assert.equal(visiblePresenceMode({is_online:false,connection_mode:mode}),null)
  assert.equal(visiblePresenceMode({is_online:false,last_connection_mode:mode}),mode)
  assert.equal(visiblePresenceMode({is_online:true,last_connection_mode:mode}),null)
 }
 assert.equal(visiblePresenceMode({is_online:true,connection_mode:'unknown'}),null)
 assert.equal(visiblePresenceMode({is_online:false,last_connection_mode:'unknown'}),null)
})
test('visible recognized browsers do not need focus or acknowledgement; hidden tabs never send',()=>{
 assert.equal(canSendPresence({visibilityState:'visible',device:'mobile',focused:false}),true)
 assert.equal(canSendPresence({visibilityState:'visible',device:'desktop_classic',focused:false}),true)
 assert.equal(canSendPresence({visibilityState:'visible',device:'desktop_classic',focused:true}),true)
 assert.equal(canSendPresence({visibilityState:'hidden',device:'mobile',focused:true}),false)
 assert.equal(canSendPresence({visibilityState:'hidden',device:'desktop_classic',focused:true}),false)
 assert.equal(canSendPresence({visibilityState:'visible',device:null,focused:false}),false)
})
test('legacy fallback is limited to unavailable RPCs; feature is off by default',()=>{
 assert.equal(isMissingPresenceRPC({code:'PGRST202'}),true)
 assert.equal(isMissingPresenceRPC({code:'42883'}),true)
 assert.equal(isMissingPresenceRPC({code:'42501'}),false)
 assert.equal(LIVE_PRESENCE_ENABLED,false)
})

test('shared concurrent modes are not overwritten by the viewing device',()=>{
 assert.deepEqual(visiblePresenceModes({is_online:true,connection_mode:'mobile',connection_modes:['mobile','pr_next']}),['mobile','pr_next'])
 assert.deepEqual(visiblePresenceModes({is_online:true,connection_modes:['unknown','mobile','mobile']}),['mobile'])
 assert.deepEqual(visiblePresenceModes({is_online:false,last_connection_mode:'pr_next',connection_modes:['mobile','pr_next']}),['pr_next'])
 assert.deepEqual(visiblePresenceModes({is_online:true,connection_mode:'desktop_classic'}),['desktop_classic'])
 assert.deepEqual(visiblePresenceModes({is_online:true,connection_modes:[]}),[])
})
