import MembershipClassValue from '../MembershipClassValue'
import {membershipCardState} from '../../lib/membership2027'
import './membership-2027.css'

const icon='/pr-app-icons-2027/icon-192.png'
const money=amount=>'$ '+Number(amount).toLocaleString('es-UY')+' / mes'
const printTier={standard:'01',libre:'02',vip:'03'}
export default function Membership2027({due,paymentStatus}){
 const state=membershipCardState(due,paymentStatus),plan=state.plan
 if(!plan){
  // No named plan or benefits without an explicit, active accreditation.
  const personal=state.kind==='personal',active=paymentStatus?.badge==='ACTIVA'
  const title=paymentStatus?.title||'Estado en revisión'
  return <section id="pr-membresia" className="pr27-membership pr27-membership--status" aria-label="Estado de tu membresía">
   <div className="pr27-membership-cap"><span>PR MEMBERSHIP / 2027</span><b>{active?'ACCESO VIGENTE':'CONSULTÁ TU ESTADO'}</b></div>
   <div className="pr27-membership-face"><img src={icon} alt=""/><div><small>{personal?'CLASES PERSONALIZADAS':'TU ESTADO ACTUAL'}</small><h2>{title}</h2><p>{paymentStatus?.description||'Tu modalidad se confirma con el registro correspondiente.'}</p></div></div>
   {!personal&&<p className="pr27-membership-pending">Cuando tengas una modalidad 2027 acreditada, acá aparecerán únicamente tu plan y sus beneficios.</p>}
  </section>
 }
 const amount=Number(due?.monto),bonified=due?.estado==='bonificado'
 return <section id="pr-membresia" className={'pr27-membership pr27-membership--'+plan.id} aria-label={'Tu membresía '+plan.name}>
  <div className="pr27-membership-cap"><span>PR MEMBERSHIP <i/> TEMPORADA 2027</span><b><i className="pr27-membership-dot"/> ACTIVA</b></div>
  <div className="pr27-membership-credential">
   <div className="pr27-membership-orbit" aria-hidden="true"><i/><i/><i/><i/></div>
   <div className="pr27-membership-number" aria-hidden="true">{printTier[plan.id]}</div>
   <div className="pr27-membership-face"><img src={icon} alt="" /><div><small>TU MEMBRESÍA ES</small><h2>{plan.name}</h2><p>{bonified&&amount<=0?'Bonificada':Number.isFinite(amount)&&amount>0?money(amount):'Cuota acreditada'}</p></div></div>
   <div className="pr27-membership-idline"><span>PUNTA ROLLERS</span><span>{due?.estado==='acuerdo'?'ACUERDO VIGENTE':bonified?'BONIFICADA':'ACREDITADA'} · {due.periodo.slice(0,7).split('-').reverse().join('/')}</span></div>
  </div>
  <p className="pr27-membership-benefits-title"><span>✓</span> TUS BENEFICIOS ACTIVOS</p>
  <div className="pr27-membership-days">{plan.days.map(day=><span key={day} data-included={true}><i aria-hidden="true">✓</i>{day}</span>)}</div>
  <div className="pr27-membership-benefit"><span aria-hidden="true">↳</span><div><strong>Una clase los sábados</strong><p>{plan.id==='vip'?'Podés alternar entre el turno de mañana y el de pista':'En tu turno asignado, sin cambio de horario'}</p></div></div>
  <p className="pr27-membership-copy">{plan.description}</p>
  <MembershipClassValue planId={plan.id} amount={due?.monto}/>
 </section>
}
