import ProfileAccessory from './ProfileAccessory'
import {useEffect,useRef,useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import {useDesktopEdition} from '../layouts/AppLayout'
import {LIVE_PRESENCE_ENABLED,PRESENCE_REFRESH,visiblePresenceModes,isMissingPresenceRPC} from '../lib/prLivePresence'

function DeviceIcon({mobile=false}){
 return <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{mobile?<><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></>:<><rect x="3" y="3" width="18" height="13" rx="2"/><path d="M12 16v5m-4 0h8"/></>}</svg>
}
function NextIntro({onClose}){
 const ref=useRef(null),{desktop,available,toggle}=useDesktopEdition()
 useEffect(()=>{const node=ref.current;if(!node)return;node.showModal();return()=>{if(node.open)node.close()}},[])
 return <dialog ref={ref} onCancel={onClose} onClose={onClose} onClick={e=>{if(e.target===e.currentTarget)onClose()}} className="m-auto w-[calc(100%_-_32px)] max-w-[470px] max-h-[85dvh] overflow-y-auto rounded-[28px] border border-amber-300/30 bg-[#16151d] p-0 text-white shadow-2xl backdrop:bg-black/75">
  <div className="relative p-6 sm:p-8">
   <button autoFocus type="button" aria-label="Cerrar presentación PR NEXT" onClick={onClose} className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full border border-white/20 bg-white/5 text-lg focus-visible:outline focus-visible:outline-2">×</button>
   <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl border border-amber-300/40 bg-amber-300/10 text-amber-200"><svg aria-hidden="true" viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10M7 10h10"/></svg></div>
   <p className="text-[11px] font-bold uppercase tracking-[.2em] text-amber-200">PR NEXT · DESKTOP EDITION</p>
   <h2 className="mt-2 font-display text-3xl leading-tight">Tu experiencia PR, llevada al siguiente nivel<span className="text-[#ff0055]">.</span></h2>
   <p className="mt-4 text-sm leading-6 text-white/75">Descubrí una nueva manera de vivir Punta Rollers desde tu computadora. Más espacio, nuevas composiciones y todo tu ecosistema deportivo en una experiencia diseñada especialmente para escritorio.</p>
   {desktop?<p className="mt-5 rounded-xl bg-amber-300/10 p-3 text-sm font-bold text-amber-100">Ya estás viviendo la experiencia PR NEXT.</p>:available?<button type="button" className="mt-5 min-h-11 w-full rounded-xl bg-amber-200 px-4 font-bold text-[#17151a]" onClick={()=>{toggle();onClose()}}>Descubrir PR NEXT</button>:<p className="mt-5 rounded-xl bg-white/5 p-3 text-sm text-amber-100">Ingresá a www.puntarollers.com desde tu computadora y descubrí una nueva experiencia. Si ya estás en una computadora, ampliá la ventana.</p>}
  </div>
 </dialog>
}

export default function RollerFeedOnline({summer=false}={}){
 const {desktop}=useDesktopEdition()
 const [people,setPeople]=useState([]),[failed,setFailed]=useState(false),[loading,setLoading]=useState(true),[canScroll,setCanScroll]=useState(false),[intro,setIntro]=useState(false),navigate=useNavigate(),rail=useRef(null)
 useEffect(()=>{let active=true,inFlight=false,pending=false,useV2=LIVE_PRESENCE_ENABLED
 async function load(){
  if(document.visibilityState==='hidden')return
  if(inFlight){pending=true;return}
  inFlight=true
  try{
   const rows=[]
   for(let start=0;;start+=200){
    let {data,error}=await supabase.rpc(useV2?'pr_feed_daily_users_v4':'pr_feed_daily_users').range(start,start+199)
    if(error&&useV2&&start===0&&isMissingPresenceRPC(error)){useV2=false;({data,error}=await supabase.rpc('pr_feed_daily_users').range(start,start+199))}
    if(error)throw error
    rows.push(...(data||[]))
    if(!data||data.length<200)break
   }
   if(active){setPeople([...new Map(rows.map(p=>[p.profile_id,p])).values()].sort((a,b)=>Number(b.is_online)-Number(a.is_online)));setFailed(false)}
  }catch{if(active)setFailed(true)}finally{inFlight=false;if(active){setLoading(false);if(pending){pending=false;void load()}}}
 }
 load();const timer=setInterval(load,15000);document.addEventListener('visibilitychange',load);window.addEventListener('focus',load);window.addEventListener(PRESENCE_REFRESH,load)
 return()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',load);window.removeEventListener('focus',load);window.removeEventListener(PRESENCE_REFRESH,load)}
 },[])
 useEffect(()=>{const el=rail.current;if(!el){setCanScroll(false);return}const update=()=>setCanScroll(el.scrollWidth>el.clientWidth+2);update();const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(update):null;observer?.observe(el);window.addEventListener('resize',update);return()=>{observer?.disconnect();window.removeEventListener('resize',update)}},[people.length,desktop])
 const online=people.filter(p=>p.is_online).length
 const shown=people
 return <section aria-label="Perfiles activos hoy" className={"pr-presence-panel relative min-w-0 rounded-[20px] border border-[#bbff1f]/15 bg-[#14191e] px-3.5 py-3"+(summer?" rf27-presence":"")}>
 {summer?<div className="rf27-presence-title"><h2>Ahora en Punta Rollers</h2><span>{failed?'Sin actualizar':loading?'Cargando…':online+' en línea · '+people.length+' '+(people.length===1?'activo hoy':'activos hoy')}</span></div>:<div className="flex items-center justify-between gap-2"><h2 className="flex min-w-0 items-center gap-2 text-sm font-black text-white"><span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[#bbff1f] shadow-[0_0_9px_#bbff1f]"/>En línea</h2><span className="shrink-0 rounded-full border border-[#bbff1f]/20 bg-[#bbff1f]/[.07] px-2.5 py-1 text-[10px] font-black text-[#bbff1f]">{failed||loading?'—':people.length} {people.length===1?'activo hoy':'activos hoy'}</span></div>}
 {!summer&&<p className="mt-1 text-[10px] leading-4 text-white/50">Perfiles activos en el día de hoy · Se actualiza automáticamente.</p>}
 {people.length>0?<div className="relative mt-2.5">
 <div ref={rail} className="pr-presence-rail flex min-w-0 flex-nowrap snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain pb-1" aria-label={desktop?'Perfiles activos':'Deslizá para ver más perfiles'}>
 {shown.map(p=>{
 const name=[p.nombre,p.apellido].filter(Boolean).join(' ')||'Roller',initials=[p.nombre?.[0],p.apellido?.[0]].filter(Boolean).join('').toUpperCase()||'PR'
 const color=failed?'#727781':p.is_online?(summer?'#7fffd4':'#bbff1f'):(summer?'#9a9bc4':'#55d5ff')
 const modes=LIVE_PRESENCE_ENABLED&&!failed?visiblePresenceModes(p):[]
 const devices=[...new Set(modes.map(mode=>mode==='mobile'?'Celular':'Computadora'))]
 const deviceLabel=devices.length?(p.is_online?'En línea desde ':'Última conexión de hoy desde ')+devices.join(' y '):''
 return <div key={p.profile_id} className={'flex min-w-0 flex-col items-center gap-1 text-center '+((!summer&&modes.length?'w-[96px]':summer?'w-[81px]':desktop?'w-[72px]':'w-[55px]')+' shrink-0 snap-start')}>
 <button type="button" onClick={()=>navigate('/app/comunidad/perfil/'+encodeURIComponent(p.profile_id))} className="group flex w-full min-w-0 flex-col items-center gap-1 rounded-lg text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-white" aria-label={name+' · '+(failed?'Estado sin actualizar':p.is_online?'En línea':'Activo hoy')+(summer&&deviceLabel?' · '+deviceLabel:'')}>
 <span style={{borderColor:color}} className={(summer?'pr-presence-portrait '+(p.is_online&&!failed?'pr-presence-live ':''):'')+'relative grid place-items-center rounded-full border-2 bg-[#242b32] p-[2px] transition group-hover:scale-105 '+(summer?'h-[64px] w-[64px]':desktop?'h-[52px] w-[52px]':'h-[45px] w-[45px]')}><span className="relative grid h-full w-full place-items-center overflow-hidden rounded-full bg-[#343b45] text-xs font-black text-white">{initials}{p.foto&&<img src={p.foto} alt="" loading="lazy" className="absolute inset-0 h-full w-full rounded-full object-cover" onError={e=>{e.currentTarget.style.display='none'}}/>}</span>{summer&&devices.length>0&&<span className="rf27-device" title={deviceLabel} aria-hidden="true">{devices.map(device=><DeviceIcon key={device} mobile={device==='Celular'}/>)}</span>}<span style={{backgroundColor:color}} className="absolute bottom-0 left-0 h-3 w-3 rounded-full border-2 border-[#14191e]"/><ProfileAccessory profileId={p.profile_id}/></span>
 <span className={'w-full truncate font-semibold text-white/85 '+(summer||desktop?'text-xs':'text-[10px]')}>{p.nombre||name}</span>
 </button>
 {!summer&&LIVE_PRESENCE_ENABLED&&!failed&&!modes.length&&<span className="text-[9px] leading-tight text-white/35">Sin registrar</span>}
 {!summer&&modes.map(mode=>mode==='pr_next'?<button key={mode} type="button" onClick={()=>setIntro(true)} aria-label={'Descubrir PR NEXT Desktop Edition · '+name} className="flex w-full min-w-0 flex-col items-center rounded-lg border border-amber-300/45 bg-gradient-to-br from-amber-300/15 to-black/20 px-1 py-1.5 text-amber-200 shadow-[0_0_12px_#e7be4920] transition hover:border-amber-200 focus-visible:outline focus-visible:outline-2"><DeviceIcon/>{!p.is_online&&<span className="text-[9px] leading-tight text-white/65">Última de hoy</span>}<span className="text-[10px] font-black tracking-wide">PR NEXT</span><span className="text-[9px] leading-tight">Desktop Edition</span></button>:<span key={mode} className="flex flex-col items-center gap-0.5 text-[10px] leading-tight text-white/65"><DeviceIcon mobile={mode==='mobile'}/>{!p.is_online&&<span className="text-[9px]">Última de hoy</span>}{mode==='mobile'?'Celular':'Computadora'}</span>)}
 </div>
 })}
 </div>
 {canScroll&&<button type="button" aria-label="Ver más perfiles" onClick={()=>{const el=rail.current;if(!el)return;el.scrollTo({left:el.scrollLeft+el.clientWidth>=el.scrollWidth-4?0:el.scrollLeft+el.clientWidth*.8,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}} className="absolute right-0 top-2 grid h-7 w-7 place-items-center rounded-full border border-white/20 bg-[#242b32]/95 text-sm font-bold text-white shadow-lg">›</button>}
 </div>:<p className="mt-2 text-[11px] text-white/50">{loading?'Cargando perfiles…':failed?'No se pudo actualizar la actividad.':'Todavía no hay perfiles activos hoy.'}</p>}
 {!summer&&<div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-white/55"><span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-[#bbff1f]"/>{failed||loading?'—':online} en línea ahora</span><span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-[#55d5ff]"/>Activos hoy</span>{failed&&people.length>0&&<span>No se pudo actualizar</span>}</div>}
 {!summer&&LIVE_PRESENCE_ENABLED&&<p className="mt-2 text-[10px] text-white/50">¡PR NEXT ya está acá! 🖥️ Probá la nueva versión de Punta Rollers desde tu computadora.</p>}
 {intro&&<NextIntro onClose={()=>setIntro(false)}/>}
 </section>
}
