// Standalone check with the QA worktree's esbuild and jsdom dependencies.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
const require=createRequire(import.meta.url)
const web=createRequire(new URL('../../pr-go-2027-beta/apps/web/package.json',import.meta.url))
const {JSDOM}=web('jsdom')
const {transformSync}=web('esbuild')
const source=readFileSync(new URL('../src/components/admin/PRStoreOrders.jsx',import.meta.url),'utf8')
const mod={}
Function('module','require',transformSync(source,{jsx:'automatic',format:'cjs',loader:'jsx'}).code)(mod,require)
const Orders=mod.exports.default
const base='https://ycgxnzeaihuwlwfwalom.supabase.co'
const order={id:'fixture-1',name:'Perfil aislado',productId:'STORE-2027-011',productName:'Remera',cost:800,size:'M',color:'Azul',status:'pending',createdAt:Date.now(),photo:'https://example.invalid/tracking.gif'}
test('queue stays private and read-only; only allowed transitions and no blind retries',async()=>{
 const {window}=new JSDOM('<div id="app"></div>',{pretendToBeVisual:true})
 Object.assign(globalThis,{window,document:window.document,IS_REACT_ACT_ENVIRONMENT:true})
 const root=createRoot(document.getElementById('app'))
 const calls=[]
 let data={enabled:false,orders:[order]},fail=false
 const client={rpc:async(name,args)=>{
  assert.equal(name,'prgo_orders45')
  calls.push(args)
  if(fail)throw Error('not authorized')
  return {data}
 }}
 const render=(role,origin=base)=>act(async()=>root.render(React.createElement(Orders,{client,user:{id:'isolated',role},origin})))
 const find=label=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes(label))
 const click=async label=>act(async()=>find(label).click())
 const reload=()=>act(async()=>window.dispatchEvent(new window.Event('online')))
 try{
  await render('alumno');await render('admin','https://wrong.invalid')
  assert.equal(calls.length,0)
  await render('admin');await click('PR Store')
  assert.match(document.body.textContent,/1 pendiente/)
  assert.match(document.body.textContent,/Talle M/)
  assert.match(document.body.textContent,/Solo lectura/)
  assert.equal(document.querySelector('img'),null)
  assert.ok(!find('Aprobar'))
  data={...data,enabled:true};await reload()
  assert.ok(!find('Marcar entregado'))
  window.confirm=()=>false;await click('Aprobar')
  assert.ok(calls.every(c=>c.op==='queue'))
  window.confirm=()=>true
  await act(async()=>{find('Aprobar').click();find('Aprobar').click()})
  assert.deepEqual(calls.filter(c=>c.op!=='queue'),[{op:'approve',params:{id:order.id}}])
  data={enabled:true,orders:[{...order,status:'approved'}]};await reload()
  assert.ok(find('Marcar entregado')&&find('Cancelar canje')&&!find('Aprobar'))
  for(const status of ['cancelled','delivered']){
   data={enabled:true,orders:[{...order,status}]};await reload()
   assert.ok(!find('Marcar entregado')&&!find('Cancelar canje'))
  }
  fail=true;await reload()
  assert.doesNotMatch(document.body.textContent,/Perfil aislado/)
  await render('alumno')
  assert.equal(document.body.textContent,'')
 }finally{
  await act(async()=>root.unmount());window.close()
 }
})

test('official inventory and existing draft planner remain separately reachable',()=>{
 const page=readFileSync(new URL('../src/pages/AdminPRGoControl.jsx',import.meta.url),'utf8')
 assert.match(page,/setTab\('store-drafts'\)/)
 assert.match(page,/tab==='store-drafts'&&user\?\.role==='admin'/)
 assert.match(page,/<PRGoStorePlanning .*upload=\{upload\}.*products=\{products\}/)
 assert.match(page,/<OfficialInventory .*client=\{supabase\}/)
})
