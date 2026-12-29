import React,{useEffect,useState,useRef} from 'react'
import {trainingRead,trainingErrorMessage} from './trainingRead'
import {supabase} from '../../lib/supabase'
import {useAuth} from '../../lib/auth'
import {checkDuoActivities,hasNewDuoCompletion} from './duoSync'
import TrainingPartnerDialog,{TrainingPartnerRow} from './TrainingPartnerDialog'

const labels={invited:'Invitación pendiente',accepted:'Dúo confirmado',completed:'Dúo completado',expired:'Invitación vencida',rejected:'Invitación rechazada',cancelled:'Dúo cancelado'}
export default function TareasDuo({onComplete,focusDuty,privatePreview=false,onlyCode=null}){
 const {user}=useAuth()
 const actionLock=useRef(false), previousMissions=useRef(null), completionCallback=useRef(onComplete)
 const scope=JSON.stringify([user?.id||'',onlyCode]), scopeRef=useRef(scope)
 scopeRef.current=scope
 completionCallback.current=onComplete
 const [guideOpen,setGuideOpen]=useState(false),[selectedPreview,setSelectedPreview]=useState(null)
 useEffect(()=>{if(focusDuty)setGuideOpen(true)},[focusDuty])
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[duty,setDuty]=useState(null),[query,setQuery]=useState(''),[people,setPeople]=useState([]),[notice,setNotice]=useState('')
 const [connectionError,setConnectionError]=useState(''),[candidateError,setCandidateError]=useState(''),[candidateLoading,setCandidateLoading]=useState(false),[retryCandidates,setRetryCandidates]=useState(0),[initialLoading,setInitialLoading]=useState(true);const loadingRef=useRef(null)
 async function load(fresh=false){
  if(scopeRef.current!==scope)return null
  if(loadingRef.current?.scope===scope){
   if(fresh!==true)return loadingRef.current.promise
   await loadingRef.current.promise
  }
  if(scopeRef.current!==scope)return null
  if(loadingRef.current?.scope===scope)return loadingRef.current.promise
  const request=(async()=>{
   const r=await trainingRead('pr_duo_overview')
   if(scopeRef.current!==scope)return null
   if(r.error){setConnectionError(trainingErrorMessage(r.error));return null}
   const next=onlyCode&&r.data?{...r.data,catalog:(r.data.catalog||[]).filter(x=>x.code===onlyCode),missions:(r.data.missions||[]).filter(m=>(r.data.catalog||[]).some(x=>x.code===onlyCode&&x.id===m.duty_id))}:r.data
   const missions=next?.missions||[]
   const completed=hasNewDuoCompletion(previousMissions.current,missions)
   previousMissions.current=missions
   setData(next);setConnectionError('')
   if(completed&&!actionLock.current){window.dispatchEvent(new Event('pr-notifications-changed'));completionCallback.current?.()}
   return next
  })()
  loadingRef.current={scope,promise:request}
  try{return await request}finally{if(loadingRef.current?.promise===request)loadingRef.current=null;if(scopeRef.current===scope)setInitialLoading(false)}
 }
 useEffect(()=>{previousMissions.current=null;load();const timer=setInterval(load,10000);const visible=()=>{if(document.visibilityState==='visible')load()};window.addEventListener('focus',load);document.addEventListener('visibilitychange',visible);return()=>{clearInterval(timer);window.removeEventListener('focus',load);document.removeEventListener('visibilitychange',visible)}},[onlyCode,user?.id])
 useEffect(()=>{if(!duty){setPeople([]);setCandidateError('');setCandidateLoading(false);return}let active=true;const controller=new AbortController();setCandidateLoading(true);setCandidateError('');const t=setTimeout(async()=>{const r=await trainingRead('pr_duo_candidates',{p_duty:duty.id,p_query:query},controller.signal);if(active&&!r.cancelled){if(r.error)setCandidateError(trainingErrorMessage(r.error));else {setPeople(r.data||[]);setCandidateError('')}setCandidateLoading(false)}},250);return()=>{active=false;clearTimeout(t);controller.abort()}},[duty,query,privatePreview,data?.preview,retryCandidates])
 async function action(name,args,missionId){
  if(privatePreview||data?.preview){setNotice('Vista docente: no se realizan operaciones desde este perfil.');return false}
  if(actionLock.current)return false
  actionLock.current=true;setBusy(true);setError('');setNotice('')
  try{
   const check=name==='pr_duo_refresh'
   const r=check?await checkDuoActivities(supabase,user?.id):await supabase.rpc(name,args)
   if(scopeRef.current!==scope)return false
   if(r.error){setError(trainingErrorMessage(r.error));return false}
   const updated=await load(true)
   if(scopeRef.current!==scope)return false
   window.dispatchEvent(new Event('pr-notifications-changed'))
   if(check||name==='pr_duo_respond')onComplete?.()
   if(check){
    const mission=updated?.missions?.find(m=>m.id===missionId)
    if(mission?.status==='completed')setNotice('¡Dúo completado! Se acreditó a los dos participantes.')
    else if(!updated)setNotice('Consulta realizada. No pudimos actualizar la vista; reintentá la conexión.')
    else if(!r.synced)setNotice('No pudimos actualizar tu Strava. Revisamos las actividades ya recibidas. Podés reintentar.')
    else setNotice('Tu Strava se actualizó. Si el Dúo sigue pendiente, falta recibir el código exacto de uno o ambos compañeros. Tu compañero también puede sincronizar su cuenta; no repitan la salida.')
   }
   return true
  }catch(e){setError(trainingErrorMessage(e));return false}finally{actionLock.current=false;setBusy(false)}
 }
 async function copy(code){try{await navigator.clipboard.writeText(code);setNotice(data?.preview?'Código de prueba copiado. No lo uses en Strava.':'Código copiado. Pegalo como título en Strava.')}catch{setNotice('Seleccioná y copiá el código manualmente.')}}
 if(!data?.visible){if(connectionError)return <section className="mt-4 rounded-2xl border border-violet-300/25 p-4 text-xs text-white/80"><p>{connectionError}</p><button type="button" onClick={load} className="mt-2 rounded-lg bg-violet-300 px-3 py-2 font-bold text-black">Reintentar conexión</button></section>;return null;}
 return <section id="tareas-duo" className="pr-task-duo relative isolate mt-6 overflow-hidden rounded-tl-[12px] rounded-tr-[38px] rounded-bl-[38px] rounded-br-[12px] border border-violet-400/40 bg-[#19152A] p-5 text-white" aria-label="Tareas Dúo">
 <p className="text-[10px] font-black uppercase tracking-[.22em] text-violet-300">ENTRENAMIENTO EN COMPAÑÍA {data.preview?' · VISTA ADMIN':''}</p><div aria-hidden="true" className="pr-task-sweep pointer-events-none"/><h2 className="pr-task-display relative mt-2 text-[clamp(34px,9vw,48px)] uppercase leading-none">Tareas <span className="text-violet-300">Dúo.</span></h2><p className="mt-2 text-sm leading-6 text-white/75">Patinen de a dos. La invitación y los códigos de ambos registros en Strava acreditan el Dúo automáticamente, sin mínimo de kilómetros.</p>
 {data.preview&&<p className="mt-3 rounded-xl bg-violet-400/10 p-3 text-xs text-violet-200">{privatePreview?'Vista docente · consulta de compañeros reales; no envía solicitudes.':'Vista admin · disponible desde el 1 de diciembre.'}</p>}
 <div className="mt-4 flex items-center gap-4 rounded-2xl border border-violet-300/25 bg-black/20 p-4"><div className="relative grid h-20 w-20 shrink-0 place-items-center rounded-full" style={{background:'conic-gradient(#C4B5FD '+((data.missions||[]).filter(m=>m.status==='completed').length/Math.max(1,(data.missions||[]).filter(m=>['accepted','completed'].includes(m.status)).length)*100)+'%,#423650 0)'}}><div className="absolute inset-[6px] grid place-items-center rounded-full bg-[#211B31]"><span className="text-2xl font-black text-violet-200">{(data.missions||[]).filter(m=>m.status==='completed').length}</span></div></div><div><p className="text-[10px] font-black uppercase tracking-widest text-violet-300">Tu progreso Dúo</p><p className="mt-1 text-sm font-black">Desafíos completados</p><p className="mt-1 text-xs text-white/60">{(data.missions||[]).filter(m=>m.status==='accepted').length} confirmados pendientes · {(data.missions||[]).filter(m=>m.status==='invited').length} invitaciones</p></div></div>
 <details id="tareas-duo-guide" open={guideOpen} onToggle={e=>setGuideOpen(e.currentTarget.open)} className="mt-3 rounded-2xl border border-violet-300/25 bg-black/20 p-4"><summary className="cursor-pointer text-sm font-black text-violet-200">¿Cómo completo mis tareas Dúo?</summary><ol className="mt-3 list-decimal space-y-3 pl-4 text-xs leading-6 text-white/80"><li><strong>Abrí el deber asignado y elegí a tu compañero.</strong> Los dos deben tener Strava conectado a Punta Rollers y un nivel compatible.</li><li><strong>Enviá la invitación.</strong> Tu compañero la encontrará en Notificaciones y en Tareas. Hasta que acepte, no hay código ni entrenamiento confirmado.</li><li><strong>Esperá la aceptación.</strong> Cuando acepte, los dos verán el mismo código. Tocá «Copiar» para guardarlo.</li><li><strong>Salgan a patinar juntos.</strong> Cada uno debe iniciar su propio registro de patinaje en Strava. Usen un recorrido seguro. La distancia y los descansos del ejercicio son orientativos: los kilómetros no condicionan la aprobación.</li><li><strong>Guardá el código como título de la actividad.</strong> Al terminar, pegá el código exacto en el título de Strava; tu compañero hará lo mismo. Si hay series, guarden un registro por tramo con el sufijo que corresponda (-S1, -S2, etc.). No agreguen texto al código.</li><li><strong>Esperen la sincronización.</strong> Cuando Strava entrega las actividades, el sistema comprueba los códigos automáticamente. Si todavía no aparecen, tocá «Sincronizar y comprobar Dúo»; tu compañero también puede sincronizar su cuenta.</li><li><strong>¡Desafío completado!</strong> Cuando llegan los códigos exactos de los dos registros, se acredita automáticamente a ambos, independientemente de los kilómetros. No hace falta subir fotos o videos ni pedir al profesor que lo apruebe.</li></ol><p className="mt-3 rounded-xl bg-violet-400/10 p-3 text-xs leading-5 text-violet-100">Si cancelan el dúo, el código anterior deja de servir. Si no se valida, comprobá la conexión de Strava, el tipo de deporte y los códigos exactos de ambos registros. No hace falta repetir la salida por distancia.</p></details>
 {connectionError&&<div role="status" className="mt-3 rounded-xl bg-amber-400/10 p-3 text-xs text-amber-100">{connectionError}<button type="button" className="ml-2 underline" onClick={load}>Reintentar</button></div>}{error&&<p role="alert" className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-200">{error}</p>}{notice&&<p role="status" className="mt-3 text-sm text-violet-200">{notice}</p>}
 {(data.missions||[]).map(m=><article id={'duo-mission-'+m.duty_id} key={m.id} className="scroll-mt-32 mt-4 rounded-2xl border border-violet-300/25 bg-black/20 p-4"><p className="text-xs font-bold text-violet-300">{labels[m.status]||m.status}</p><h3 className="mt-1 font-black">{m.title}</h3><p className="mt-2 text-sm text-white/80">{m.incoming&&m.status==='invited'?m.partner+' te invitó a realizar esta tarea juntos.':'Compañero: '+m.partner}</p>
 {m.status==='invited'&&m.incoming&&<div className="mt-3 grid grid-cols-2 gap-2"><button disabled={busy} onClick={()=>action('pr_duo_respond',{p_mission:m.id,p_action:'reject'})} className="rounded-xl border border-white/20 p-3 text-sm font-bold">Rechazar</button><button disabled={busy} onClick={()=>action('pr_duo_respond',{p_mission:m.id,p_action:'accept'})} className="rounded-xl bg-violet-400 p-3 text-sm font-black text-black">Aceptar</button></div>}
 
 {m.status==='accepted'&&<div className="mt-3 space-y-2"><p className="text-xs text-white/60">{data.preview?'Código de prueba, no válido en Strava.':'Los dos deben usar exactamente el mismo título. El código no cambia.'}</p>{Array.from({length:Number(m.rule?.series_count)||1},(_,i)=>{const c=m.code+(Number(m.rule?.series_count)>1?'-S'+(i+1):'');return <button key={c} type="button" onClick={()=>copy(c)} className="w-full break-all rounded-xl border border-violet-300/30 bg-violet-300/10 p-3 text-left text-xs font-bold text-violet-100">{c} · Copiar</button>})}<button type="button" disabled={busy} onClick={()=>action('pr_duo_refresh',{},m.id)} className="w-full rounded-xl bg-violet-400 p-3 text-sm font-black text-black">{busy?'Comprobando…':'Sincronizar y comprobar Dúo'}</button><p className="text-xs text-white/60">Actualiza tu Strava si todavía no llegó el registro. Se acredita a ambos automáticamente cuando llegan los códigos correctos, sin mínimo de kilómetros.</p></div>}
 {m.status==='completed'&&<p className="mt-3 text-sm font-bold text-emerald-300">✓ ¡Lo hicieron juntos!</p>}
 {['invited','accepted'].includes(m.status)&&<button type="button" disabled={busy} onClick={()=>{if(window.confirm('¿Cancelar este dúo? El código no podrá reutilizarse.'))action('pr_duo_respond',{p_mission:m.id,p_action:'cancel'})}} className="mt-3 text-xs text-white/60 underline">Cancelar dúo</button>}
 </article>)}
 <div className="mt-4 grid gap-3">{(data.catalog||[]).map(t=>{const existing=(data.missions||[]).find(m=>m.duty_id===t.id&&['invited','accepted','completed'].includes(m.status));const n=Number(t.rule?.series_count)||1;const km=Number(t.rule?.distance_m||0)/1000;return <details open={onlyCode===t.code?true:undefined} id={'duo-duty-'+t.code} key={t.id} className="scroll-mt-32 pr-task-mission rounded-2xl border border-violet-300/25 bg-black/20 p-4"><summary className="cursor-pointer list-none"><span className="text-[10px] font-black uppercase tracking-widest text-violet-300">DEBER ASIGNADO · STRAVA</span><span className="mt-2 flex items-end justify-between gap-2"><span className="pr-task-display text-3xl text-violet-100">{n} <small className="text-sm">{n===1?'CÓDIGO':'CÓDIGOS'}</small></span><span className="text-xs font-bold text-violet-200">{existing?labels[existing.status]:'Ver desafío +'}</span></span><span className="mt-1 block text-xs text-white/70">{t.title}</span></summary><p className="mt-3 text-xs leading-6 text-white/75">{t.instructions}</p><p className="mt-2 text-xs font-bold text-violet-200">Validación por código · {(n*km).toLocaleString('es-UY')} km sugeridos, sin mínimo obligatorio.</p>{(!data.preview||privatePreview)&&!existing&&<button type="button" onClick={()=>{setDuty(t);setQuery('');setError('');setSelectedPreview(null)}} className="mt-3 w-full rounded-xl bg-violet-300 px-4 py-3 text-sm font-black text-black">Elegir compañero</button>}{(!data.preview||privatePreview)&&existing&&<button type="button" className="mt-3 w-full rounded-xl border border-violet-300/40 p-3 text-xs font-bold text-violet-200" onClick={()=>document.getElementById('duo-mission-'+existing.duty_id)?.scrollIntoView({behavior:'smooth',block:'start'})}>Ver invitación / código compartido</button>}</details>})}</div>
 {duty&&<TrainingPartnerDialog title="Elegí tu compañero" subtitle={duty.title+' · '+people.length+' alumnos'} query={query} onQuery={setQuery} onClose={()=>setDuty(null)} theme="duo" footer={<div className="text-xs"><p className="mb-2 text-violet-100">{selectedPreview?'Compañero: '+selectedPreview.name:'Seleccioná un compañero elegible para este desafío.'}</p><button type="button" disabled={busy||!selectedPreview||selectedPreview.eligible===false||(privatePreview&&data.preview)} className="w-full rounded-xl bg-violet-300 p-3 font-black text-black disabled:opacity-50" onClick={async()=>{if(!selectedPreview||selectedPreview.eligible===false)return;if(await action('pr_duo_invite',{p_duty:duty.id,p_partner:selectedPreview.id})){setDuty(null);setNotice('Invitación enviada. Esperá la confirmación.')}}}>{privatePreview&&data.preview?'Vista docente · envío no disponible':'Enviar invitación'}</button></div>}>{error&&<p role="alert" className="mb-2 text-sm text-red-200">{error}</p>}{candidateError&&<div role="alert" className="mb-3 rounded-xl bg-amber-400/10 p-3 text-xs text-amber-100">{candidateError}<button type="button" onClick={()=>setRetryCandidates(v=>v+1)} className="ml-2 underline">Reintentar</button></div>}{candidateLoading&&<p role="status" className="mb-3 text-xs text-white/60">Buscando compañeros…</p>}<p className="mb-3 text-[11px] leading-5 text-white/60">Todos los alumnos, excepto PR Kids. Los que todavía no cumplen los requisitos aparecen como no disponibles.</p><div className="space-y-2">{people.map(p=><TrainingPartnerRow key={p.id} person={p} selected={selectedPreview?.id===p.id} busy={busy} onSelect={()=>setSelectedPreview(p)}/>)}{!people.length&&!candidateLoading&&!candidateError&&<p className="text-sm text-white/55">No encontramos alumnos con ese nombre.</p>}</div></TrainingPartnerDialog>}
 </section>
}
