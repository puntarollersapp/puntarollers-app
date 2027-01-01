import {useEffect,useRef,useState} from 'react'
import {supabase} from '../../lib/supabase'
import {MEMBERSHIP_PLANS,membershipPlan} from '../../lib/membership2027'

const METHODS=['Transferencia Claudio','Transferencia Lucía','Mercado Pago','Efectivo','Otro']
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Montevideo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const fmt=value=>new Intl.NumberFormat('es-UY',{style:'currency',currency:'UYU',maximumFractionDigits:2}).format(value)
const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const cents=value=>/^\d+(?:\.\d{1,2})?$/.test(String(value||''))&&Number(value)<=1000000?Math.round(Number(value)*100):null
const baseFor=(candidate,plan)=>membershipPlan(plan)?.price??Number(candidate?.standard_base||0)
function Member({candidate,plan,setPlan,amount,setAmount,disabled}){
 if(!candidate)return null
 const base=baseFor(candidate,plan)
 const paid=cents(amount)
 return <section className="rounded-2xl border border-white/10 bg-[#121b20] p-4">
  <div className="flex items-center gap-3"><div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-white/10 grid place-items-center text-xs font-bold">{candidate.photo?<img className="h-full w-full object-cover" src={candidate.photo} alt=""/>:candidate.name?.slice(0,1)}</div><div className="min-w-0"><h4 className="break-words font-black">{candidate.name}</h4><p className="text-[11px] text-white/55">Cuenta individual · conserva su modalidad</p></div></div>
  <label className="mt-3 block text-xs font-bold text-white/80">Membresía del alumno<select disabled={disabled||Boolean(candidate.plan)} value={plan||''} onChange={e=>{setPlan(e.target.value);setAmount('')}} className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-3 text-sm"><option value="">Seleccionar modalidad</option>{MEMBERSHIP_PLANS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
  {candidate.plan&&<p className="mt-1 text-[10px] text-lime-200">Modalidad ya registrada; no se modifica al vincular.</p>}
  {plan&&<div className="mt-3 grid grid-cols-2 gap-2">
    <div className="rounded-xl bg-black/25 p-3"><p className="text-xs text-white/65">Cuota de referencia</p><p className="mt-1 font-black tabular-nums">{fmt(base)}</p></div>
    <label className="block text-xs font-bold text-white/80">Importe recibido (UYU)<input type="number" inputMode="decimal" min="0.01" max={base} step="0.01" value={amount} disabled={disabled} onChange={e=>setAmount(e.target.value)} placeholder="Indicar importe" className="mt-1 w-full min-w-0 rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-base font-bold"/></label>
  </div>}
  {plan&&paid!==null&&paid>0&&paid<=Math.round(base*100)&&<p className="mt-2 text-xs font-bold text-lime-200">Descuento confirmado: {fmt(base-paid/100)}</p>}
 </section>
}
export default function PaymentFamily2027({firstProfile,periodo,busy=false,onClose,onSuccess,onWorkingChange}){
 const [candidates,setCandidates]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState('')
 const [query,setQuery]=useState(''),[secondId,setSecondId]=useState('')
 const [firstPlan,setFirstPlan]=useState(''),[secondPlan,setSecondPlan]=useState('')
 const [firstAmount,setFirstAmount]=useState(''),[secondAmount,setSecondAmount]=useState('')
 const [received,setReceived]=useState(''),[method,setMethod]=useState(''),[reason,setReason]=useState('')
 const [saving,setSaving]=useState(false),[uncertain,setUncertain]=useState(false)
 const request=useRef(null),lock=useRef(false)
 const firstId=String(firstProfile?.id||'')
 useEffect(()=>{
  let alive=true;setLoading(true);setCandidates([]);setError('');setSecondId('');setFirstAmount('');setSecondAmount('');setReceived('');setReason('');setMethod('');request.current=null;setUncertain(false)
  supabase.rpc('pr_finance_family_candidates_2027',{p_periodo:periodo}).then(({data,error})=>{
   if(!alive)return
   if(error||!Array.isArray(data)){setError('No se pudo verificar a los integrantes habilitados. Actualizá Tesorería.');setLoading(false);return}
   setCandidates(data);setFirstPlan(data.find(p=>p.id===firstId)?.plan||'');setSecondPlan('');setLoading(false)
  }).catch(()=>{if(alive){setError('No se pudo consultar el padrón de adultos habilitados.');setLoading(false)}})
  return()=>{alive=false}
 },[firstId,periodo])
 const first=candidates.find(p=>p.id===firstId),second=candidates.find(p=>p.id===secondId)
 const b1=first?baseFor(first,firstPlan):0,b2=second?baseFor(second,secondPlan):0
 const a1=cents(firstAmount),a2=cents(secondAmount),total=cents(received)
 const discount=Math.round((b1+b2)*100)-(a1??0)-(a2??0)
 const valid=Boolean(first&&second&&first.id!==second.id&&membershipPlan(firstPlan)&&membershipPlan(secondPlan)&&
   b1>0&&b2>0&&a1!==null&&a1>0&&a1<=Math.round(b1*100)&&a2!==null&&a2>0&&a2<=Math.round(b2*100)&&
   total===a1+a2&&discount>0&&METHODS.includes(method)&&reason.trim().length>=5&&reason.trim().length<=250)
 const disabled=busy||saving||uncertain
 async function submit(){
  if(busy||lock.current||!valid)return
  const payload={p_periodo:periodo,p_fecha_pago:today(),p_metodo:method,p_motivo:reason.trim(),p_total_pagado:total/100,
   p_integrantes:[{id:first.id,plan:firstPlan,base:b1,amount:a1/100},{id:second.id,plan:secondPlan,base:b2,amount:a2/100}]}
  const snapshot=JSON.stringify(payload)
  if(uncertain&&request.current?.snapshot!==snapshot){setError('La solicitud anterior debe verificarse con los mismos datos.');return}
  if(!request.current||request.current.snapshot!==snapshot)request.current={snapshot,id:crypto.randomUUID()}
  if(!window.confirm('Confirmá únicamente si recibiste '+fmt(total/100)+' para ambos alumnos:\n'+first.name+' · '+membershipPlan(firstPlan).name+' · '+fmt(a1/100)+'\n'+second.name+' · '+membershipPlan(secondPlan).name+' · '+fmt(a2/100)+'\nDescuento total: '+fmt(discount/100)+'\nMétodo: '+method+'\nMotivo: '+reason.trim()+'\nSe acreditarán las dos mensualidades en forma conjunta.'))return
  lock.current=true;setSaving(true);onWorkingChange?.(true);setError('')
  try{
   const {data,error}=await supabase.rpc('pr_registrar_mensualidad_familiar_2027',{...payload,p_request_id:request.current.id})
   if(error||!data?.ok||data.count!==2)throw error||new Error('Resultado sin confirmar')
   setUncertain(false);request.current=null;onSuccess?.(data)
  }catch(e){setUncertain(true);setError('No se confirmó el cobro familiar. Verificá en Tesorería antes de ingresar otro cobro. Podés reintentar con estos mismos datos sin duplicar registros. '+String(e?.message||''))}
  finally{lock.current=false;setSaving(false);onWorkingChange?.(false)}
 }
 return <div className="space-y-3" aria-label="Cobro núcleo familiar">
  <div className="rounded-2xl border border-lime-300/25 bg-[#202a1d] p-4"><p className="text-[10px] font-black uppercase tracking-widest text-lime-300">PR 2027 · Núcleo familiar</p><h3 className="mt-1 text-xl font-black">Dos cuentas, un pago</h3><p className="mt-2 text-xs leading-5 text-white/75">Buscá al segundo integrante adulto. Ingresá los dos importes reales y confirmá una sola acreditación. Cada alumno conserva su propia membresía. No se aplica ningún descuento automáticamente ni a otros meses.</p></div>
  {loading?<p className="text-sm text-white/65">Verificando cuentas y mensualidades pendientes…</p>:!first?<p role="status" className="rounded-xl bg-amber-300/10 p-3 text-sm text-amber-200">La primera ficha no es elegible. Debe tener edad adulta verificable, su cuenta vinculada y una mensualidad pendiente; no se incluyen Kids, exentos, fichas manuales ni personalizadas.</p>:<>
   <Member candidate={first} plan={firstPlan} setPlan={setFirstPlan} amount={firstAmount} setAmount={setFirstAmount} disabled={disabled}/>
   <label className="block rounded-xl border border-white/10 bg-black/25 p-3 text-xs font-bold text-white/75">Buscar segundo integrante<input type="search" disabled={disabled} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nombre del alumno" className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-base"/></label>
   {!second&&query.trim()&&<div className="max-h-52 overflow-y-auto rounded-xl border border-white/10 bg-black/25 p-2">{candidates.filter(p=>p.id!==firstId&&normalize(p.name).includes(normalize(query))).slice(0,20).map(p=><button type="button" disabled={disabled} key={p.id} onClick={()=>{setSecondId(p.id);setSecondPlan(p.plan||'');setSecondAmount('')}} className="w-full rounded-lg p-3 text-left text-sm font-bold hover:bg-white/10">{p.name}</button>)}{!candidates.some(p=>p.id!==firstId&&normalize(p.name).includes(normalize(query)))&&<p className="p-3 text-xs text-white/65">No hay integrantes habilitados con esa búsqueda.</p>}</div>}
   {second&&<><button type="button" disabled={disabled} onClick={()=>{setSecondId('');setSecondPlan('');setSecondAmount('')}} className="text-xs font-bold text-lime-200 underline">Cambiar segundo integrante</button><Member candidate={second} plan={secondPlan} setPlan={setSecondPlan} amount={secondAmount} setAmount={setSecondAmount} disabled={disabled}/></>}
   {second&&<section className="space-y-3 rounded-2xl border border-lime-300/25 bg-black/25 p-4">
    <div className="flex items-center justify-between gap-2 text-xs text-white/75"><span>Importe sin descuento</span><b>{fmt(b1+b2)}</b></div>
    <div className="flex items-center justify-between gap-2 text-xs text-white/75"><span>Descuento total</span><b className="text-lime-200">{firstAmount&&secondAmount?fmt(discount/100):'—'}</b></div>
    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3"><span className="font-bold">Total a acreditar</span><b className="text-2xl font-black text-emerald-300 tabular-nums">{a1!==null&&a2!==null?fmt((a1+a2)/100):'—'}</b></div>
    <label className="block text-xs font-bold text-white/80">Total efectivamente recibido (UYU)<input disabled={disabled} type="number" step="0.01" min="0.01" inputMode="decimal" value={received} onChange={e=>setReceived(e.target.value)} placeholder="Confirmá el importe de transferencia" className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 p-3 text-base font-bold"/></label>
    <label className="block text-xs font-bold text-white/80">Método de pago<select disabled={disabled} value={method} onChange={e=>setMethod(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 p-3 text-sm"><option value="">Seleccionar método</option>{METHODS.map(m=><option key={m}>{m}</option>)}</select></label>
    <label className="block text-xs font-bold text-white/80">Motivo del descuento<textarea disabled={disabled} value={reason} onChange={e=>setReason(e.target.value)} maxLength={250} placeholder="Ej.: descuento familiar acordado por este mes" className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 p-3 text-sm"/></label>
    <button type="button" disabled={!valid||busy||saving} onClick={submit} className="w-full rounded-xl bg-emerald-400 px-4 py-4 text-sm font-black text-black disabled:opacity-40">{saving?'Acreditando los dos…':uncertain?'Reintentar la misma acreditación':'Confirmar y acreditar las dos mensualidades'}</button>
    <p className="text-[10px] leading-4 text-white/55">El sistema no cobra una segunda vez. Solo registra un pago que ya recibiste. No se modifica el próximo mes.</p>
   </section>}
  </>}
  {error&&<p role="alert" className="rounded-xl bg-amber-400/10 p-3 text-xs text-amber-200">{error}</p>}
  <button type="button" disabled={saving||busy} onClick={onClose} className="w-full rounded-xl border border-white/15 px-4 py-3 text-xs font-black">{uncertain?'Cerrar y verificar en Tesorería':'Volver al pago individual'}</button>
 </div>
}

export function PaymentFamilyCorrection2027({mensualidadId,busy=false,onClose,onSuccess,onWorkingChange}){
 const [detail,setDetail]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[saving,setSaving]=useState(false),[uncertain,setUncertain]=useState(false)
 const [amounts,setAmounts]=useState({}),[total,setTotal]=useState(''),[method,setMethod]=useState(''),[reason,setReason]=useState('')
 const request=useRef(null),lock=useRef(false)
 useEffect(()=>{
  let active=true;setLoading(true);setError('');setDetail(null);setUncertain(false);request.current=null
  supabase.rpc('pr_finance_family_correction_detail_2027',{p_mensualidad_id:mensualidadId}).then(({data,error})=>{
   if(!active)return
   if(error||!data||!Array.isArray(data.members)||data.members.length!==2){setError('No se pudo verificar el vínculo familiar.');setLoading(false);return}
   setDetail(data);setAmounts(Object.fromEntries(data.members.map(p=>[p.id,String(p.amount)])));setMethod(data.method);setTotal(String(data.total));setReason('');setLoading(false)
  }).catch(()=>{if(active){setError('No se pudo verificar el vínculo familiar.');setLoading(false)}})
  return()=>{active=false}
 },[mensualidadId])
 const members=detail?.members||[]
 const sum=members.reduce((n,p)=>n+(cents(amounts[p.id])??0),0)
 const valid=members.length===2&&members.every(p=>cents(amounts[p.id])>0&&cents(amounts[p.id])<=Math.round(Number(p.base)*100))&&sum===cents(total)&&METHODS.includes(method)&&reason.trim().length>=5&&reason.trim().length<=250&&
  (method!==detail.method||members.some(p=>Math.round(Number(p.amount)*100)!==cents(amounts[p.id])))
 const disabled=busy||saving||uncertain
 async function correct(){
  if(lock.current||busy||!valid)return
  const payload={p_family_id:detail.family_id,p_revision:detail.revision,p_total:sum/100,p_metodo:method,p_motivo:reason.trim(),p_amounts:members.map(p=>({id:p.id,amount:cents(amounts[p.id])/100}))}
  const snapshot=JSON.stringify(payload)
  if(uncertain&&request.current?.snapshot!==snapshot){setError('Reintentá con los mismos datos o verificá el pago primero.');return}
  if(!request.current||request.current.snapshot!==snapshot)request.current={snapshot,id:crypto.randomUUID()}
  if(!window.confirm('¿Confirmás la corrección conjunta de estos dos pagos?\n'+members.map(p=>p.name+' · '+fmt(Number(p.amount))+' → '+fmt(cents(amounts[p.id])/100)).join('\n')+'\nTotal corregido: '+fmt(sum/100)+'\nMétodo: '+method+'\nMotivo: '+reason.trim()+'\nNo se genera un nuevo ingreso; se corrigen ambos movimientos y se conserva el historial.'))return
  lock.current=true;setSaving(true);onWorkingChange?.(true);setError('')
  try{
   const {data,error}=await supabase.rpc('pr_finance_correct_family_2027',{...payload,p_request_id:request.current.id})
   if(error||!data?.ok)throw error||new Error('Resultado sin confirmar')
   setUncertain(false);request.current=null;onSuccess?.(data)
  }catch(e){setUncertain(true);setError('No se confirmó la corrección. Verificá primero el pago o reintentá con exactamente los mismos datos. '+String(e?.message||''))}
  finally{lock.current=false;setSaving(false);onWorkingChange?.(false)}
 }
 return <div className="space-y-3" aria-label="Corregir núcleo familiar">
  <section className="rounded-2xl border border-amber-300/25 bg-amber-300/[.08] p-4"><p className="text-[10px] font-black uppercase tracking-widest text-amber-300">Dirección · Conciliación</p><h3 className="mt-1 font-black">Corregir núcleo familiar</h3><p className="mt-1 text-xs leading-5 text-white/75">Corregí únicamente el importe realmente recibido o el método. Las modalidades y el período se conservan. Los dos movimientos se ajustan juntos, sin generar nuevos ingresos.</p></section>
  {loading?<p className="text-xs text-white/60">Verificando los dos pagos…</p>:detail&&<>
   {members.map(p=><div key={p.id} className="rounded-xl border border-white/10 bg-black/25 p-3"><h4 className="font-black">{p.name}</h4><p className="mt-1 text-xs text-white/65">{membershipPlan(p.plan)?.name} · Cuota base {fmt(Number(p.base))} · Acreditado {fmt(Number(p.amount))}</p><label className="mt-2 block text-xs font-bold">Importe corregido (UYU)<input disabled={disabled} type="number" min=".01" max={p.base} step=".01" inputMode="decimal" value={amounts[p.id]??''} onChange={e=>setAmounts(v=>({...v,[p.id]:e.target.value}))} className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 p-3 text-base"/></label></div>)}
   <div className="flex items-center justify-between rounded-xl bg-white/5 p-3"><span className="text-xs font-bold">Total corregido</span><b className="text-xl text-emerald-200">{fmt(sum/100)}</b></div>
   <label className="block text-xs font-bold">Total real confirmado<input disabled={disabled} type="number" min=".01" step=".01" inputMode="decimal" value={total} onChange={e=>setTotal(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 p-3 text-base"/></label>
   <label className="block text-xs font-bold">Método<select disabled={disabled} value={method} onChange={e=>setMethod(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 p-3">{METHODS.map(m=><option key={m}>{m}</option>)}</select></label>
   <label className="block text-xs font-bold">Motivo de la corrección<textarea disabled={disabled} value={reason} maxLength={250} onChange={e=>setReason(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 p-3"/></label>
   <button type="button" disabled={!valid||busy||saving} onClick={correct} className="w-full rounded-xl bg-amber-400 px-4 py-3 font-black text-black disabled:opacity-40">{saving?'Guardando…':uncertain?'Reintentar misma corrección':'Confirmar corrección conjunta'}</button>
   <p className="text-[10px] text-white/55">Los recibos ya enviados no se vuelven a enviar automáticamente; el historial queda disponible para revisión.</p>
  </>}
  {error&&<p role="alert" className="rounded-xl bg-amber-400/10 px-3 py-2 text-xs text-amber-200">{error}</p>}
  <button type="button" disabled={saving||busy} onClick={onClose} className="w-full rounded-xl border border-white/15 px-4 py-3 text-xs font-black">Cerrar</button>
 </div>
}
