import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {isOwner2027Layout} from '../src/lib/owner2027.js'
import {isPrGoOwnerCandidate,confirmPrGoLaunchOwner} from '../src/lib/prGoLaunchAccess.js'
const query = (s='')=>new URLSearchParams(s)
const read = p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('owner defaults to 2027 without a query and retains explicit classic recovery',()=>{
  for(const q of ['', 'vista=verano-2027','vista=la-vuelta','editar=1','rclips=1']) assert.equal(isOwner2027Layout(true,query(q)),true)
  assert.equal(isOwner2027Layout(true,query('vista=clasica')),false)
})
test('students, other admins, unsigned and unconfirmed accounts cannot opt into 2027 via query',()=>{
  for(const verified of [false,null,undefined,1,'true']) for(const q of ['', 'vista=verano-2027','vista=la-vuelta','vista=clasica','rclips=1']) assert.equal(isOwner2027Layout(verified,query(q)),false)
  for(const user of [null,{id:'other-student',role:'alumno',authUserId:'student'},{id:'other-admin',role:'admin',authUserId:'other'},{id:'admin-claudio',role:'admin'}]) assert.equal(isPrGoOwnerCandidate(user),false)
})
test('canonical owner still requires verified server response, failures fall back to classic',async()=>{
  const ctx={authId:'owner',getSession:async()=>({data:{session:{user:{id:'owner'},access_token:'test'}}})}
  for(const response of [{ok:false,status:403},{ok:false,status:503},{ok:true,json:async()=>({allowed:false})}]) assert.equal(isOwner2027Layout(await confirmPrGoLaunchOwner({...ctx,request:async()=>response}),query()),false)
  assert.equal(isOwner2027Layout(await confirmPrGoLaunchOwner({...ctx,request:async()=>({ok:true,json:async()=>({allowed:true})})}),query()),true)
})
test('all three routes share the owner-only selector and no visible simulated posts or km remain',()=>{
  const feed = read('src/pages/Activity.jsx'), profile=read('src/pages/Profile2026.jsx'), ranking=read('src/pages/PublicWeeklyRanking.jsx')
  assert.match(feed,/summerOwner = usePrGoLaunchOwner\(user, true\)/)
  assert.match(feed,/summerView = isOwner2027Layout\(summerOwner, summerParams\)/)
  assert.match(profile,/summerOwner=usePrGoLaunchOwner\(user,true\)/)
  assert.match(profile,/summerView=isOwner2027Layout\(summerOwner,new URLSearchParams\(location.search\)\)/)
  assert.match(ranking,/showPreviewButton = usePrGoLaunchOwner\(user,true\)/)
  assert.match(ranking,/showingPreview = isOwner2027Layout\(showPreviewButton,params\)/)
  assert.doesNotMatch(read('src/components/RollerFeedSummer2027.jsx'),/DemoSignals|DemoPosts|Claudinio conquistó/)
  assert.doesNotMatch(read('src/components/profile/ProfileSummer2027.jsx'),/setExample|PRUEBA · SIN PUBLICAR/)
  assert.match(read('src/components/profile/ProfileSummer2027.jsx'),/<SocialProfileGallery\/>/)
  assert.doesNotMatch(read('src/features/la-vuelta/LaVueltaPreview.jsx'),/DEMO_TOTAL|Simular salida|setMode\('demo'\)/)
})
test('seasonal chrome switches only for verified owner and retains family access',()=>{
  const layout=read('src/layouts/AppLayout.jsx')
  assert.match(layout,/owner2027=usePrGoLaunchOwner\(user,true\)/)
  assert.match(layout,/summer2027=isOwner2027Layout\(owner2027,new URLSearchParams\(location.search\)\)/)
  assert.match(layout,/<Header summer2027=\{summer2027\}/)
  assert.match(layout,/<BottomNav summer2027=\{summer2027\}/)
  assert.match(read('src/components/Header.jsx'),/christmasNav = decemberNav && !summer2027/)
  assert.match(read('src/components/Header.jsx'),/Abrir acceso familiar PR Kids/)
  assert.match(read('src/components/BottomNav.jsx'),/christmasNav=decemberNav&&!summer2027/)
})
