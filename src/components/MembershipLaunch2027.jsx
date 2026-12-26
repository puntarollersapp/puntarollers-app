import './membership-launch-2027.css'

import MembershipClassValue from './MembershipClassValue'
import { MEMBERSHIP_PLANS } from '../lib/membership2027'
const abbreviated={'Lunes':'Lun','Miércoles':'Mié','Sábado':'Sáb'}
const subtitles=['TU RITMO','MÁS PISTA','MÁS FLEXIBILIDAD']
const plans=MEMBERSHIP_PLANS.map((p,i)=>({id:p.id,number:'0'+(i+1),label:p.name,subtitle:subtitles[i],amount:p.price,price:p.price?'$ '+p.price.toLocaleString('es-UY'):'Tu cuota habitual',days:p.days.map(d=>abbreviated[d]),benefit:p.description,saturday:p.id==='vip'?'Sábado · cambio de turno':'Sábado · turno fijo'}))

/** Preview only: no feed ID, publication, reaction, comment or notification. */
export default function MembershipLaunch2027({ownerPreview=false}){
  if(ownerPreview!==true)return null
  return <article className="pr27-membership-launch" aria-labelledby="pr27-membership-title">
    <header className="pr27-membership-byline">
      <img src="/pr-app-icons-2027/icon-192.png" alt="" width="40" height="40"/>
      <div><strong>Punta Rollers</strong><small>Comunicado oficial · Temporada 2027</small></div>
      <span className="pr27-membership-preview">Vista privada</span>
    </header>
    <div className="pr27-membership-hero">
      <p className="pr27-membership-kicker"><span>PR / 2027</span><span>MEMBRESÍAS</span></p>
      <h2 id="pr27-membership-title">Tu ritmo.<br/><em>Tu membresía.</em></h2>
      <p>En enero estrenamos tres formas de entrenar en Punta Rollers. Elegí la modalidad que mejor se adapte a vos.</p>
    </div>
    <div className="pr27-membership-grid">
      {plans.map(plan=><section className="pr27-member-pass" data-tier={plan.id} key={plan.id} aria-label={plan.label}>
        <div className="pr27-member-ticket">
          <div className="pr27-member-pass-head"><span>{plan.subtitle}</span><span>PR — {plan.number}</span></div>
          <h3>{plan.label}</h3>
          <p className="pr27-member-price">{plan.price}<small>{plan.id==='standard'?'':' / mes'}</small></p>
          <div className="pr27-member-days" aria-label={'Días de clase: '+plan.days.join(', ')}>{plan.days.map(day=><span className="pr27-member-day-on" key={day} aria-hidden="true">{day}</span>)}</div>
        </div>
        <p>{plan.benefit}</p>
        <strong className="pr27-member-flex">{plan.saturday}</strong>
        <MembershipClassValue planId={plan.id} amount={plan.amount??1700} example={plan.id==='standard'}/>
      </section>)}
    </div>
    <footer className="pr27-membership-footer"><span aria-hidden="true">↗</span><p>Tu modalidad y tu cuota se acreditarán desde Tesorería y aparecerán en tu perfil. Standard conserva la cuota que tengas asignada.</p></footer>
  </article>
}
