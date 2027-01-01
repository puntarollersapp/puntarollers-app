import {useEffect, useRef, useState} from 'react'

const school='https://ycgxnzeaihuwlwfwalom.supabase.co'
const labels={pending:'Pendiente', approved:'En preparación', delivered:'Entregado', cancelled:'Cancelado'}
const actions={approve:'Aprobar y preparar',deliver:'Marcar entregado',cancel:'Cancelar canje'}
const allowed={pending:['approve','cancel'],approved:['deliver','cancel'],delivered:[],cancelled:[]}
const date=new Intl.DateTimeFormat('es-UY',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Montevideo'})

function validated(data){
 if(typeof data?.enabled!=='boolean'||!Array.isArray(data.orders))throw Error('queue')
 const seen=new Set()
 for(const order of data.orders){
  if(!order||!Object.hasOwn(labels,order.status)||typeof order.id!=='string'||!order.id||
   seen.has(order.id)||!Number.isSafeInteger(order.cost)||order.cost<=0||
   !Number.isSafeInteger(order.createdAt)||!Number.isFinite(new Date(order.createdAt).getTime())||
   !['name','productId','productName'].every(k=>typeof order[k]==='string'&&order[k].trim())||
   !['size','color'].every(k=>order[k]==null||typeof order[k]==='string'))throw Error('order')
  seen.add(order.id)
 }
 return data
}

function Portrait({photo,name}){
 const [failed,setFailed]=useState(false)
 if(!failed&&typeof photo==='string'&&photo.startsWith(school+'/storage/v1/object/sign/')){
  return <img alt="" loading="lazy" className="h-11 w-11 rounded-full object-cover" src={photo} referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>
 }
 return <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-full bg-white/10 font-bold">{name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase()}</span>
}

// This is a presentation guard. The RPC revalidates identity, role, eligibility,
// status and the global switch, independently of the web client.
export default function PRStoreOrders({user,origin,client}){
 if(user?.role!=='admin'||!user.id||origin!==school)return null
 return <Queue key={user.id} client={client}/>
}
function Queue({client}){
 const [view,setView]=useState(null),[error,setError]=useState(false),[open,setOpen]=useState(false)
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState('')
 const lock=useRef(false),life=useRef(0),generation=useRef(0)
 async function refresh(){
  if(lock.current||document.hidden)return
  const seq=++generation.current
  try{
   const {data,error}=await client.rpc('prgo_orders45',{op:'queue',params:{}})
   if(error)throw Error('read')
   if(seq===generation.current){setView(validated(data));setError(false)}
  }catch{
   if(seq===generation.current){setView(null);setError(true)}
  }
 }
 useEffect(()=>{
  ++life.current
  refresh()
  const channel=client.channel?.('prgo-order-invalidation-45')
   ?.on('postgres_changes',{event:'UPDATE',schema:'public',table:'prgo_order_signal45'},refresh)
   .subscribe(status=>{if(status==='SUBSCRIBED')refresh()})
  const timer=setInterval(refresh,15000)
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('online',refresh)
  return ()=>{
   ++life.current;++generation.current
   clearInterval(timer)
   if(channel)void client.removeChannel(channel)
   document.removeEventListener('visibilitychange',refresh)
   window.removeEventListener('online',refresh)
  }
 },[client])
 async function change(order,op){
  if(lock.current||!view?.enabled||!allowed[order.status].includes(op))return
  if(!window.confirm(actions[op]+' · '+order.name+' · '+order.productName+' · '+order.cost+' PR Coins'+
   (op==='cancel'?'\nSe liberan la reserva y las monedas.':'')))return
  const current=life.current
  ++generation.current
  lock.current=true;setBusy(true);setNotice('')
  let confirmed=false
  try{
   const result=await client.rpc('prgo_orders45',{op,params:{id:order.id}})
   confirmed=!result.error
  }catch{/* A failed response does not rule out a committed order. Never replay. */}
  finally{
   lock.current=false
   if(current===life.current){
    setView(null);setBusy(false)
    setNotice(confirmed?'Solicitud procesada. Revisá el estado actualizado.':'Resultado sin confirmar. Revisá el estado antes de continuar.')
    await refresh()
   }
  }
 }
 const orders=view?.orders||[]
 const pending=orders.filter(o=>o.status==='pending').length
 const priority={pending:0,approved:1,delivered:2,cancelled:2}
 const btn='rounded-xl border border-white/20 px-3 py-2 text-xs font-bold disabled:opacity-50'
 return <section aria-label="Canjes PR Store" className="rounded-2xl border border-white/10 bg-[#191e25] p-3 text-white">
  <div className="flex items-center gap-2">
   <button type="button" className="flex-1 text-left" aria-expanded={open} aria-controls="pr-store-orders" onClick={()=>setOpen(v=>!v)}>
    <span className="text-sm font-black">PR Store · Canjes</span>
    <strong role="status" className="ml-2 text-xs text-lime-300">{view?pending+(pending===1?' pendiente':' pendientes'):error?'No disponible':'Consultando…'}</strong>
    <span className="block text-xs text-white/70">{open?'Ocultar solicitudes':'Ver solicitudes e historial'}</span>
   </button>
   <button type="button" disabled={busy} className={btn} onClick={refresh}>Actualizar</button>
  </div>
  {error&&<p role="alert">No se pudo consultar la cola. Revisá tu acceso y actualizá.</p>}
  <div id="pr-store-orders" hidden={!open}>
   {notice&&<p role="status">{notice}</p>}
   {view&&!view.enabled&&<p className="mt-3 text-sm">Canjes apagados · Solo lectura</p>}
   {view&&!orders.length&&<p className="mt-3 text-sm">No hay solicitudes.</p>}
   {[...orders].sort((a,b)=>priority[a.status]-priority[b.status]||b.createdAt-a.createdAt).map(o=>
    <article key={o.id} className="mt-3 rounded-xl bg-black/20 p-3 text-sm">
     <div className="flex items-center gap-3">
      {open&&<Portrait key={o.photo} photo={o.photo} name={o.name}/>}
      <div className="min-w-0 break-words"><strong>{o.name}</strong><p className="text-xs text-white/70">{date.format(o.createdAt)} · {o.id}</p></div>
      <strong className="ml-auto text-xs text-lime-300">{labels[o.status]}</strong>
     </div>
     <p className="mt-2">{o.productName} · {o.cost} PR Coins</p>
     <p className="text-xs text-white/70">{[o.productId,o.size&&'Talle '+o.size,o.color].filter(Boolean).join(' · ')}</p>
     {view.enabled&&allowed[o.status].length>0&&<div className="mt-3 flex flex-wrap gap-2">
      {allowed[o.status].map(op=><button key={op} type="button" disabled={busy} className={btn} onClick={()=>change(o,op)}>{actions[op]}</button>)}
     </div>}
    </article>)}
  </div>
 </section>
}
