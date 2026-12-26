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
 assert.match(header,/to="\/app\/rolli"/)
 assert.doesNotMatch(page,/fetch\(|localStorage|sessionStorage|supabase/)
 assert.match(read('src/pages/pr-mascot.css'),/prefers-reduced-motion/)
})
