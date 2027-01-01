import {useCallback,useEffect,useRef,useState} from 'react'
import {supabase} from '../../lib/supabase'
import {couponRpc} from '../../features/coupons/couponClient'
import {accessWelcomeMessage,accessWelcomeLink,whatsappAccessNumber,whatsappBusinessLink,couponWelcomeMessage} from '../../lib/accessWelcomeWhatsApp'

const prettyDate=iso=>iso?new Date(iso).toLocaleDateString('es-UY',{day:'2-digit',month:'short',year:'numeric',timeZone:'America/Montevideo'}):'—'
const rowKey=row=>row.kind+':'+row.entity
const availableLink=(row,prepared)=>prepared?.key===rowKey(row)&&prepared.phone===whatsappAccessNumber(row.phone)&&Date.now()<prepared.until?prepared.link:''
export default function WelcomeNoticeInbox({kind,refreshKey=0}){
 const [rows,setRows]=useState([]),[busy,setBusy]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[sent,setSent]=useState(false),[query,setQuery]=useState(''),[limit,setLimit]=useState(8),[prepared,setPrepared]=useState(null)
 const android=/Android/i.test(navigator.userAgent)
 const alive=useRef(true),generation=useRef(0)
 const reload=useCallback(async(initial=false)=>{
  const current=++generation.current
  if(initial)setLoading(true)
  const {data,error:err}=await supabase.rpc('pr_welcome_notice_inbox')
  if(!alive.current||current!==generation.current)return
  if(err){setError('No pudimos consultar los avisos. Actualizá e intentá de nuevo.');setRows([]);setPrepared(null)}
  else {setRows(Array.isArray(data)?data:[]);setError('')}
  setLoading(false)
 },[])
 useEffect(()=>{alive.current=true;void reload(true);const refresh=()=>{if(document.visibilityState!=='hidden')void reload()};window.addEventListener('focus',refresh);const timer=setInterval(refresh,30000);return()=>{alive.current=false;generation.current++;clearInterval(timer);window.removeEventListener('focus',refresh)}},[reload,refreshKey])
 const scoped=rows.filter(r=>!kind||r.kind===kind)
 const pending=scoped.filter(r=>!r.sent).length,done=scoped.length-pending
 const normalized=query.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 const visible=scoped.filter(r=>Boolean(r.sent)===sent&&(!normalized||[r.name,r.guardian,r.phone].filter(Boolean).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(normalized)))
 async function mark(row,value){
  if(busy)return
  if(!window.confirm(value?'¿Confirmás que ya enviaste el aviso de '+row.name+' por WhatsApp? Abrir WhatsApp no confirma que se haya enviado.':'¿Volver a marcar el aviso de '+row.name+' como pendiente?'))return
  setBusy(rowKey(row));setNotice('');setError('')
  try{
   const {data,error:err}=await supabase.rpc('pr_welcome_notice_mark',{p_kind:row.kind,p_entity:row.entity,p_sent:value})
   if(err||!data?.ok)throw new Error('No se pudo confirmar el estado del aviso.')
   setPrepared(null)
   await reload()
   setNotice(value?'Aviso confirmado como enviado.':'Aviso nuevamente pendiente.')
  }catch(e){setError(e.message)}finally{setBusy('')}
 }
 async function generate(row){
  if(busy||row.kind!=='coupon'||row.sent||!whatsappAccessNumber(row.phone))return
  if(!window.confirm('¿Verificaste que el teléfono mostrado pertenece a '+(row.guardian||row.name)+'? Se creará un acceso privado de un solo uso válido por 48 horas. No lo reenvíes.'))return
  setBusy(rowKey(row));setError('');setNotice('');setPrepared(null)
  try{
   // No stored or automatic recovery tokens. Explicit guardian confirmation and one RPC only.
   const token=await couponRpc('issue_recovery',{p_card:row.entity})
   if(!/^[a-f0-9]{64}$/i.test(token))throw new Error('No se recibió un enlace válido.')
   if(alive.current)setPrepared({key:rowKey(row),phone:whatsappAccessNumber(row.phone),link:'https://www.puntarollers.com/cuponeras#activar='+token,until:Date.now()+48*60*60*1000})
  }catch(e){setError(e.message)}finally{setBusy('')}
 }
 async function copy(message){try{await navigator.clipboard.writeText(message);setNotice('Mensaje copiado. Pegalo únicamente en el chat de la persona indicada.')}catch{setError('No se pudo copiar el mensaje. Probá abrir WhatsApp.')}}
 return <section id="pr-welcome-notice-inbox" className="space-y-3 rounded-[24px] border border-emerald-300/25 bg-gradient-to-br from-[#12261d] to-[#141b20] p-4 text-white" aria-label="Avisos de acceso por WhatsApp">
  <header className="flex items-start justify-between gap-3">
   <div><p className="text-[10px] font-black uppercase tracking-[.2em] text-emerald-300">PR CONTROL · COMUNICACIÓN</p><h2 className="mt-1 text-xl font-black tracking-tight">Avisos de acceso</h2><p className="mt-1 text-xs leading-5 text-white/65">Perfiles o cuponeras activos. Prepará cada mensaje y confirmá el envío después desde acá.</p></div>
   <span className="shrink-0 rounded-xl bg-emerald-400/15 px-3 py-2 text-center"><b className="block text-xl font-black text-emerald-200">{loading?'—':pending}</b><span className="text-[10px] font-bold text-white/75">pendientes</span></span>
  </header>
  <div className="grid grid-cols-2 gap-2"><button type="button" onClick={()=>{setSent(false);setLimit(8);setPrepared(null)}} aria-pressed={!sent} className={'rounded-xl px-3 py-3 text-xs font-black '+(!sent?'bg-lime-300 text-black':'bg-white/10 text-white')}>Pendientes ({pending})</button><button type="button" onClick={()=>{setSent(true);setLimit(8);setPrepared(null)}} aria-pressed={sent} className={'rounded-xl px-3 py-3 text-xs font-black '+(sent?'bg-lime-300 text-black':'bg-white/10 text-white')}>Confirmados ({done})</button></div>
  <div className="flex gap-2"><input type="search" value={query} onChange={e=>{setQuery(e.target.value);setLimit(8)}} placeholder="Buscar alumno o responsable…" aria-label="Buscar aviso" className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/25 px-3 py-3 text-sm text-white"/><button type="button" disabled={loading||Boolean(busy)} onClick={()=>void reload(true)} className="rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold">Actualizar</button></div>
  {error&&<p role="alert" className="rounded-xl bg-amber-300/10 p-3 text-xs text-amber-100">{error}</p>}
  {notice&&<p role="status" className="rounded-xl bg-emerald-300/10 p-3 text-xs text-emerald-100">{notice}</p>}
  {loading?<p className="py-5 text-sm text-white/55">Cargando avisos…</p>:!visible.length?<p className="rounded-xl border border-white/10 bg-black/20 p-4 text-sm text-white/70">{sent?'No hay avisos confirmados para esta búsqueda.':'No hay avisos pendientes para esta búsqueda.'}</p>:visible.slice(0,limit).map(row=>{
   const phone=whatsappAccessNumber(row.phone),coupon=row.kind==='coupon',key=rowKey(row),link=coupon?availableLink(row,prepared):''
   const draft=coupon?(link?couponWelcomeMessage({name:row.name,guardian:row.guardian,active:true,link}):''):accessWelcomeMessage(row.name)
   const href=draft&&phone?coupon?whatsappBusinessLink(phone,draft,android):android?whatsappBusinessLink(phone,draft,true):accessWelcomeLink(phone,row.name):''
   return <article key={key} className="rounded-2xl border border-white/10 bg-black/25 p-3">
    <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-[10px] font-black uppercase tracking-wider text-emerald-300">{coupon?'PR FLEX · Cuponera':'Alta de alumno · PR'}</p><p className="mt-1 break-words text-base font-black">{row.name}</p>{coupon&&row.guardian&&<p className="text-xs text-white/65">Responsable: {row.guardian}</p>}<p className="mt-1 text-xs text-white/65">{phone?row.phone:'Teléfono no válido · revisar ficha'} · {prettyDate(row.activated_at)}</p></div><span className={'shrink-0 rounded-lg px-2 py-1 text-[10px] font-black '+(row.sent?'bg-emerald-500/15 text-emerald-200':'bg-amber-300/10 text-amber-200')}>{row.sent?'ENVIADO':'PENDIENTE'}</span></div>
    {row.sent?<><p className="mt-3 text-xs text-white/60">Confirmado el {prettyDate(row.sent_at)}</p><button type="button" disabled={Boolean(busy)} onClick={()=>void mark(row,false)} className="mt-2 w-full rounded-xl border border-white/15 px-3 py-3 text-xs font-bold">↩ Volver a pendiente</button></>:<div className="mt-3 grid gap-2">
     {coupon&&!link&&phone&&<button type="button" disabled={Boolean(busy)} onClick={()=>void generate(row)} className="rounded-xl bg-[#25D366] px-3 py-3 text-center text-sm font-black text-black">{busy===key?'Preparando…':'Generar enlace privado y preparar WhatsApp'}</button>}
     {href&&<a href={href} rel="noopener noreferrer" className="rounded-xl bg-[#25D366] px-3 py-3 text-center text-sm font-black text-black">{android?'Abrir WhatsApp Business ↗':'Abrir WhatsApp ↗'}</a>}
     {draft&&phone&&<button type="button" onClick={()=>void copy(draft)} className="rounded-xl border border-white/15 px-3 py-2.5 text-xs font-bold">Copiar mensaje completo</button>}
     {coupon&&link&&<p className="text-[11px] leading-4 text-white/60">Acceso privado listo. Conservá el destinatario indicado; válido 48 horas y de un solo uso. Volvé a generarlo solo si necesitás reemplazarlo.</p>}
     <button type="button" disabled={Boolean(busy)} onClick={()=>void mark(row,true)} className="rounded-xl border border-emerald-300/25 bg-emerald-300/5 px-3 py-3 text-xs font-black text-emerald-100">✓ Confirmar que ya envié</button>
    </div>}
   </article>
  })}
  {visible.length>limit&&<button type="button" onClick={()=>setLimit(v=>v+8)} className="w-full rounded-xl border border-white/15 p-3 text-xs font-bold">Ver más ({visible.length-limit})</button>}
  <p className="text-[10px] leading-4 text-white/55">Los avisos permanecen pendientes hasta tu confirmación. No sabemos si un mensaje anterior fue enviado: si ya lo hiciste, confirmalo acá. Nunca enviamos automáticamente.</p>
 </section>
}
