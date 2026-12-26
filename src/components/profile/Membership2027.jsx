import MembershipClassValue from '../MembershipClassValue'
import {useState} from 'react'
import {MEMBERSHIP_PLANS,membershipForDue,membershipPlan} from '../../lib/membership2027'
import './membership-2027.css'

export default function Membership2027({due,paymentStatus}){
 const assigned=membershipForDue(due)
 const [sample,setSample]=useState('libre')
 const plan=assigned||membershipPlan(sample)
 if(paymentStatus?.personal)return null
 return <section className={'pr27-membership pr27-membership--'+plan.id} aria-label="Tu membresía">
  <div className="pr27-membership-cap"><span>PR MEMBERSHIP / 2027</span><b>{assigned?'TU MEMBRESÍA':'VISTA PREVIA PRIVADA'}</b></div>
  <div className="pr27-membership-face"><img src="/pr-app-icons-2027/icon-192.png" alt="" /><div><small>{assigned?'TU MEMBRESÍA ES':'CONOCÉ LAS MODALIDADES'}</small><h2>{plan.name}</h2><p>{assigned&&Number(due.monto)>0?'$ '+Number(due.monto).toLocaleString('es-UY')+' / mes':plan.price?'$ '+plan.price.toLocaleString('es-UY')+' / mes':'Cuota habitual'}</p></div></div>
  <div className="pr27-membership-days">{plan.days.map(day=><span key={day} data-included={true}>{day} ✓</span>)}</div>
  <p className="pr27-membership-copy">{plan.description}</p>
  <div className="pr27-membership-foot"><strong>{plan.turn}</strong><span>1 CLASE LOS SÁBADOS</span></div>
  <MembershipClassValue planId={plan.id} amount={assigned?due?.monto:(plan.price??1700)} example={!assigned&&plan.id==='standard'}/>
  {!assigned&&<><p className="pr27-membership-profile-preview">Ejemplo visual. Tu membresía se acredita desde Tesorería al registrar el pago; no cambia tu cuota actual.</p><div role="group" aria-label="Ver modalidades" className="pr27-membership-picker">{MEMBERSHIP_PLANS.map(p=><button type="button" key={p.id} aria-pressed={sample===p.id} onClick={()=>setSample(p.id)}>{p.name}</button>)}</div></>}
 </section>
}
