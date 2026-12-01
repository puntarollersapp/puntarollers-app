import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, supabaseUrl } from '../../lib/supabase'
const STAGING='https://nvrapvbbenyojkjgxfkj.supabase.co'
const stateLabel={enabled:'Habilitado',paused:'Pausado',retired:'Dado de baja'}
const btn='rounded-xl border border-white/20 px-4 py-3 text-sm font-bold disabled:opacity-40'
const field='w-full rounded-xl border border-white/20 bg-[#10251d] px-3 py-3 text-sm text-white'
const dateLabel=v=>v?new Intl.DateTimeFormat('es-UY',{timeZone:'America/Montevideo',dateStyle:'short',timeStyle:'short'}).format(new Date(v)):'—'
async function request(body){
 if(supabaseUrl.replace(/\/$/,'')!==STAGING)throw Error('El panel comercial requiere una sesión en el entorno de staging.')
 const {data,error}=await supabase.functions.invoke('prpass-admin-commerce',{body})
 if(error||data?.error)throw Error('No se pudo completar la operación. Verificá tu sesión y los datos.')
 return data
}
async function prepareLogo(file){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10000000)throw Error('Elegí una imagen PNG, JPG o WebP de hasta 10 MB.')
 const bitmap=await createImageBitmap(file)
 try{
  const ratio=Math.min(1,512/Math.max(bitmap.width,bitmap.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
  const context=canvas.getContext('2d')
  if(!context)throw Error('No se pudo preparar la imagen.')
  context.drawImage(bitmap,0,0,canvas.width,canvas.height)
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!blob||blob.size>1048576)throw Error('La imagen supera el tamaño permitido.')
  return blob
 }finally{bitmap.close()}
}
function CommerceEditor({item,links,catalog,busy,onAction,onLogo}){
 const [name,setName]=useState(item.name)
 const [benefit,setBenefit]=useState('')
 const [visible,setVisible]=useState(false)
 const [from,setFrom]=useState(''),[until,setUntil]=useState('')
 const [title,setTitle]=useState(''),[description,setDescription]=useState(''),[category,setCategory]=useState('')
 const selected=links.find(x=>String(x.benefit_id)===benefit)
 function selectBenefit(value){setBenefit(value);const match=links.find(x=>String(x.benefit_id)===value);setVisible(match?.public_visible??false);setFrom(match?.valid_from??'');setUntil(match?.valid_until??'')}
 return <article className="space-y-4 rounded-2xl border border-white/15 bg-white/5 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-xl font-black">{item.name}</h3><p className="mt-1 break-all text-xs text-white/50">Código: {item.code}</p></div><span className="rounded-full border border-white/20 px-3 py-1 text-xs">{stateLabel[item.state]}</span></div>
 {item.locked_until&&Date.parse(item.locked_until)>Date.now()&&<p className="text-xs text-amber-200">Bloqueado hasta {dateLabel(item.locked_until)}</p>}
 <form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();onAction({action:'rename',id:item.id,name})}}><label className="min-w-[150px] flex-1 text-xs">Nombre comercial<input className={field} value={name} onChange={e=>setName(e.target.value)} maxLength={160} required/></label><button disabled={busy||name.trim()===item.name} className={btn}>Guardar</button></form>
 <div className="flex flex-wrap gap-2">{['enabled','paused','retired'].filter(s=>s!==item.state).map(s=><button type="button" key={s} disabled={busy} className={btn} onClick={()=>onAction({action:'state',id:item.id,state:s},s==='retired'?'¿Dar de baja el comercio conservando su historial?':s==='paused'?'¿Pausar el comercio y revocar sus sesiones?':null)}>{s==='enabled'?'Habilitar':s==='paused'?'Pausar':'Dar de baja'}</button>)}<button type="button" disabled={busy} className={btn} onClick={()=>onAction({action:'rotate',id:item.id},'¿Generar un PIN nuevo y revocar todas las sesiones?')}>Rotar PIN</button><button type="button" disabled={busy} className={btn} onClick={()=>onAction({action:'revoke',id:item.id},'¿Cerrar todas las sesiones de este comercio?')}>Revocar sesiones</button><button type="button" disabled={busy} className={btn} onClick={()=>onAction({action:'unlock',id:item.id})}>Desbloquear</button></div>
 <div className="border-t border-white/10 pt-3"><p className="text-sm font-bold text-lime-200">Beneficios vinculados ({links.length})</p>{links.map(x=><p key={x.benefit_id} className="mt-1 text-xs text-white/70">{catalog.find(b=>b.id===x.benefit_id)?.title||'Beneficio '+x.benefit_id} · {x.public_visible?'Visible al habilitar publicación':'Privado'}</p>)}
 <form className="mt-3 grid gap-3" onSubmit={e=>{e.preventDefault();onAction({action:'benefit',id:item.id,benefit:Number(benefit),visible,from:from||null,until:until||null},visible?'¿Confirmás que revisaste el contenido público de este beneficio y su vigencia?':null)}}>
 <label className="text-xs">Vincular o editar beneficio del catálogo<select className={field} value={benefit} onChange={e=>selectBenefit(e.target.value)} required><option value="">Seleccionar…</option>{catalog.map(x=><option key={x.id} value={x.id}>{x.commerce} · {x.title}{x.active?'':' (inactivo)'}</option>)}</select></label>
 <div className="grid gap-2 sm:grid-cols-2"><label className="text-xs">Desde<input type="date" className={field} value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="text-xs">Hasta<input type="date" className={field} value={until} onChange={e=>setUntil(e.target.value)}/></label></div>
 <label className="flex gap-2 text-sm"><input type="checkbox" checked={visible} onChange={e=>setVisible(e.target.checked)}/> Revisado y autorizado para el catálogo público</label>
 <button disabled={busy||!benefit} className={btn}>{selected?'Guardar condiciones de publicación':'Vincular beneficio'}</button></form></div>
 {item.state!=='retired'&&<form className="grid gap-2 border-t border-white/10 pt-4" onSubmit={e=>{e.preventDefault();onAction({action:'create_benefit',id:item.id,title,description,category})}}><h4 className="font-bold">Crear beneficio nuevo</h4><label className="text-xs">Título<input className={field} value={title} onChange={e=>setTitle(e.target.value)} required maxLength={200}/></label><label className="text-xs">Descripción y condiciones<textarea className={field} rows={3} value={description} onChange={e=>setDescription(e.target.value)} maxLength={2000}/></label><label className="text-xs">Categoría<input className={field} value={category} onChange={e=>setCategory(e.target.value)} maxLength={120}/></label><button className={btn} disabled={busy||!title.trim()}>Crear beneficio inactivo</button><p className="text-xs text-white/60">Activá el beneficio desde el catálogo existente y revisá su contenido antes de autorizar su publicación.</p></form>}
 {selected&&item.state!=='retired'&&<div className="grid gap-2 border-t border-white/10 pt-4"><h4 className="font-bold">Logo del beneficio seleccionado</h4>{selected.logo&&<img className="h-20 w-20 rounded-xl bg-white object-contain" src={selected.logo} alt="Logo comercial" referrerPolicy="no-referrer"/>}<label className="text-xs">Cargar imagen del comercio<input className={field} type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={async e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(file)await onLogo(item.id,Number(benefit),file)}}/></label><p className="text-xs text-white/60">Solo logos comerciales sin datos personales. Al cambiarlo, revisá y autorizá nuevamente la publicación.</p></div>}
 </article>
}
function DisclosureManager(){
 const [doc,setDoc]=useState(''),[record,setRecord]=useState(null),[evidence,setEvidence]=useState(''),[expires,setExpires]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Montevideo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
 const clear=useCallback(()=>{setDoc('');setRecord(null);setEvidence('');setExpires('');setConfirmed(false);setMessage('')},[])
 useEffect(()=>{const hide=()=>{if(document.visibilityState==='hidden')clear()};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide)},[clear])
 useEffect(()=>{if(!record)return;const timer=setTimeout(clear,120000);return()=>clearTimeout(timer)},[record,clear])
 async function run(operation){
  if(busy)return
  if(operation==='grant'&&(!record||!confirmed||!evidence||!expires))return
  if(operation==='revoke'&&!window.confirm('¿Revocar la autorización de divulgación comercial de este titular?'))return
  setBusy(true);setMessage('')
  try{
   const data=await request({action:'disclosure',operation,document:doc,kind:record?.required_kind,evidence:operation==='grant'?evidence:undefined,expires:operation==='grant'?expires:undefined})
   setRecord(data.status==='ok'?data:null);setEvidence('');setExpires('');setConfirmed(false)
   setMessage(data.status==='not_found'?'No hay una membresía verificada disponible.':operation==='grant'?'Autorización registrada.':operation==='revoke'?'Autorización revocada.':'')
  }catch(e){setRecord(null);setMessage(e.message)}finally{setBusy(false)}
 }
 return <details className="rounded-2xl border border-white/15 p-4"><summary className="cursor-pointer font-black">Autorizaciones de titulares</summary><p className="mt-3 text-sm text-white/70">Solo para administradores autorizados. No equivale al consentimiento general de imágenes. Verificá previamente la identidad y la autorización específica para divulgar información a comercios.</p>
 <form className="mt-3 grid gap-2" onSubmit={e=>{e.preventDefault();run('inspect')}} autoComplete="off"><label className="text-xs">Documento exacto del titular<input className={field} inputMode="numeric" value={doc} onChange={e=>{setDoc(e.target.value.replace(/[^0-9. -]/g,''));setRecord(null);setEvidence('');setExpires('');setConfirmed(false)}} maxLength={20} required disabled={busy} autoComplete="off"/></label><button className={btn} disabled={busy}>Revisar autorización</button></form>
 {record&&<div className="mt-4 grid gap-3 rounded-xl border border-white/15 p-3"><strong>{record.name} · {record.document}</strong><p className="text-sm">{record.authorized?'Autorización vigente':'Sin autorización vigente'}</p>{record.authorized&&<p className="text-xs">Vence: {dateLabel(record.expires_at)}</p>}
 {record.required_kind==='unknown'?<p className="text-sm text-amber-200">Edad sin verificar. No se puede autorizar.</p>:<form className="grid gap-2" onSubmit={e=>{e.preventDefault();run('grant')}} autoComplete="off"><p className="text-xs text-lime-200">{record.required_kind==='adult_self'?'Autorización expresa del titular adulto':'Autorización expresa del representante verificado'}</p><label className="text-xs">Referencia interna de evidencia (sin documentos ni datos privados)<input className={field} value={evidence} onChange={e=>setEvidence(e.target.value)} pattern="[A-Za-z0-9_-]{8,80}" maxLength={80} required/></label><label className="text-xs">Vigencia hasta<input className={field} type="date" min={today} value={expires} onChange={e=>setExpires(e.target.value)} required/></label><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Confirmo que revisé evidencia específica de divulgación comercial y la identidad de quien autorizó.</label><button className={btn} disabled={busy||!confirmed}>Registrar autorización</button></form>}
 {record.authorized&&<button className={btn} disabled={busy} type="button" onClick={()=>run('revoke')}>Revocar autorización</button>}</div>}
 {message&&<p className="mt-3 text-sm" role="status">{message}</p>}<button type="button" className={btn+' mt-3'} disabled={busy} onClick={clear}>Limpiar titular</button>
 </details>
}
export default function PRPassCommerceAdmin({onCatalog}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[credential,setCredential]=useState(null),[notice,setNotice]=useState('')
 const [name,setName]=useState(''),[benefit,setBenefit]=useState('')
 const [filterCommerce,setFilterCommerce]=useState(''),[filterResult,setFilterResult]=useState(''),[filterDate,setFilterDate]=useState('')
 const refresh=useCallback(async()=>{try{setError('');setData(await request({action:'list'}))}catch(e){setError(e.message)}},[])
 useEffect(()=>{refresh()},[refresh])
 useEffect(()=>{if(!credential)return;const timer=setTimeout(()=>setCredential(null),45000);return()=>clearTimeout(timer)},[credential])
 useEffect(()=>{function hide(){if(document.visibilityState==='hidden')setCredential(null)}document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide)},[])
 async function action(body,confirmation){
  if(busy||credential)return
  if(confirmation&&!window.confirm(confirmation))return
  setBusy(true);setError('');setNotice('')
  try{const result=await request(body);if(result.pin)setCredential({pin:result.pin,code:result.code});setNotice('Operación guardada.');if(body.action==='create'){setName('');setBenefit('')}await refresh()}
  catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function uploadLogo(merchant,benefit,file){
  if(busy||credential)return
  if(!window.confirm('¿Confirmás que esta imagen es un logo comercial autorizado y no contiene datos personales?'))return
  setBusy(true);setError('');setNotice('')
  try{
   if(supabaseUrl.replace(/\/$/,'')!==STAGING)throw Error('Carga disponible únicamente en staging.')
   const blob=await prepareLogo(file)
   const body=new FormData();body.append('commerce',merchant);body.append('benefit',String(benefit));body.append('logo',blob,'logo.png')
   const {data,error}=await supabase.functions.invoke('prpass-admin-commerce',{body})
   if(error||data?.status!=='ok')throw Error('No se pudo guardar el logo.')
   await refresh();setNotice('Logo guardado. Volvé a autorizar la publicación.')
  }catch(e){setError(e.message||'No se pudo cargar la imagen.')}finally{setBusy(false)}
 }
 async function copyPortal(){try{await navigator.clipboard.writeText(window.location.origin+'/pr-pass/comercios');setNotice('Enlace copiado.')}catch{setNotice('No se pudo copiar el enlace.')}}
 const merchants=data?.merchants||[],links=data?.links||[],catalog=data?.catalog||[]
 const logs=(data?.logs||[]).filter(x=>(!filterCommerce||x.commerce_id===filterCommerce)&&(!filterResult||x.outcome===filterResult)&&(!filterDate||new Intl.DateTimeFormat('en-CA',{timeZone:'America/Montevideo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(x.created_at))===filterDate))
 return <section className="space-y-5 rounded-3xl border border-emerald-300/20 bg-[#081410] p-4 text-white sm:p-8">
 <p className="text-xs font-bold uppercase tracking-widest text-lime-300">PR PASS · 2027</p><h2 className="text-3xl font-black tracking-tight">Portal comercial</h2>
 <p className="rounded-xl border border-amber-300/30 bg-amber-300/5 p-4 text-sm text-amber-100" role="status">{data?.config?.validation_enabled?'Validación habilitada en el entorno de prueba.':'Validación de titulares cerrada. La gestión no habilita el acceso a datos personales.'}</p>
 <div className="grid gap-2 sm:grid-cols-2"><Link className="rounded-xl bg-lime-300 px-4 py-3 text-center font-bold text-black" to="/pr-pass">Ver página pública</Link><button className={btn} onClick={copyPortal}>Copiar enlace comercial</button><Link className={btn+' text-center'} to="/pr-pass/comercios">Vista del portal</Link><button className={btn} onClick={onCatalog}>Editar catálogo existente</button></div>
 {notice&&<p role="status" className="text-sm text-lime-200">{notice}</p>}{error&&<p role="alert" className="text-sm text-red-200">{error}</p>}
 {!data?<button className={btn} onClick={refresh}>Cargar panel / reintentar</button>:<>
 <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{[['Registrados',merchants.length],['Habilitados',merchants.filter(m=>m.state==='enabled').length],['Pausados',merchants.filter(m=>m.state==='paused').length],['Dados de baja',merchants.filter(m=>m.state==='retired').length],['Consultas / 24 h',data.lookups24h],['Incidencias / 24 h',data.incidents24h]].map(([label,value])=><div key={label} className="rounded-xl border border-white/10 p-3"><strong className="block text-2xl font-black text-lime-200">{value}</strong><small className="text-white/70">{label}</small></div>)}</div>
 <form className="space-y-3 rounded-2xl border border-white/15 p-4" onSubmit={e=>{e.preventDefault();action({action:'create',name,benefit:benefit?Number(benefit):null})}}><h3 className="text-lg font-black">Nuevo comercio</h3><label className="block text-xs">Nombre<input className={field} required maxLength={160} value={name} onChange={e=>setName(e.target.value)}/></label><label className="block text-xs">Beneficio existente (opcional)<select className={field} value={benefit} onChange={e=>setBenefit(e.target.value)}><option value="">Vincular más adelante</option>{catalog.filter(b=>!links.some(x=>x.benefit_id===b.id)).map(b=><option key={b.id} value={b.id}>{b.commerce} · {b.title}</option>)}</select></label><button disabled={busy||!!credential} className="w-full rounded-xl bg-lime-300 p-3 font-bold text-black disabled:opacity-50">Crear comercio pausado</button></form>
 {credential&&<div role="alert" className="space-y-2 rounded-xl border border-lime-300/40 p-4"><strong>Credenciales nuevas · se muestran una sola vez</strong><p className="break-all text-sm">Código: {credential.code}</p><p className="text-xl font-black tabular-nums">PIN: {credential.pin}</p><p className="text-xs text-white/70">Entregalas por un canal seguro. Se ocultarán automáticamente.</p><button className={btn} onClick={()=>setCredential(null)}>Ocultar credenciales</button></div>}
 <div className="space-y-3"><h3 className="text-lg font-black">Comercios registrados</h3>{!merchants.length&&<p className="text-sm text-white/60">No hay comercios registrados en este entorno.</p>}{merchants.map(m=><CommerceEditor key={m.id} item={m} links={links.filter(x=>x.commerce_id===m.id)} catalog={catalog} busy={busy||!!credential} onAction={action} onLogo={uploadLogo}/>)}</div>
 <DisclosureManager/>
 <div className="space-y-3"><h3 className="text-lg font-black">Auditoría de consultas</h3><p className="text-xs text-white/60">Hasta 200 eventos recientes; no equivalen a canjes.</p><div className="grid gap-2 sm:grid-cols-3"><select aria-label="Filtrar comercio" className={field} value={filterCommerce} onChange={e=>setFilterCommerce(e.target.value)}><option value="">Todos los comercios</option>{merchants.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select><select aria-label="Filtrar resultado" className={field} value={filterResult} onChange={e=>setFilterResult(e.target.value)}><option value="">Todos los resultados</option>{['ok','denied','unavailable','not_found','enabled','disabled','limited'].map(v=><option key={v} value={v}>{v}</option>)}</select><input aria-label="Filtrar fecha en Uruguay" type="date" className={field} value={filterDate} onChange={e=>setFilterDate(e.target.value)}/></div>
 {!logs.length?<p className="text-sm text-white/60">No hay eventos que coincidan.</p>:logs.map(l=><div key={l.id} className="rounded-xl border border-white/10 p-3 text-xs"><strong>{merchants.find(m=>m.id===l.commerce_id)?.name||'Comercio'}</strong><p>{dateLabel(l.created_at)} · {l.event} · {l.outcome}</p><p>{l.masked_document||'Sin documento'} · ID {l.id}</p></div>)}<button className={btn} disabled={busy} onClick={refresh}>Actualizar auditoría</button></div></>}
 </section>
}
