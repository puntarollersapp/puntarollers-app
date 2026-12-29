import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {MEMBER_DIRECTORY,memberDirectory,searchPR} from '../src/lib/prMascotSearch.js'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('natural-language lookup recognizes useful member intents',()=>{
 for(const [query,id] of [['¿Dónde está mi QR?','qr'],['¿Cómo roto mis ruedas?','workshop'],['Buscar mis tareas','tasks'],['Ver mi membresía','membership'],['Organizar una salida','community'],['Mis kilómetros','activity'],['PR GO','go']])assert.equal(searchPR(query)[0]?.id,id,query)
})
test('directory contains only known exact non-admin routes, with card and family permissions maintained',()=>{
 const app=read('src/App.jsx')
 for(const x of MEMBER_DIRECTORY){assert.ok(x.path.startsWith('/')&&!x.path.startsWith('//'));assert.doesNotMatch(x.path,/^\/(admin|tesoreria)(\/|$)/);assert.ok(app.includes('path="'+x.path.split(/[?#]/)[0]+'"'),x.path)}
 assert.ok(!memberDirectory().some(x=>['cards','family'].includes(x.feature)))
 assert.ok(memberDirectory({cards:true,family:true}).some(x=>x.id==='kids'))
 assert.ok(memberDirectory({cards:true,family:true}).some(x=>x.id==='collectibles'))
 for(const q of ['admin','panel de administrador','tesoreria','supabase','PR Control','administración'])assert.deepEqual(searchPR(q),[])
})
test('the private member guide uses existing owner verification and normal session gate',()=>{
 const page=read('src/pages/PRMascot.jsx'),app=read('src/App.jsx'),header=read('src/components/OwnerHeader2027.jsx')
 assert.match(page,/status!=='allowed'/);assert.match(page,/vista'\)==='clasica'/);assert.match(app,/<Route path="\/app\/rolli" element=\{<PrivateRoute><PRMascot\/>/)
 assert.match(header,/to=\{PR_MASCOT.path\}/);assert.ok(app.includes('path="/app/rollie"'))
 assert.doesNotMatch(page,/fetch\(|localStorage|sessionStorage|supabase/)
 assert.match(read('src/pages/pr-mascot.css'),/prefers-reduced-motion/)
})

test('practical guidance, direct destinations, and typo handling',async()=>{
 const {resolvePR,HELP_TOPICS}=await import('../src/lib/prMascotHelp.js')
 for(const [q,id,target] of [
  ['No me marca el dúo','duo','tasks'],['¿Cómo roto mis ruedas?','workshop','workshop'],['¿Cuánto pago?','membership','membership'],['Mis kilómetros','activity','activity'],['Organizar una salida','community','community'],['rolerfeed','feed','feed'],['membresiaa','membership','membership'],['PR MOVE','move','move'],['PR GO','go','go'],['Conectar Strava','strava','strava'],['Cambiar foto','editprofile','editprofile'],['pr card','pass','pass']
 ]){
  const result=resolvePR(q,{family:true,cards:true})
  assert.equal(result.help?.id,id,q);assert.equal(result.results[0]?.id,target,q)
  assert.equal(result.help.path,result.results[0].path)
 }
 for(const h of HELP_TOPICS)assert.ok(MEMBER_DIRECTORY.some(e=>e.id===h.routeId),h.id)
})
test('admin, other users credentials and gated family content cannot become assistant results',async()=>{
 const {resolvePR}=await import('../src/lib/prMascotHelp.js')
 for(const q of ['ADMIN','abrir panel de administrador','administradores','Tesorería','PR Control','base de datos','credenciales de otros','service role','supabase','sql']){
  const a=resolvePR(q,{family:true,cards:true});assert.deepEqual(a,{help:null,results:[],blocked:true},q)
 }
 for(const q of ['mis hijos','coleccionables']){
  const a=resolvePR(q);assert.ok(!a.help?.routeId||!['kids','collectibles'].includes(a.help.routeId))
  assert.ok(!a.results.some(x=>['kids','collectibles'].includes(x.id)))
 }
 assert.equal(resolvePR('mis hijos',{family:true}).help?.id,'kids')
 assert.equal(resolvePR('coleccionables',{cards:true}).help?.id,'collectibles')
 assert.deepEqual(resolvePR('zzzzzyyy').results,[])
})
test('mascot identity has one source and movement rail is directly after online presence',()=>{
 const brand=read('src/lib/prMascotBrand.js')
 assert.match(brand,/name:'Rollie'/)
 for(const p of ['src/components/OwnerHeader2027.jsx','src/components/OwnerQuickProfile.jsx','src/pages/PRMascot.jsx'])assert.match(read(p),/PR_MASCOT.image/)
 const feed=read('src/components/RollerFeedSummer2027.jsx')
 assert.match(feed,/<RollerFeedOnline summer\/>\s*<TrackRail entries=\{tracks\} renderTrack=\{renderTrack\}\/>/)
 assert.equal((feed.match(/<TrackRail entries=\{tracks\}/g)||[]).length,1)
 assert.match(read('src/pages/Activity.jsx'),/<RollerFeedOnline\/>/)
})

test('the chosen original artwork has matching greeting, thinking and found states',async()=>{
 const {mascotPose}=await import('../src/lib/prMascotPose.js')
 assert.equal(mascotPose({}),'idle');assert.equal(mascotPose({greeting:true}),'greet')
 assert.equal(mascotPose({editing:true}),'think');assert.equal(mascotPose({query:'qr',editing:true,resultCount:1}),'think')
 assert.equal(mascotPose({query:'qr',resultCount:1}),'found');assert.equal(mascotPose({query:'no existe'}),'think')
 const brand=read('src/lib/prMascotBrand.js')
 for(const name of ['rolli-coast.webp','rolli-greet.webp','rolli-think.webp','rolli-found.webp'])assert.ok(brand.includes(name))
 const page=read('src/pages/PRMascot.jsx');assert.match(page,/src=\{heroImage\}/);assert.match(page,/PR_MASCOT.poses.found/);assert.match(page,/PR_MASCOT.poses.think/)
})

test('the approved origin story is optional, verified and stays next to the search',()=>{
 const page=read('src/pages/PRMascot.jsx')
 assert.match(page,/<details className="prm-story"/);assert.doesNotMatch(page,/<details className="prm-story" open/)
 assert.match(page,/decidió cambiar las aletas por patines/)
 assert.match(page,/Isla de Lobos, hogar de dos especies de lobos marinos/)
 assert.match(page,/gub\.uy\/ministerio-ambiente\/politicas-y-gestion\/isla-islote-lobos-su-entorno-sumergido/)
 assert.ok(page.indexOf('className="prm-story"')<page.indexOf('className="prm-find"'))
 assert.match(page,/PR_MASCOT.poses.greet/)
})
test('Rollie opens the new personal summary and unified notice center, not administration',async()=>{
 const {resolvePR}=await import('../src/lib/prMascotHelp.js')
 for(const [q,path] of [['Ver mi semana','/app/mi-pr#pr-weekly'],['Resumen mensual','/app/mi-pr#pr-weekly'],['Mis notificaciones','/app/perfil#pr-avisos'],['Ver RClips','/app/actividad?rclips=1']]){
  const a=resolvePR(q);assert.equal(a.help?.path,path,q);assert.equal(a.results[0]?.path,path,q)
 }
 assert.deepEqual(resolvePR('administrador'),{help:null,results:[],blocked:true})
})
