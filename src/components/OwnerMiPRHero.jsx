import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import './owner-mi-pr.css'

function WheelArt(){
 const id=useId().replace(/:/g,'')
 return <svg className="pr27-mi-wheel" viewBox="0 0 300 300" fill="none" aria-hidden="true">
  <defs>
   <linearGradient id={id+'tire'} x1="24" y1="20" x2="244" y2="260" gradientUnits="userSpaceOnUse"><stop stopColor="#baffef"/><stop offset=".22" stopColor="#3b829b"/><stop offset=".47" stopColor="#142449"/><stop offset=".7" stopColor="#7256d8"/><stop offset="1" stopColor="#67fbd5"/></linearGradient>
   <linearGradient id={id+'metal'} x1="90" y1="30" x2="220" y2="270" gradientUnits="userSpaceOnUse"><stop stopColor="#e0fffa"/><stop offset=".35" stopColor="#6ba9c3"/><stop offset=".6" stopColor="#39457a"/><stop offset="1" stopColor="#a48dff"/></linearGradient>
   <radialGradient id={id+'hub'}><stop stopColor="#162d55"/><stop offset=".65" stopColor="#0b1539"/><stop offset="1" stopColor="#94ecdf"/></radialGradient>
  </defs>
  <g transform="translate(20 6) rotate(-18 140 142) scale(.91 1)">
   <ellipse cx="152" cy="152" rx="121" ry="130" fill="#080d2b" stroke="#7862cc" strokeWidth="1.7"/>
   <ellipse cx="134" cy="142" rx="121" ry="130" fill={'url(#'+id+'tire)'} stroke="#bcffe9" strokeOpacity=".8" strokeWidth="1.4"/>
   <ellipse cx="134" cy="142" rx="108" ry="117" stroke="#101b42" strokeWidth="15"/>
   <ellipse cx="134" cy="142" rx="101" ry="110" stroke="#cafbf0" strokeOpacity=".5" strokeWidth="1"/>
   <ellipse cx="134" cy="142" rx="82" ry="91" fill="#101936" stroke={'url(#'+id+'metal)'} strokeWidth="8"/>
   <g className="pr27-mi-spokes" transform="translate(134 142)">
    {Array.from({length:8},(_,i)=><g key={i} transform={'rotate('+i*45+')'}><path d="M-13 -30 L-27 -77 Q0 -93 27 -77 L13 -30 Q0 -25 -13 -30Z" fill={'url(#'+id+'metal)'} stroke="#cafff2" strokeOpacity=".4"/><path d="M0 -36 L0 -76" stroke="#e0fffa" strokeOpacity=".45"/></g>)}
   </g>
   <circle cx="134" cy="142" r="35" fill={'url(#'+id+'metal)'} stroke="#d7fff4" strokeWidth="1.3"/>
   <circle cx="134" cy="142" r="24" fill={'url(#'+id+'hub)'} stroke="#162747" strokeWidth="4"/>
   <circle cx="134" cy="142" r="12" fill="#050b23" stroke="#94fbe1" strokeWidth="1.1"/>
   <path d="M43 103A102 114 0 0 1 205 47" stroke="#cefff3" strokeWidth="3" strokeLinecap="round" opacity=".8"/>
   <path d="M194 239A105 118 0 0 0 239 173" stroke="#ae93ff" strokeWidth="3" strokeLinecap="round"/>
  </g>
 </svg>
}

export default function OwnerMiPRHero({user}){
 const [failed,setFailed]=useState(false)
 const initials=String(user?.nombre||'PR').split(' ').map(s=>s[0]).slice(0,2).join('').toUpperCase()
 return <section className="pr27-mi-hero" aria-label="Mi PR · Temporada 2027">
  <div className="pr27-mi-trails" aria-hidden="true"><i/><i/><i/><i/></div>
  <WheelArt/>
  <div className="pr27-mi-top"><span><i/> PUNTA ROLLERS / 2027</span><svg aria-hidden="true" viewBox="0 0 35 16" width="35" height="16"><path d="m0 0h9l-6 16H0zM12 0h9l-6 16H6zM24 0h11l-6 16H18z" fill="currentColor"/></svg></div>
  <div className="pr27-mi-content"><p>TU UNIVERSO SOBRE RUEDAS</p><h1 aria-label="Mi PR"><span className="pr27-mi-word">MI</span><span className="pr27-mi-word-accent">PR</span></h1><p className="pr27-mi-sub">Tu identidad, tus logros<br/>y todo lo que te mueve.</p></div>
  <Link to="/app/perfil" className="pr27-mi-member"><span className="pr27-mi-avatar">{user?.foto&&!failed?<img src={user.foto} alt="" onError={()=>setFailed(true)}/>:initials}</span><span><small>MI PERFIL</small><strong>{user?.nombre||'Punta Rollers'}</strong></span><b aria-hidden="true">↗</b></Link>
  <div className="pr27-mi-bottom"><span>IDENTIDAD <b>·</b> COLECCIÓN <b>·</b> BENEFICIOS</span><span>01 / PR</span></div>
 </section>
}
export function OwnerMiPRQR(){return <Link to="/app/qr-id" className="pr27-mi-qr" aria-label="Abrir mi QR ID de clase"><span className="pr27-mi-qr-icon"><svg width="44" height="44" viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M4 15V4h11M29 4h11v11M40 29v11H29M15 40H4V29" strokeLinecap="round"/><path d="M12 12h8v8h-8zM25 12h7v8h-7zM12 25h8v7h-8zM25 25h3v3h-3zM32 27v5h-5" /></svg><i/></span><span className="pr27-mi-qr-copy"><small>IDENTIDAD DIGITAL · PR CHECK</small><strong>QR ID</strong><span>Tu acceso directo para registrar asistencias.</span></span><span className="pr27-mi-qr-arrow" aria-hidden="true">↗</span></Link>}
