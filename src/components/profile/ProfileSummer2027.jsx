import { useState } from 'react'
import { Link } from 'react-router-dom'
import './profile-summer-2027.css'

const format = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 1 })

export default function ProfileSummer2027({ profile, stats, badges, paymentStatus }) {
  const [view, setView] = useState('Muro')
  const [draft, setDraft] = useState('')
  const [feeling, setFeeling] = useState('')
  const [example, setExample] = useState(null)
  const [liked, setLiked] = useState(false)
  const [portrait, setPortrait] = useState(false)
  const name = [profile.nombre, profile.apellido].filter(Boolean).join(' ') || 'Mi perfil'
  const initials = name.split(/\s+/).slice(0, 2).map(word => word[0]).join('')
  const picture = profile.foto || ''
  const cover = profile.banner || ''
  return <div className="pr-summer27">
    <div className="pr-summer27-toolbar"><span><i/> TEMPORADA 2027 · VISTA PRIVADA</span><Link to="/app/perfil">Volver al perfil actual</Link></div>
    <header className="pr-summer27-hero">
      <div className="pr-summer27-cover">{cover && <img src={cover} alt="Tu portada"/>}<div className="pr-summer27-coverTint"/><span>PUNTA ROLLERS <b>27</b></span></div>
      <div className="pr-summer27-identity">
        <button type="button" aria-label={picture ? (portrait ? 'Cerrar foto de perfil' : 'Ampliar foto de perfil') : 'Foto de perfil no disponible'} disabled={!picture} aria-expanded={portrait} className="pr-summer27-photo" onClick={() => setPortrait(value => !value)}>{picture ? <img src={picture} alt=""/> : initials}</button>
        <div className="pr-summer27-person"><p className="pr-summer27-kicker">MI PERFIL</p><h1>{name}</h1><p className="pr-summer27-status">{paymentStatus.title}</p></div>
        <Link className="pr-summer27-outline pr-summer27-edit" to="/app/perfil?editar=1">Editar perfil</Link>
      </div>
      {portrait && picture && <div className="pr-summer27-portrait"><img src={picture} alt={`Foto de ${name}`}/><button className="pr-summer27-outline" onClick={() => setPortrait(false)}>Cerrar foto</button></div>}
    </header>
    <div className="pr-summer27-grid">
      <aside className="pr-summer27-side">
        <section className="pr-summer27-card"><p className="pr-summer27-kicker">LO PRÓXIMO</p><h2>Tu semana sobre ruedas</h2><div className="pr-summer27-links"><Link to="/app/tareas">Mis tareas <span aria-hidden="true">↗</span></Link><Link to="/app/mi-pr">Mi PR y beneficios <span aria-hidden="true">↗</span></Link></div></section>
        <section className="pr-summer27-card"><p className="pr-summer27-kicker">COLECCIÓN PERSONAL</p><h2>Tu vitrina</h2>{badges.length ? <ul className="pr-summer27-badges">{badges.slice(0, 3).map((badge,index) => <li key={badge.id || index}><span aria-hidden="true">✦</span>{badge.titulo || badge.nombre || 'Insignia PR'}</li>)}</ul> : <p>Tus insignias van a aparecer acá.</p>}<Link className="pr-summer27-textlink" to="/app/mi-pr">Ver colección en Mi PR <span aria-hidden="true">↗</span></Link></section>
      </aside>
      <div className="pr-summer27-main">
        <div className="pr-summer27-switch" role="group" aria-label="Secciones de tu perfil">{['Muro','Rendimiento'].map(item => <button type="button" key={item} aria-pressed={view === item} onClick={() => setView(item)}>{item}</button>)}</div>
        {view === 'Muro' ? <>
          <section className="pr-summer27-card pr-summer27-compose"><p className="pr-summer27-kicker">TU ESPACIO EN LA COMUNIDAD</p><h2>¿Qué rodó hoy?</h2>
            <form onSubmit={event => {event.preventDefault(); if (!draft.trim()) return; setExample({ text: draft.trim(), feeling }); setDraft(''); setFeeling(''); setLiked(false)}}>
              <label htmlFor="pr-summer27-draft">Escribí algo para tu muro</label><textarea id="pr-summer27-draft" maxLength={500} rows={3} value={draft} onChange={event => setDraft(event.target.value)} placeholder="Una salida, un logro o algo que quieras contar…"/>
              <div className="pr-summer27-composeActions"><label className="pr-summer27-feeling">Me siento <select value={feeling} onChange={event => setFeeling(event.target.value)}><option value="">Elegí si querés</option><option>Con energía ⚡</option><option>Feliz 😊</option><option>Orgulloso/a ✨</option><option>Con ganas de rodar 🛼</option></select></label><button type="submit" disabled={!draft.trim()}>Probar en mi muro</button></div>
            </form>
            <p className="pr-summer27-note">Demostración privada: no publica en RollerFeed ni guarda el texto al salir.</p>
          </section>
          {example ? <article className="pr-summer27-card pr-summer27-post" aria-live="polite"><p className="pr-summer27-kicker">PRUEBA · SOLO VOS</p><h2>{name}</h2>{example.feeling && <p>Se siente {example.feeling}</p>}<p className="pr-summer27-postText">{example.text}</p><button type="button" className="pr-summer27-outline" aria-pressed={liked} onClick={() => setLiked(value => !value)}>{liked ? '♥ Te gusta' : '♡ Probar reacción'}</button></article> : <section className="pr-summer27-card pr-summer27-empty"><h2>Tu muro, a tu ritmo</h2><p>Probá cómo se vería una publicación. Tu actividad real de RollerFeed no cambia.</p><Link className="pr-summer27-textlink" to="/app/actividad">Ir a RollerFeed ↗</Link></section>}
        </> : <section className="pr-summer27-card"><p className="pr-summer27-kicker">TU PROGRESO</p><h2>Rendimiento</h2><dl className="pr-summer27-stats"><div><dt>Kilómetros</dt><dd>{format.format(stats.kilometers || 0)}</dd></div><div><dt>Salidas</dt><dd>{format.format(stats.sessions || 0)}</dd></div><div><dt>Km este mes</dt><dd>{format.format(stats.monthKm || 0)}</dd></div></dl><Link className="pr-summer27-textlink" to="/app/evolucion">Ver mi evolución ↗</Link></section>}
      </div>
    </div>
  </div>
}
