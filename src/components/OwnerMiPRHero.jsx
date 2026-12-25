import { useState } from 'react'
import { Link } from 'react-router-dom'
import heroArt from '../assets/mi-pr/mi-pr-performance.webp'
import './owner-mi-pr.css'

export default function OwnerMiPRHero({user}){
 const [failed,setFailed]=useState(false)
 const initials=String(user?.nombre||'PR').split(' ').map(s=>s[0]).slice(0,2).join('').toUpperCase()
 return <section className="pr27-mi-hero" aria-label="Mi PR · Temporada 2027">
  <img className="pr27-mi-performance" src={heroArt} alt="" width="1200" height="800" fetchPriority="high"/>
  <div className="pr27-mi-light" aria-hidden="true"/>
  <div className="pr27-mi-content">
   <p className="pr27-mi-edition"><span/> Edición 2027</p>
   <h1 aria-label="Mi PR"><span className="pr27-mi-word">MI</span> <span className="pr27-mi-word-accent">PR</span></h1>
   <p className="pr27-mi-sub">Tu mundo sobre ruedas</p>
   <Link to="/app/perfil" className="pr27-mi-member"><span className="pr27-mi-avatar">{user?.foto&&!failed?<img src={user.foto} alt="" onError={()=>setFailed(true)}/>:initials}</span><span><small>MI PERFIL</small><strong>{user?.nombre||'Punta Rollers'}</strong></span><b aria-hidden="true">↗</b></Link>
  </div>
  <span className="pr27-mi-season" aria-hidden="true">27</span>
 </section>
}
export function OwnerMiPRQR(){return <Link to="/app/qr-id" className="pr27-mi-qr" aria-label="Abrir mi QR ID de clase"><span className="pr27-mi-qr-icon"><svg width="35" height="35" viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M4 15V4h11M29 4h11v11M40 29v11H29M15 40H4V29" strokeLinecap="round"/><path d="M12 12h8v8h-8zM25 12h7v8h-7zM12 25h8v7h-8zM25 25h3v3h-3zM32 27v5h-5" /></svg><i/></span><span className="pr27-mi-qr-copy"><small>ASISTENCIA · PR CHECK</small><strong>Mi QR ID</strong><span>Mostralo al llegar a clase</span></span><span className="pr27-mi-qr-arrow" aria-hidden="true">↗</span></Link>}
