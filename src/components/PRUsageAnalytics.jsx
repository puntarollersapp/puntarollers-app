import {useEffect,useState} from 'react'
import {useLocation} from 'react-router-dom'
import {useAuth} from '../lib/auth'
import {supabase} from '../lib/supabase'
export const USAGE_SECTIONS={perfil:'Perfil',inicio:'Inicio',rollerfeed:'RollerFeed',awards:'PR Awards',santa:'Amigo Invisible',wrapped:'PR Wrapped',tareas:'PR Tareas',collectibles:'Collectibles',mi_pr:'Mi PR',comunidad:'Comunidad',ranking:'Ranking',ecosistema:'Ecosistema',entrenamiento:'Entrenamiento',insignias:'Insignias',pr_go:'PR GO',rollermap:'RollerMap',prcard:'PR Card',servicios:'Servicios',tienda:'Tienda',contenido:'Contenido',conversometro:'Conversómetro',evolucion:'Mi evolución'}
const routes={'/app/perfil':'perfil','/app/perfil-clasico':'perfil','/app/dashboard':'inicio','/app/actividad':'rollerfeed','/pr-awards':'awards','/app/secret-santa':'santa','/app/wrapped':'wrapped','/app/tareas':'tareas','/app/deberes':'tareas','/app/cartas':'collectibles','/app/mi-pr':'mi_pr','/app/comunidad':'comunidad','/ranking-semanal':'ranking','/app/ecosistema':'ecosistema','/app/ecosistema/active':'ecosistema','/app/ecosistema/orbit':'ecosistema','/app/ecosistema/patch':'ecosistema','/app/entrenamiento':'entrenamiento','/app/insignias':'insignias','/app/pr-go':'pr_go','/app/rollermap':'rollermap','/app/prcard':'prcard','/app/servicios':'servicios','/app/tienda':'tienda','/app/contenido':'contenido','/app/conversometro':'conversometro','/app/evolucion':'evolucion'}
const changed='pr-usage-preference-changed'
export function PRUsageTracker(){
 const {user,loading}=useAuth(),{pathname}=useLocation()
 const section=routes[pathname],uid=user?.id,eligible=Boolean(uid&&user?.role==='alumno'&&user?.accesoHabilitado&&!loading)
 useEffect(()=>{
 if(!eligible||!section)return
 let live=true,sent=false,aggregateSent=false,timer
 function schedule(){clearTimeout(timer);if(!live||sent||document.visibilityState!=='visible')return;timer=setTimeout(async()=>{if(!live||sent||document.visibilityState!=='visible')return;sent=true;const tasks=[supabase.rpc('pr_usage_record',{p_section:section})];if(!aggregateSent){aggregateSent=true;tasks.push(supabase.rpc('pr_usage_record_aggregate',{p_section:section}))}const results=await Promise.allSettled(tasks);for(const result of results){if(result.status==='rejected'||result.value?.error)console.warn('PR Analytics: no se pudo registrar una apertura')}},1500)}
 function preferenceChanged(){sent=false;schedule()}
 schedule();document.addEventListener('visibilitychange',schedule);window.addEventListener(changed,preferenceChanged)
 return()=>{live=false;clearTimeout(timer);document.removeEventListener('visibilitychange',schedule);window.removeEventListener(changed,preferenceChanged)}
 },[uid,eligible,section,pathname])
 return null
}
export function PRUsagePreference(){
 const {user}=useAuth(),uid=user?.id,student=user?.role==='alumno'
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
 useEffect(()=>{let live=true;setData(null);if(!student||!uid)return;supabase.rpc('pr_usage_preference').then(({data,error})=>{if(live&&!error)setData(data)}).catch(()=>{});return()=>{live=false}},[uid,student])
 async function save(enabled){if(busy)return;setBusy(true);setError('');try{const r=await supabase.rpc('pr_usage_preference',{p_enabled:enabled});if(r.error)throw r.error;setData(r.data);window.dispatchEvent(new Event(changed))}catch(e){setError(e.message||'No se pudo guardar la preferencia')}finally{setBusy(false)}}
 if(!student||!data?.eligible)return null
 return <details className="mx-4 my-2 rounded-xl border border-white/10 bg-[#171b23] p-3 text-xs text-white/65" open={data.decided?undefined:true}><summary className="cursor-pointer font-bold text-white/80">Privacidad · medición de uso {data.enabled?'activada':'desactivada'}</summary><p className="mt-2 leading-5">Punta Rollers utiliza contadores generales de aperturas por sección y día, sin guardar tu identidad en esos contadores. Si aceptás la medición individual, el propietario podrá ver tu nombre, foto, secciones abiertas y horarios aproximados de visita durante los últimos 30 días. No registramos conversaciones, textos, ubicaciones ni votos. Es voluntario y no cambia tu acceso. Al desactivar se elimina tu historial de visitas.</p><div className="mt-3 flex flex-wrap gap-2">{!data.enabled&&<button type="button" disabled={busy} onClick={()=>save(true)} className="rounded-lg bg-lime-300 px-3 py-2 font-bold text-black">Tengo 18 años o más y acepto</button>}{(data.enabled||!data.decided)&&<button type="button" disabled={busy} onClick={()=>save(false)} className="rounded-lg border border-white/20 px-3 py-2 font-bold">{data.enabled?'Desactivar y borrar historial':'No, gracias'}</button>}</div>{error&&<p role="alert" className="mt-2 text-rose-200">{error}</p>}</details>
}
