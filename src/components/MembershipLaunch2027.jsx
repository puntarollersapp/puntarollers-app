import './membership-launch-2027.css'
import {useRef,useState} from 'react'
import MembershipClassValue from './MembershipClassValue'
import { MEMBERSHIP_PLANS } from '../lib/membership2027'

const abbreviated={'Lunes':'Lun','Miércoles':'Mié','Sábado':'Sáb'}
const subtitles=['Tu ritmo','Más pista','Más flexibilidad']
const plans=MEMBERSHIP_PLANS.map((p,i)=>({id:p.id,number:'0'+(i+1),label:p.name,subtitle:subtitles[i],amount:p.price,price:p.price?'$ '+p.price.toLocaleString('es-UY'):'Tu cuota habitual',days:p.days.map(d=>abbreviated[d]),benefit:p.description,saturday:p.id==='vip'?'Sábado · cambio de turno':'Sábado · turno fijo'}))
const schedules=[
 {day:'Lunes',access:'Libre y VIP',rows:[['19:00–20:00','Principiantes'],['20:00–21:00','Avanzados']]},
 {day:'Miércoles',access:'Todas las modalidades',rows:[['19:00–20:00','Principiantes'],['20:00–21:00','Intermedios + avanzados']]},
 {day:'Sábado',access:'Una clase por semana',rows:[['08:00–09:00','Intermedios + avanzados','Aire libre'],['09:00–10:00','Principiantes','Aire libre'],['20:00–21:00','Mixta · todos los niveles','Pista cerrada']]}
]
const slides=[...plans,{id:'horarios',label:'Horarios'}]

function ScheduleCard({active}){
 return <section className="pr27-member-pass pr27-member-schedule" data-tier="horarios" data-current={active} aria-label="Horarios de clases de adultos">
   <header><span className="pr27-schedule-eyebrow">04 / TEMPORADA 2027</span><h3>Tus horarios.</h3><p>Nuevos turnos desde la segunda semana de enero.</p></header>
   {schedules.map(day=><div className="pr27-schedule-day" key={day.day}>
     <div className="pr27-schedule-label"><strong>{day.day}</strong><small>{day.access}</small></div>
     {day.rows.map(([time,level,place])=><div className="pr27-schedule-slot" key={time}><time>{time}</time><div>{level}{place&&<small>{place}</small>}</div></div>)}
   </div>)}
   <div className="pr27-schedule-venues"><p><b>☀ Aire libre:</b> Estacionamiento La Parada, Parada 2, Punta del Este (frente a Imperiale).</p><p><b>⌂ Pista:</b> Solís 1169, Maldonado.</p></div>
 </section>
}

/** Preview only: no feed ID, publication, reaction, comment or notification. */
export default function MembershipLaunch2027({ownerPreview=false,released=false}){
 const rail=useRef(null),[active,setActive]=useState(0)
 function select(index){
   const el=rail.current,card=el?.children[index]
   if(!el||!card)return
   el.scrollTo({left:index===slides.length-1?el.scrollWidth-el.clientWidth:card.offsetLeft-el.children[0].offsetLeft,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
 function sync(event){
   const el=event.currentTarget
   if(el.scrollLeft>=el.scrollWidth-el.clientWidth-3){setActive(slides.length-1);return}
   const origin=el.children[0]?.offsetLeft||0
   const closest=Array.from(el.children).reduce((best,card,index)=>Math.abs(card.offsetLeft-origin-el.scrollLeft)<best.distance?{index,distance:Math.abs(card.offsetLeft-origin-el.scrollLeft)}:best,{index:0,distance:Infinity})
   setActive(closest.index)
 }
 if(ownerPreview!==true&&released!==true)return null
 return <article className="pr27-membership-launch" aria-labelledby="pr27-membership-title">
   <header className="pr27-membership-byline"><img src="/pr-app-icons-2027/icon-192.png" alt="" width="40" height="40"/><div><strong>Punta Rollers</strong><small>Comunicado oficial · Temporada 2027</small></div><span className="pr27-membership-preview">{released?'Temporada 2027':'Vista privada'}</span></header>
   <div className="pr27-membership-hero">
    <p className="pr27-membership-kicker"><span>PR / 2027</span><span>MEMBRESÍAS</span></p>
    <h2 id="pr27-membership-title">Tu ritmo.<br/><em>Tu membresía.</em></h2>
    <p>En enero estrenamos tres formas de entrenar. Elegí la modalidad que mejor se adapte a vos.</p>
   </div>
   <div className="pr27-member-carousel-toolbar"><span>MODALIDADES Y HORARIOS <b aria-hidden="true">→</b></span><span aria-live="polite">{active+1} / {slides.length}</span></div>
   <div className="pr27-membership-grid" ref={rail} onScroll={sync} data-pr-no-swipe tabIndex={0} aria-label="Carrusel de membresías" onKeyDown={event=>{if(event.target!==event.currentTarget)return;if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();select(Math.max(0,Math.min(slides.length-1,active+(event.key==='ArrowRight'?1:-1))))}}}>
    {plans.map((plan,index)=><section className="pr27-member-pass" data-tier={plan.id} data-current={index===active} key={plan.id} aria-label={plan.label}>
      <div className="pr27-member-ticket">
       <div className="pr27-member-pass-head"><span>MEMBRESÍA / {plan.number}</span><img src="/pr-app-icons-2027/icon-192.png" alt="" width="32" height="32"/></div>
       <h3>{plan.label}</h3>
       <p className="pr27-member-price">{plan.price}<small>{plan.id==='standard'?'':' / mes'}</small></p>
       <div className="pr27-member-ticket-bottom"><span>{plan.subtitle}</span><b>2027</b></div>
      </div>
      <div className="pr27-member-days" aria-label={'Días de clase: '+plan.days.join(', ')}>{plan.days.map(day=><span className="pr27-member-day-on" key={day}>✓ {day}</span>)}</div>
      {plan.id==='standard'&&<p className="pr27-member-current">Con Standard conservás tu cuota habitual.</p>}
      <p className="pr27-member-benefit">{plan.benefit}</p>
      <strong className="pr27-member-flex">{plan.saturday}</strong>
      <MembershipClassValue planId={plan.id} amount={plan.amount??1700} example={plan.id==='standard'}/>
    </section>)}
    <ScheduleCard active={active===plans.length}/>
   </div>
   <nav className="pr27-member-carousel-controls" aria-label="Cambiar modalidad">
    <button type="button" aria-label="Membresía anterior" disabled={active===0} onClick={()=>select(active-1)}>‹</button>
    <div>{slides.map((slide,index)=><button key={slide.id} type="button" aria-label={slide.label} aria-current={index===active?'true':undefined} onClick={()=>select(index)}><span/></button>)}</div>
    <button type="button" aria-label="Membresía siguiente" disabled={active===slides.length-1} onClick={()=>select(active+1)}>›</button>
   </nav>
   <footer className="pr27-membership-footer"><span aria-hidden="true">↗</span><p>Tu modalidad y cuota se acreditan desde Tesorería. Standard conserva tu cuota habitual. La fecha límite de pago es el día 10 de cada mes.</p></footer>
 </article>
}
