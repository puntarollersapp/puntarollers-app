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
test('three routes share the visual selector and no visible simulated posts or km remain',()=>{
  const feed = read('src/pages/Activity.jsx'), profile=read('src/pages/Profile2026.jsx'), ranking=read('src/pages/PublicWeeklyRanking.jsx')
  assert.match(feed,/summerOwner = usePrGoLaunchOwner\(user, true\)/)
  assert.match(feed,/summerView = isOwner2027Layout\(edition.status==='allowed', summerParams\)/)
  assert.match(profile,/summerOwner=useEdition2027\(\).status==='allowed'/)
  assert.match(profile,/summerView=isOwner2027Layout\(summerOwner,new URLSearchParams\(location.search\)\)/)
  assert.match(ranking,/showPreviewButton = useEdition2027\(\).status==='allowed'/)
  assert.match(ranking,/showingPreview = isOwner2027Layout\(showPreviewButton,params\)/)
  assert.doesNotMatch(read('src/components/RollerFeedSummer2027.jsx'),/DemoSignals|DemoPosts|Claudinio conquistó/)
  assert.doesNotMatch(read('src/components/profile/ProfileSummer2027.jsx'),/setExample|PRUEBA · SIN PUBLICAR/)
  assert.match(read('src/components/profile/ProfileSummer2027.jsx'),/<SocialProfileGallery compact\/>/)
  assert.doesNotMatch(read('src/features/la-vuelta/LaVueltaPreview.jsx'),/DEMO_TOTAL|Simular salida|setMode\('demo'\)/)
})
test('seasonal chrome switches only for verified owner and retains family access',()=>{
  const layout=read('src/layouts/AppLayout.jsx')
  assert.match(layout,/owner2027=\(useEdition2027\(\).status==='allowed'\)/)
  assert.match(layout,/summer2027=isOwner2027Layout\(owner2027,new URLSearchParams\(location.search\)\)/)
  assert.match(layout,/<Header summer2027=\{summer2027\}/)
  assert.match(layout,/<BottomNav summer2027=\{summer2027\}/)
  assert.match(read('src/components/Header.jsx'),/christmasNav = decemberNav && !summer2027/)
  assert.match(read('src/components/Header.jsx'),/Abrir acceso familiar PR Kids/)
  assert.match(read('src/components/BottomNav.jsx'),/christmasNav=decemberNav&&!summer2027/)
})

test('entry waits for server decision and never grants edition from cached profile',async()=>{
  const {editionGate,isCachedOwnerCandidate,isEdition2027Route}=await import('../src/lib/owner2027.js')
  assert.equal(editionGate({editionRoute:true,classic:false,loading:false,status:'checking'}),'checking')
  assert.equal(editionGate({editionRoute:true,classic:false,loading:true,cachedOwner:true,status:'denied'}),'checking')
  assert.equal(editionGate({editionRoute:true,classic:false,loading:false,cachedOwner:true,status:'denied'}),'normal')
  assert.equal(editionGate({editionRoute:true,classic:false,status:'unavailable'}),'unavailable')
  assert.equal(editionGate({editionRoute:true,classic:true,status:'unavailable'}),'normal')
  assert.equal(editionGate({editionRoute:false,classic:false,status:'checking'}),'normal')
  assert.equal(isCachedOwnerCandidate({getItem:()=>JSON.stringify({id:'admin-claudio',role:'admin'})}),true)
  assert.equal(isCachedOwnerCandidate({getItem:()=>null}),false)
  for(const path of ['/app','/app/perfil','/app/actividad','/app/tareas','/admin','/admin/tesoreria','/tesoreria','/ranking-semanal','/pr-awards']) assert.equal(isEdition2027Route(path),true)
  for(const path of ['/','/login','/kids','/inscripciones-2027','/rollerfeed']) assert.equal(isEdition2027Route(path),false)
  const app=read('src/App.jsx'),owner=read('src/lib/prGoLaunchOwner.js')
  assert.match(app,/<AuthProvider><PrGoLaunchOwnerProvider>/)
  assert.match(app,/if\(gate==='checking'\) return <Edition2027Loading\/>/)
  assert.match(app,/root\.classList\.toggle\('pr-edition-2027',active\)/)
  assert.match(owner,/status==='allowed'/)
})
test('verification delay or service failure does not silently activate a stale account',async()=>{
  const {readPrGoLaunchOwnerStatus}=await import('../src/lib/prGoLaunchAccess.js')
  const ctx={authId:'owner',getSession:async()=>({data:{session:{user:{id:'owner'},access_token:'test'}}})}
  assert.equal(await readPrGoLaunchOwnerStatus({...ctx,request:async()=>({ok:false,status:503})}),'unavailable')
  assert.equal(await readPrGoLaunchOwnerStatus({...ctx,request:async()=>({ok:false,status:403})}),'denied')
  assert.equal(await readPrGoLaunchOwnerStatus({...ctx,request:async()=>({ok:true,json:async()=>({allowed:true})})}),'allowed')
  assert.equal(await readPrGoLaunchOwnerStatus({...ctx,getSession:async()=>({data:{session:{user:{id:'other'},access_token:'test'}}}),request:()=>assert.fail('stale owner session')}),'denied')
})
test('2027 nav keeps equal feed and tasks halves; private PR GO remains independently authorized',()=>{
  const nav=read('src/components/BottomNav.jsx'),header=read('src/components/Header.jsx'),app=read('src/App.jsx'),css=read('src/styles/edition-2027.css')
  assert.match(nav,/summer2027\?\{path:PR_GO_LAUNCH_PATH,label:'PR GO'/)
  assert.match(nav,/\{path:'\/pr-awards',label:'PR Awards'/)
  assert.match(nav,/if\(summer2027&&!desktop\)return <SummerNavigation/)
  assert.match(nav,/pr27-nav-half pr27-nav-feed" to="\/app\/actividad"/)
  assert.match(nav,/pr27-nav-half pr27-nav-tasks" to="\/app\/tareas"/)
  assert.match(header,/if\(summer2027\) return <OwnerHeader2027/);assert.match(read("src/components/OwnerHeader2027.jsx"),/aria-label="Abrir Tu Taller"/)
  assert.match(app,/<Route path="\/pr-awards" element=\{<PRAwards\/>\}/)
  assert.match(css,/grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/)
})
test('palette builds scoped overrides without modifying unscoped rules',async()=>{
  const postcss=(await import('postcss')).default
  const plugin=(await import('./postcss-edition-2027.mjs')).default
  const original='.brand { background-color: rgb(255 0 85 / .5); color:#BEFF37 } .warning {color:#ef4444} .panel {background:#191A20}'
  const transformed=await postcss([plugin()]).process(original,{from:'/tmp/project/src/index.css'})
  assert.match(transformed.css,/\.brand \{ background-color: rgb\(255 0 85 \/ .5\); color:#BEFF37 \}/)
  assert.match(transformed.css,/:where\(html\.pr-edition-2027\[data-pr-edition-scope="platform"\]\) \.brand/)
  assert.match(transformed.css,/rgb\(82 99 24 \/ .5\)/)
  assert.match(transformed.css,/color:#dfff00/)
  assert.match(transformed.css,/background:#20251e/)
  assert.doesNotMatch(transformed.css,/platform"\]\) \.warning/)
  const approved=await postcss([plugin()]).process(original,{from:'/tmp/project/src/profile-summer-2027.css'})
  assert.equal(approved.css,original)
})
test('production Vite pipeline includes the scoped palette plugin',()=>{
  const vite=read('vite.config.js')
  assert.match(vite,/import edition2027 from '.\/scripts\/postcss-edition-2027.mjs'/)
  assert.match(vite,/scopedRollerMap, edition2027\(\)/)
})

test('holographic entry runs once per document only after the verified owner decision',()=>{
 const app=read('src/App.jsx'),loader=read('src/components/Edition2027Loading.jsx'),welcome=read('src/components/EditionWelcome2027.jsx'),layout=read('src/layouts/AppLayout.jsx')
 assert.match(app,/ownerEntry=\(editionRoute\|\|isEntry\)&&!classic&&status==='allowed'/)
 assert.match(app,/ownerIntro=ownerEntry&&!loading&&!ownerIntroDone/)
 assert.match(app,/return !ownerEntry && isEntry && \(loading \|\| holdIntro\) \? <LoadingScreen/)
 assert.match(app,/if\(ownerIntro\)return <Edition2027Loading verified\/>/)
 assert.match(app,/setTimeout\(\(\)=>setOwnerIntroDone\(true\)/)
 assert.match(loader,/if\(!verified\) return/)
 assert.match(loader,/\/pr-app-icons-2027\/icon-512.png/)
 assert.match(layout,/!checkingAccess&&!accessBlocked&&!transitionStudent&&summer2027&&<OptionalExperienceBoundary><EditionWelcome2027/)
 assert.match(welcome,/pr-edition-2027-welcome-v4/)
 assert.match(welcome,/localStorage\.setItem\(editionKey\(id\),'1'\)/)
 assert.match(welcome,/Bienvenido a 2027/)
 assert.match(welcome,/siguen en desarrollo/)
 assert.doesNotMatch(welcome,/recompensas del grupo|pr27-welcome-year/)
 assert.match(read('src/components/seal-entry-edition-2027.css'),/prism-field\.webp/)
 assert.doesNotMatch(read('src/styles/editorial-2027.css'),/\.pr27-welcome-scene\s*\{/)
})
