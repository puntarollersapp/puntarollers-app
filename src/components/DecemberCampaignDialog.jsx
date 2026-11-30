import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Link} from 'react-router-dom'
import './decemberCampaignDialog.css'

const steps=[
 {eyebrow:'01 / TU CARTA',title:'Escribile tu carta a Santa.',body:'Participá en el amigo invisible de Punta Rollers. Contanos qué te gusta y qué te gustaría recibir.',art:'letter',meta:'Inscripciones del 1 al 7 de diciembre'},
 {eyebrow:'02 / EL SORTEO',title:'¡Una sorpresa te espera!',body:'El 8 de diciembre descubrí a quién le vas a regalar. Su carta te ayudará a elegir.',art:'gift',meta:'8 DE DICIEMBRE · Sorteo secreto'},
 {eyebrow:'03 / EL ENCUENTRO',title:'Regalá sobre ruedas.',body:'Traé tu regalo y compartí una clase especial con toda la comunidad.',art:'celebrate',meta:'16 DE DICIEMBRE · 19:30 H'}
]
function Ornament({type}){
 return <svg viewBox="0 0 240 164" aria-hidden="true" className="prdc-ornament"><defs><linearGradient id="prdc-gold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff0b4"/><stop offset=".48" stopColor="#e6b35c"/><stop offset="1" stopColor="#a3652e"/></linearGradient><linearGradient id="prdc-red" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e8465d"/><stop offset="1" stopColor="#76152c"/></linearGradient></defs><g fill="none" stroke="#f5d58c" opacity=".28"><ellipse cx="120" cy="84" rx="105" ry="53" transform="rotate(-18 120 84)"/><ellipse cx="120" cy="84" rx="105" ry="53" transform="rotate(19 120 84)"/></g><g className="prdc-float">{type==='letter'?<><rect x="72" y="18" width="96" height="112" rx="8" fill="#fff2d2" transform="rotate(-7 120 72)"/><path d="M91 43h55M91 57h47M91 71h36" stroke="#b98a4b" strokeWidth="3" strokeLinecap="round"/><rect x="42" y="65" width="156" height="86" rx="10" fill="url(#prdc-red)"/><path d="m44 69 76 52 76-52M44 146l52-44M196 146l-52-44" stroke="#fbdca1" strokeWidth="2" fill="none" opacity=".75"/><circle cx="120" cy="118" r="15" fill="url(#prdc-gold)"/><path d="M120 109v18m-9-9h18" stroke="#8b1730" strokeWidth="2"/></>:<><rect x="61" y="62" width="118" height="86" rx="7" fill="url(#prdc-red)"/><rect x="51" y="47" width="138" height="27" rx="6" fill="#da3650" stroke="#f7d28b"/><path d="M110 47h20v101h-20z" fill="url(#prdc-gold)"/><path d="M120 47C69 42 78 9 96 19q15 5 24 28C171 42 162 9 144 19q-15 5-24 28" stroke="url(#prdc-gold)" fill="none" strokeWidth="8" strokeLinecap="round"/>{type==='celebrate'&&<g fill="#ffe8a3"><path d="m34 20 3 10 10 3-10 3-3 10-3-10-10-3 10-3z"/><path d="m204 91 4 12 12 4-12 4-4 12-4-12-12-4 12-4z"/></g>}</>}</g></svg>
}
export default function DecemberCampaignDialog({kind,preview=false,onClose}){
 const [step,setStep]=useState(0),panel=useRef(null),close=useRef(null),closeAction=useRef(onClose)
 closeAction.current=onClose
 const wrapped=kind==='wrapped',invite=kind==='invite',data=invite?steps[step]:wrapped?{eyebrow:'TU HISTORIA · 2026',title:'Tu año sobre ruedas.',body:'Tus kilómetros. Tus desafíos. Tus momentos. Todo lo que construiste este año, en una historia que es solo tuya.',meta:'TU WRAPPED ESTÁ LISTO'}:{eyebrow:'EL SORTEO ESTÁ LISTO',title:'¡Abrí tu regalo misterioso!',body:'Descubrí a quién te toca sorprender y leé su carta.',art:'gift',meta:'PR SECRET SANTA · 2026'}
 useEffect(()=>{const previous=document.activeElement,overflow=document.body.style.overflow;document.body.style.overflow='hidden';const frame=requestAnimationFrame(()=>close.current?.focus());function key(e){if(e.key==='Escape'){e.preventDefault();closeAction.current?.()}if(e.key==='Tab'){const items=Array.from(panel.current?.querySelectorAll('button:not(:disabled),a[href]')||[]);if(!items.length)return;const first=items[0],last=items[items.length-1];if(e.shiftKey&&(document.activeElement===first||!panel.current?.contains(document.activeElement))){e.preventDefault();last.focus()}else if(!e.shiftKey&&(document.activeElement===last||!panel.current?.contains(document.activeElement))){e.preventDefault();first.focus()}}}document.addEventListener('keydown',key);return()=>{cancelAnimationFrame(frame);document.removeEventListener('keydown',key);document.body.style.overflow=overflow;previous?.focus?.({preventScroll:true})}},[])
 return createPortal(<div className="prdc-overlay" role="dialog" aria-modal="true" aria-labelledby="prdc-title"><section ref={panel} className={'prdc-panel '+(wrapped?'prdc-wrapped':'prdc-santa')}>
  <div className="prdc-atmosphere" aria-hidden="true"><i/><i/>{Array.from({length:14},(_,i)=><b key={i} style={{left:(i*37%97)+'%',top:(i*23%91)+'%',animationDelay:(i*.31)+'s'}}/>)}</div>
  <header className="prdc-header"><span>{wrapped?'PR WRAPPED 2026':'PR SECRET SANTA · NAVIDAD 2026'}</span><button ref={close} className="prdc-close" onClick={onClose} aria-label="Cerrar">×</button></header>
  {preview&&<div className="prdc-preview">VISTA PRIVADA · NO REGISTRA PARTICIPACIÓN</div>}
  {invite&&<div className="prdc-bars" aria-label={'Paso '+(step+1)+' de 3'}>{steps.map((s,i)=><button key={i} type="button" aria-label={'Ir al paso '+(i+1)} aria-current={i===step?'step':undefined} onClick={()=>setStep(i)}><i data-on={i<=step}/></button>)}</div>}
  <div key={kind+'-'+step} className="prdc-content">
   {wrapped?<div className="prdc-year" aria-hidden="true"><span>20</span><span>26</span><i>✦</i><b>PR / REWIND</b></div>:<Ornament type={data.art}/>}
   <p className="prdc-kicker">{data.eyebrow}</p><h2 id="prdc-title">{data.title}</h2><p className="prdc-copy">{data.body}</p><div className="prdc-meta">{data.meta}</div>
  </div>
  <footer className="prdc-actions">{invite&&step<2?<button className="prdc-primary" onClick={()=>setStep(s=>s+1)}>Continuar <span>→</span></button>:<Link className="prdc-primary" to={wrapped?'/app/wrapped':'/app/secret-santa'} onClick={preview?undefined:onClose}>{wrapped?'Ver mi Wrapped':invite?'Escribir mi carta':'Abrir mi regalo'} <span>→</span></Link>}
  <div className="prdc-secondary">{invite&&step>0&&<button onClick={()=>setStep(s=>s-1)}>← Atrás</button>}<button onClick={onClose}>Ahora no</button></div></footer>
 </section></div>,document.body)
}
