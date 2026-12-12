import {useEffect,useState,useRef} from 'react'
import {useLocation} from 'react-router-dom'
import {useAuth} from '../lib/auth'
import {supabase} from '../lib/supabase'
export const USAGE_SECTIONS={perfil:'Perfil',inicio:'Inicio',rollerfeed:'RollerFeed',awards:'PR Awards',santa:'Amigo Invisible',wrapped:'PR Wrapped',tareas:'PR Tareas',collectibles:'Collectibles',mi_pr:'Mi PR',comunidad:'Comunidad',ranking:'Ranking',ecosistema:'Ecosistema',entrenamiento:'Entrenamiento',insignias:'Insignias',pr_go:'PR GO',rollermap:'RollerMap',prcard:'PR Card',servicios:'Servicios',tienda:'Tienda',contenido:'Contenido',conversometro:'Conversómetro',evolucion:'Mi evolución'}
const routes={'/app/perfil':'perfil','/app/perfil-clasico':'perfil','/app/dashboard':'inicio','/app/actividad':'rollerfeed','/pr-awards':'awards','/app/secret-santa':'santa','/app/wrapped':'wrapped','/app/tareas':'tareas','/app/deberes':'tareas','/app/cartas':'collectibles','/app/mi-pr':'mi_pr','/app/comunidad':'comunidad','/ranking-semanal':'ranking','/app/ecosistema':'ecosistema','/app/ecosistema/active':'ecosistema','/app/ecosistema/orbit':'ecosistema','/app/ecosistema/patch':'ecosistema','/app/entrenamiento':'entrenamiento','/app/insignias':'insignias','/app/pr-go':'pr_go','/app/rollermap':'rollermap','/app/prcard':'prcard','/app/servicios':'servicios','/app/tienda':'tienda','/app/contenido':'contenido','/app/conversometro':'conversometro','/app/evolucion':'evolucion'}
const changed='pr-usage-preference-changed'
const informedThisPage=new Set() // An inline disclosure must be rendered before default-on measurement starts.
export function PRUsageTracker(){
 const {user,loading}=useAuth(),{pathname}=useLocation()
 const section=routes[pathname],uid=user?.id,eligible=Boolean(uid&&user?.role==='alumno'&&user?.accesoHabilitado&&!loading)
 useEffect(()=>{
 if(!eligible||!section)return
 let live=true,sent=false,aggregateSent=false,timer
 function schedule(){clearTimeout(timer);if(!live||sent||document.visibilityState!=='visible')return;timer=setTimeout(async()=>{if(!live||sent||document.visibilityState!=='visible')return;sent=true;const tasks=[supabase.rpc(informedThisPage.has(uid)?'pr_usage_record_informed':'pr_usage_record',{p_section:section})];if(!aggregateSent){aggregateSent=true;tasks.push(supabase.rpc('pr_usage_record_aggregate',{p_section:section}))}const results=await Promise.allSettled(tasks);for(const result of results){if(result.status==='rejected'||result.value?.error)console.warn('PR Analytics: no se pudo registrar una apertura')}},1500)}
 function preferenceChanged(){sent=false;schedule()}
 schedule();document.addEventListener('visibilitychange',schedule);window.addEventListener(changed,preferenceChanged)
 return()=>{live=false;clearTimeout(timer);document.removeEventListener('visibilitychange',schedule);window.removeEventListener(changed,preferenceChanged)}
 },[uid,eligible,section,pathname])
 return null
}
export function PRUsagePreference({profile=false}){
 const {user}=useAuth(),uid=user?.id,student=user?.role==='alumno'
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[showNotice,setShowNotice]=useState(()=>!informedThisPage.has(uid))
 const noticeRef=useRef(null)
 useEffect(()=>{setShowNotice(!informedThisPage.has(uid))},[uid])
 useEffect(()=>{let live=true;setData(null);if(!student||!uid)return;supabase.rpc('pr_usage_preference').then(({data,error})=>{if(live&&!error)setData(data)}).catch(()=>{});return()=>{live=false}},[uid,student])
 async function save(enabled){if(busy)return;setBusy(true);setError('');try{const r=await supabase.rpc('pr_usage_preference',{p_enabled:enabled});if(r.error)throw r.error;setData(r.data);window.dispatchEvent(new Event(changed))}catch(e){setError(e.message||'No se pudo guardar la preferencia')}finally{setBusy(false)}}
 useEffect(()=>{if(!uid||!student||!data?.eligible||(!profile&&!showNotice)||informedThisPage.has(uid)||!noticeRef.current)return;let alive=true,timer,visible=false;const mark=()=>{clearTimeout(timer);if(!visible||document.visibilityState!=='visible')return;timer=setTimeout(()=>{if(!alive||!visible||document.visibilityState!=='visible')return;informedThisPage.add(uid);window.dispatchEvent(new Event(changed))},500)};const observer=new IntersectionObserver(([entry])=>{visible=Boolean(entry?.isIntersecting&&entry.intersectionRatio>=.5);mark()},{threshold:[0,.5,1]});observer.observe(noticeRef.current);document.addEventListener('visibilitychange',mark);return()=>{alive=false;clearTimeout(timer);observer.disconnect();document.removeEventListener('visibilitychange',mark)}},[uid,student,data?.eligible,profile,showNotice])
 if(!student||!data?.eligible||(!profile&&!showNotice))return null
 const active=Boolean(data.automatic)
 return <div ref={noticeRef} className={"mx-4 my-2 rounded-xl border border-white/10 p-3 text-xs text-white/75 "+(profile?"bg-white/[.025]":"bg-[#171b23]")}><p className="font-bold">PR Analytics · Uso de la plataforma</p><p className="mt-1 leading-5">{active?'Registramos automáticamente las secciones que abrís y sus horarios para mejorar Punta Rollers. El propietario puede consultar tu nombre y foto junto con esos datos durante 30 días.':'El registro individual está desactivado. Solo contabilizamos aperturas generales sin asociarlas a tu identidad.'} No registramos conversaciones, textos, ubicaciones ni votos.</p><details className="mt-2"><summary className="cursor-pointer text-white/65">Información y opciones de privacidad</summary><p className="mt-2 leading-5">Podés cambiar esta configuración desde tu perfil. No afecta tu acceso ni las funciones del servicio.</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={()=>save(!active)} className="rounded-lg border border-white/20 px-3 py-2 font-bold">{active?'Desactivar y borrar historial individual':'Activar registro individual'}</button></div></details>{error&&<p role="alert" className="mt-2 text-rose-200">{error}</p>}</div>
}
