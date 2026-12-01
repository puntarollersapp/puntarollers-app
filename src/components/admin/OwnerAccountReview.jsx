import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {useAuth} from '../../lib/auth'
import {supabase} from '../../lib/supabase'
const labels={unlinked:'Sin cuenta vinculada',no_record:'Sin ingreso registrado',inactive:'Sin actividad 30+ días',low:'Sin actividad 7–29 días',recent:'Actividad reciente'}
const dt=v=>v?new Date(v).toLocaleString('es-UY',{timeZone:'America/Montevideo',dateStyle:'short',timeStyle:'short'}):'Sin registro'
export default function OwnerAccountReview({compact=false}){
 const {user}=useAuth(),owner=user?.id==='admin-claudio'&&user?.role==='admin'
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[filter,setFilter]=useState('review'),[search,setSearch]=useState(''),[deleting,setDeleting]=useState(''),[feedback,setFeedback]=useState(null)
 async function load(){setBusy(true);setError('');try{const {data,error}=await supabase.rpc('pr_owner_account_review');if(error)throw error;setData(data)}catch(e){setData(null);setError(e.message||'No se pudo consultar')}finally{setBusy(false)}}
 async function removeAccount(row){
 if(!owner||deleting)return
 setDeleting(row.id);setFeedback(null)
 let attempted=false,initial=null
 try{
 const check=await supabase.rpc('pr_owner_account_delete_check',{p_profile:row.id})
 if(check.error)throw check.error
 initial=check.data
 if(!initial?.profile_exists)throw new Error('El perfil ya no existe. Actualizá la lista.')
 if(initial.blockers?.length)throw new Error(initial.blockers.join(' · '))
 const c=initial.counts||{}
 const lines=['Eliminar definitivamente a '+row.name+'?', '', 'Se eliminará su perfil y acceso seguro, con registros personales asociados.', 'Tesorería: '+(c.mensualidades||0)+' mensualidades y '+(c.pagos||0)+' pagos vinculados. '+(c.movimientos||0)+' movimientos contables se desvincularán para conservar los cierres.', 'Reservas: '+(c.reservas||0)+' · Planes: '+(c.planes||0)+' · Entregas: '+(c.entregas||0)+' · Actividades: '+(c.actividades||0), 'Accesorios: '+(c.accesorios||0)+' · Cartas: '+(c.cartas||0), '', 'Esta acción es irreversible. ¿Confirmás la eliminación?']
 if(!window.confirm(lines.join('\n')))return
 const fresh=await supabase.rpc('pr_owner_account_delete_check',{p_profile:row.id})
 if(fresh.error)throw fresh.error
 if(!fresh.data?.profile_exists||fresh.data.blockers?.length||fresh.data.auth_id!==initial.auth_id||JSON.stringify(fresh.data.counts)!==JSON.stringify(initial.counts))throw new Error('Los registros cambiaron. Revisá y confirmá nuevamente.')
 attempted=true
 const {data,error}=await supabase.functions.invoke('gestionar-usuario-auth',{body:{action:'delete',profile_id:row.id}})
 if(error||!data?.success)throw new Error(data?.error||error?.message||'El servidor no confirmó la eliminación.')
 const verified=await supabase.rpc('pr_owner_account_delete_check',{p_profile:row.id,p_auth:initial.auth_id||null})
 if(verified.error)throw new Error('El servidor informó éxito, pero no se pudo verificar la eliminación: '+verified.error.message)
 const v=verified.data,remaining=Object.entries(v?.counts||{}).filter(([,n])=>Number(n)>0).map(([k,n])=>k+': '+n)
 if(!v||v.profile_exists||v.auth_exists||remaining.length)throw new Error('Eliminación no verificada completamente. '+(v?.profile_exists?'El perfil sigue presente. ':'')+(v?.auth_exists?'La cuenta de acceso sigue presente. ':'')+remaining.join(' · '))
 setFeedback({id:row.id,ok:true,text:row.name+' eliminado. Perfil, acceso y registros vinculados comprobados.'+(data.warning?' Aviso del servidor: '+data.warning:'')})
 }catch(e){setFeedback({id:row.id,ok:false,text:(attempted?'Revisar resultado antes de reintentar: ':'')+(e.message||'No fue posible eliminar')})}
 finally{if(attempted)await load();setDeleting('')}
 }
 useEffect(()=>{if(owner)load();else setData(null)},[owner])
 if(!owner)return null
 const rows=data?.rows||[],count=k=>rows.filter(r=>r.status===k).length,normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),shown=rows.filter(r=>(filter==='all'||(filter==='review'?r.status!=='recent':r.status===filter))&&normalize(r.name).includes(normalize(search)))
 return <section id="revision-cuentas" className="rounded-2xl border border-amber-300/25 bg-[#1c1c23] p-4 space-y-3"><p className="text-[10px] font-black tracking-widest text-amber-200">PR CONTROL · SOLO PROPIETARIO</p><h2 className="text-xl font-black">Cuentas para revisar</h2><p className="text-xs text-white/60">Actividad de la plataforma, no asistencia a clases. Sin eliminación automática.</p><div className="grid grid-cols-2 gap-2">{['unlinked','no_record','inactive','low'].map(k=><button key={k} disabled={busy||!data} onClick={()=>setFilter(k)} className={'rounded-xl border p-3 text-left '+(filter===k?'border-amber-300 bg-amber-300/10':'border-white/10 bg-white/5')}><b className="block text-2xl text-amber-200">{data?count(k):'—'}</b><span className="text-xs text-white/70">{labels[k]}</span></button>)}</div>{error&&<p role="alert" className="text-xs text-rose-200">{error}</p>}{feedback&&<p role={feedback.ok?'status':'alert'} className={'rounded-xl border p-3 text-sm '+(feedback.ok?'border-emerald-300/30 text-emerald-200':'border-rose-300/30 text-rose-200')}>{feedback.text}</p>}{compact?<Link to="/admin/actividad-usuarios#revision-cuentas" className="block rounded-xl bg-amber-300 p-3 text-center text-sm font-black text-black">Revisar cuentas →</Link>:<><div className="flex flex-wrap gap-2"><select value={filter} onChange={e=>setFilter(e.target.value)} className="rounded-xl bg-[#34343c] p-2 text-xs"><option value="review">Todas para revisar</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}<option value="all">Todos los perfiles</option></select><button onClick={load} disabled={busy} className="rounded-xl bg-white/10 px-3 py-2 text-xs">{busy?'Consultando…':'Actualizar'}</button></div><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar por nombre" className="w-full rounded-xl bg-black/30 p-3 text-sm"/><p className="text-xs text-white/50">Historial de ingresos desde {dt(data?.record_start)}. Se combina con último inicio de sesión y presencia. Sin registro no demuestra que nunca haya entrado. Una cuenta sin vínculo puede ser una inscripción nueva. La eliminación directa revisa los registros asociados y requiere confirmación. Los movimientos históricos de caja se desvinculan, no se borran de los cierres.</p><div className="max-h-[650px] overflow-y-auto space-y-2">{shown.map(r=><article key={r.id} className="rounded-xl bg-white/5 p-3"><p className="font-bold text-sm">{r.name||'Sin nombre'}</p><p className="text-xs text-amber-200">{labels[r.status]} · {r.estado||'Sin estado'} · {r.role}</p><p className="mt-2 text-xs text-white/60">Acceso {r.enabled?'habilitado':'no habilitado'} · {r.linked&&r.auth_exists?'Vinculado':'Sin vínculo válido'}</p><p className="text-xs text-white/60">Último ingreso: {dt(r.last_login)}<br/>Última presencia: {dt(r.last_seen)}<br/>Ingresos registrados últimos 30 días: {r.logins30}</p>{r.role==='alumno'&&<Link to={'/admin/alumnos?q='+encodeURIComponent(r.name)} className="mt-2 inline-block text-xs font-bold underline text-amber-200">Buscar en Alumnos →</Link>}<button type="button" disabled={!!deleting||busy} onClick={()=>removeAccount(r)} className="mt-3 flex w-full min-h-11 items-center justify-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 py-2.5 text-sm font-bold text-rose-200 disabled:opacity-50">{deleting===r.id?'Comprobando / eliminando…':'Eliminar definitivamente'}</button>{feedback?.id===r.id&&!feedback.ok&&<p role="alert" className="mt-2 text-xs leading-5 text-rose-200">{feedback.text}</p>}</article>)}{data&&!shown.length&&<p className="text-xs text-white/50">No hay perfiles en este filtro.</p>}</div></>}</section>
}
