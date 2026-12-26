import { useState } from 'react'
import { Link } from 'react-router-dom'
import './owner-mi-pr.css'

export default function OwnerMiPRHero({user}){
 const [failed,setFailed]=useState(false)
 const initials=String(user?.nombre||'PR').split(' ').map(s=>s[0]).slice(0,2).join('').toUpperCase()
 return <section className="pr27-mi-hero" aria-label="Mi PR · Temporada 2027">
  <div className="pr27-mi-content">
   <p className="pr27-mi-edition"><span/> PUNTA ROLLERS / 2027</p>
   <h1 aria-label="Mi PR"><span className="pr27-mi-word">MI</span> <span className="pr27-mi-word-accent">PR</span></h1>
   <p className="pr27-mi-sub">Tu identidad sobre ruedas</p>
   <Link to="/app/perfil" className="pr27-mi-member"><span><small>MI PERFIL</small><strong>{user?.nombre||'Punta Rollers'}</strong></span><b aria-hidden="true">↗</b></Link>
  </div>
  <div className="pr27-mi-identity" aria-hidden="true"><span className="pr27-mi-portrait-track"/><span className="pr27-mi-season-tag">27 / PR</span><span className="pr27-mi-identity-photo">{user?.foto&&!failed?<img src={user.foto} alt="" onError={()=>setFailed(true)}/>:<span>{initials}</span>}</span><img className="pr27-mi-identity-mark" src="/avatar/v3/brand/pr-logo-official-v1.png" alt="" width="42" height="42"/></div>
 </section>
}
export function OwnerMiPRQR(){return <Link to="/app/qr-id" className="pr27-mi-qr" aria-label="Abrir mi QR ID de clase"><span className="pr27-mi-qr-icon"><svg width="35" height="35" viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M4 15V4h11M29 4h11v11M40 29v11H29M15 40H4V29" strokeLinecap="round"/><path d="M12 12h8v8h-8zM25 12h7v8h-7zM12 25h8v7h-8zM25 25h3v3h-3zM32 27v5h-5" /></svg><i/></span><span className="pr27-mi-qr-copy"><small>ASISTENCIA · PR CHECK</small><strong>Mi QR ID</strong><span>Mostralo al llegar a clase</span></span><span className="pr27-mi-qr-arrow" aria-hidden="true">↗</span></Link>}
