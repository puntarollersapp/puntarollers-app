import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {attendanceFeedback,prepareAttendanceAudio,playAttendanceSound} from '../src/lib/prCheckFeedback.js'
test('only confirmed attendance yields a success receipt; duplicates are distinct',()=>{
  assert.equal(attendanceFeedback(null),null)
  assert.equal(attendanceFeedback({student_name:'Alumno'}),null)
  assert.equal(attendanceFeedback({attendance_id:'a',student_name:'Alumno'}).title,'Asistencia registrada')
  assert.equal(attendanceFeedback({attendance_id:'a',already_registered:true}).title,'Asistencia ya registrada')
})
test('sound is optional and cannot interfere with attendance',()=>{
  assert.equal(prepareAttendanceAudio(null,null),null)
  assert.doesNotThrow(()=>playAttendanceSound(null,'success'))
  assert.doesNotThrow(()=>playAttendanceSound({state:'running',createOscillator(){throw Error('Audio bloqueado')}},'success'))
})
test('sound plays two notes only for confirmed new attendance and one for duplicate',()=>{
  let starts=0
  const param={setValueAtTime(){},exponentialRampToValueAtTime(){}}
  const context={state:'running',currentTime:0,createOscillator:()=>({frequency:param,connect(){},start(){starts++},stop(){}}),createGain:()=>({gain:param,connect(){}})}
  playAttendanceSound(context,'error');assert.equal(starts,0)
  playAttendanceSound(context,'success');assert.equal(starts,2)
  playAttendanceSound(context,'duplicate');assert.equal(starts,3)
})
test('QR view does not poll or subscribe to attendance; confirmation pauses reader until OK',()=>{
  const qr=readFileSync(new URL('../src/pages/PRCheckID.jsx',import.meta.url),'utf8')
  assert.doesNotMatch(qr,/setInterval|\.subscribe\(|visibilitychange|\.channel\(/)
  assert.match(qr,/onClick=\{refreshHistory\}/)
  const admin=readFileSync(new URL('../src/pages/PRCheckAdmin.jsx',import.meta.url),'utf8')
  assert.match(admin,/if\(!data\?\.attendance_id\)throw Error/)
  assert.match(admin,/showReceipt\(attendanceFeedback\(data\),token\)/)
  assert.match(admin,/receiptHold\.current=true/)
  assert.match(admin,/receiptHold\.current=false;setScanReceipt\(null\)/)
  assert.match(admin,/onClick=\{dismissReceipt\}/)
  assert.match(admin,/\|\|receiptHold\.current\|\|detecting\.current/)
})

test('credential view is isolated from general app polling while retaining required login and profile gate',()=>{
  const qr=readFileSync(new URL('../src/pages/PRCheckID.jsx',import.meta.url),'utf8')
  const routes=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8')
  const gate=readFileSync(new URL('../src/components/RequiredEmailGate.jsx',import.meta.url),'utf8')
  assert.doesNotMatch(qr,/import AppLayout/)
  assert.match(qr,/CredentialFrame/)
  assert.match(routes,/if\(location.pathname==='\/app\/qr-id'\)return <RequiredEmailGate>/)
  assert.match(routes,/<Route path="\/app\/qr-id" element=\{<PrivateRoute><PRCheckID/)
  assert.match(gate,/if\(qrOnly&&hasQrProfileCheck\(qrOwner\)\)return/)
  assert.match(gate,/data.complete&&!next.welcome_pending/)
})
