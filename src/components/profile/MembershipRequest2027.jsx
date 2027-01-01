import {useEffect,useState} from 'react'
import {MEMBERSHIP_PLANS,membershipPlan} from '../../lib/membership2027'
const DAY_LABEL={1:'Lunes',3:'Miércoles',6:'Sábado'}
const FIELD={1:'monday_id',3:'wednesday_id',6:'saturday_id'}
const money=n=>'$ '+Number(n).toLocaleString('es-UY',{maximumFractionDigits:0})
const empty={plan:'',monday_id:'',wednesday_id:'',saturday_id:''}
const monthLabel=value=>new Date(value+'T12:00:00').toLocaleDateString('es-UY',{month:'long',year:'numeric'})
const allowedDays=plan=>plan==='standard'?[3,6]:[1,3,6]
const turnLabel=t=>t.title+' · '+String(t.start_time||'').slice(0,5)+'–'+String(t.end_time||'').slice(0,5)+(t.venue==='pista'?' · Pista':' · Aire libre')
function initialForm(data){
 const saved=data.request||{},p=membershipPlan(saved.plan)||membershipPlan(data.due?.modalidad_2027)
 return {plan:p?.id||'',monday_id:saved.monday_id||'',wednesday_id:saved.wednesday_id||'',saturday_id:saved.saturday_id||''}
}
function Turns({title,turns,emptyText}){
 return <div className="pr27-choice-turns"><h3>{title}</h3>{turns.length?<ul>{turns.map(t=><li key={t.id}><b>{DAY_LABEL[t.weekday]||t.title} · {String(t.start_time||'').slice(0,5)}</b><small>{t.title} · {t.venue==='pista'?'Pista':'Aire libre'}{t.weekday===1&&t.effective_from==='2027-01-11'?' · Desde el 11/1':''}</small></li>)}</ul>:<p>{emptyText}</p>}</div>
}
export default function MembershipRequest2027({choice}){
 const data=choice?.data
 if(!data&&choice?.status==='error')return <section className="pr27-choice"><h2>Membresía y horarios</h2><p role="alert">No pudimos verificar tu membresía en este momento. No se cambió ningún dato.</p><button className="pr27-choice-save" onClick={choice.retry}>Volver a consultar</button></section>
 if(!data)return null
 return <ChoiceContent key={data.profile_id+':'+data.periodo} data={data} submit={choice.submit}/>
}
function ChoiceContent({data,submit}){
 const [form,setForm]=useState(()=>initialForm(data)),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('')
 const request=data.request,plan=membershipPlan(form.plan),credited=membershipPlan(data.due?.modalidad_2027),options=Array.isArray(data.turns)?data.turns:[],assigned=Array.isArray(data.assigned)?data.assigned:[]
 const requestTurns=Array.isArray(request?.turns)?request.turns:[]
 const selectedDays=plan?allowedDays(plan.id):[]
 useEffect(()=>{setForm(initialForm(data))},[data.profile_id,data.periodo,request?.updated_at,data.due?.modalidad_2027])
 const valid=Boolean(plan&&selectedDays.every(day=>options.some(t=>Number(t.weekday)===day&&t.enabled===true&&String(t.id)===form[FIELD[day]])))
 const active=['pagado','bonificado','acuerdo'].includes(data.due?.estado)
 const amount=Number(data.due?.monto),standardPrice=Number.isFinite(amount)&&amount>0&&(!credited||credited.id==='standard')?money(amount):'Importe a confirmar'
 function pickPlan(id){setForm(previous=>({...previous,plan:id,monday_id:id==='standard'?'':previous.monday_id}));setMessage('');setError('')}
 async function save(event){
  event.preventDefault();if(busy||!valid||!data.can_request)return
  setBusy(true);setError('');setMessage('')
  try{const saved=await submit(form);setMessage('Tu solicitud llegó a Tesorería. Todavía no es un pago ni una confirmación de horarios.');setForm(p=>({...p,...{plan:saved.plan,monday_id:saved.monday_id||'',wednesday_id:saved.wednesday_id,saturday_id:saved.saturday_id}}))}
  catch(e){setError(e?.message||'No se pudo confirmar la solicitud. Probá nuevamente.')}
  finally{setBusy(false)}
 }
 return <section className="pr27-choice" aria-label="Membresía y horarios">
  <div className="pr27-choice-top"><span>PR CLUB · {monthLabel(data.periodo)}</span><h2>Membresía y horarios</h2><p>{active?'La acreditación de tu mensualidad y los turnos asignados se consultan en esta sección.':'Elegí qué membresía querés y los turnos que preferís.'}</p></div>
  {request&&<div className="pr27-choice-received" role="status"><small>{active?'SOLICITUD REGISTRADA':'SOLICITUD ENVIADA A TESORERÍA'}</small><strong>{membershipPlan(request.plan)?.name||'Membresía'}</strong><p>{active?(credited?.id===request.plan?'La modalidad ya figura acreditada. Los turnos indicados son los que solicitaste.':'La acreditación no coincide con tu solicitud inicial. Consultá con Tesorería.'):'Queda pendiente de acreditación del pago y confirmación de tus horarios.'}</p><Turns title="Horarios solicitados" turns={requestTurns} emptyText="Consultá con Tesorería."/></div>}
  {data.can_request===true&&<form className="pr27-choice-form" onSubmit={save}>
   <fieldset><legend>01 · Elegí tu membresía</legend><div className="pr27-choice-plans">{MEMBERSHIP_PLANS.map(p=><label key={p.id} className={'pr27-choice-plan '+(form.plan===p.id?'is-selected':'')}><input type="radio" name="membership" value={p.id} checked={form.plan===p.id} onChange={()=>pickPlan(p.id)}/><div><strong>{p.name}</strong><small>{p.days.join(' · ')} · {p.turn}</small></div><b>{p.price!==null?money(p.price):standardPrice}</b></label>)}</div></fieldset>
   {plan&&<fieldset><legend>02 · Elegí tus horarios</legend><p>Elegí un turno por cada día de tu membresía, según tu nivel. Los sábados es siempre una sola clase.{plan.id==='vip'?' VIP permite alternar mañana y pista si no podés asistir a tu turno fijo.':''}</p>
    {selectedDays.map(day=><label key={day} className="pr27-choice-field"><span>{DAY_LABEL[day]}{day===1&&data.periodo==='2027-01-01'?' · Desde el 11 de enero':''}</span><select required value={form[FIELD[day]]} disabled={busy} onChange={e=>{setForm(p=>({...p,[FIELD[day]]:e.target.value}));setError('');setMessage('')}}><option value="">Elegí un turno</option>{options.filter(t=>t.enabled===true&&Number(t.weekday)===day).map(t=><option key={t.id} value={t.id}>{turnLabel(t)}</option>)}</select></label>)}
    <small>Clases al aire libre: Estacionamiento La Parada (Parada 2). Pista cerrada: Solís 1169, Maldonado.</small>
   </fieldset>}
   <p className="pr27-choice-disclaimer">No es una compra ni un pago. Tesorería confirmará la modalidad al acreditar tu mensualidad. Tus horarios solo se consideran asignados cuando el equipo los confirma.</p>
   <button type="submit" disabled={busy||!valid} className="pr27-choice-save">{busy?'Guardando solicitud…':request?'Actualizar solicitud':'Enviar solicitud a Tesorería'}</button>
   {error&&<p className="pr27-choice-error" role="alert">{error}</p>}{message&&<p className="pr27-choice-success" role="status">{message}</p>}
  </form>}
  <Turns title="Horarios asignados por Punta Rollers" turns={assigned} emptyText="Todavía no hay horarios asignados en el sistema."/>
  {!data.can_request&&!active&&<p>Consultá con Tesorería para revisar el estado de tu mensualidad.</p>}
 </section>
}
