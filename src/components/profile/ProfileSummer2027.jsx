import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ProfileAvatar from '../ProfileAvatar'
import VerifiedBadge from '../VerifiedBadge'
import './profile-summer-2027.css'

const format = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 1 })
const socials = [
  ['instagram', 'Instagram', 'instagram.com', ''],
  ['tiktok', 'TikTok', 'tiktok.com', '@'],
  ['facebook', 'Facebook', 'facebook.com', ''],
]

function getSocial(value, host, prefix) {
  const raw = String(value || '').trim()
  if (!raw) return null
  const candidate = /^[a-z\d_@.\-]+$/i.test(raw) && !raw.includes(host)
    ? 'https://' + host + '/' + prefix + encodeURIComponent(raw.replace(/^@/, ''))
    : /^https:\/\//i.test(raw) ? raw : 'https://' + raw
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'https:' || url.username || url.password || ![host, 'www.' + host, 'm.' + host].includes(url.hostname)) return null
    return url.href
  } catch { return null }
}

function Icon({ name }) {
  const paths = {
    camera:'M4 7h4l2-3h4l2 3h4v13H4z M15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    edit:'m4 20 4-.7L20 7l-3-3L5 16l-1 4z M14.5 6.5l3 3',
    arrow:'M5 12h14m-6-6 6 6-6 6',
    wave:'M2 14c4 0 4-4 8-4s4 4 8 4c2 0 3-1 4-2M2 19c4 0 4-4 8-4s4 4 8 4c2 0 3-1 4-2',
    wall:'M4 5h16v11H9l-5 4z M8 9h8m-8 3h6',
    spark:'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z',
    list:'M8 5h12M8 12h12M8 19h12M3 5l1 1 2-2m-3 8 1 1 2-2m-3 8 1 1 2-2',
  }
  return <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}

function SocialMark({ name }) {
  if (name === 'instagram') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.6" r="1" fill="currentColor" stroke="none"/></svg>
  if (name === 'tiktok') return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 3h2.9c.4 2.6 1.9 4.1 4.1 4.6v2.9a8 8 0 0 1-4.1-1.6V16a5.4 5.4 0 1 1-5.4-5.4h.7v3h-.7a2.4 2.4 0 1 0 2.5 2.4z"/></svg>
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 22v-8h2.8l.5-3.2H14V8.7c0-.9.3-1.5 1.6-1.5H17V4.4c-.5-.1-1.4-.2-2.3-.2-2.6 0-4.4 1.6-4.4 4.5v2.1H7.5V14h2.8v8z"/></svg>
}
const dateFormat = new Intl.DateTimeFormat('es-UY', { day:'numeric', month:'short', timeZone:'America/Montevideo' })
function RecentPerformance({ recent, stats }) {
  const activities=recent.filter(row=>row.type==='activity'&&Number.isFinite(row.km)&&row.km>=0&&!Number.isNaN(new Date(row.date).getTime())).slice(0,3).reverse()
  const peak=Math.max(1,...activities.map(row=>row.km))
  return <section className="pr-summer27-wall pr-summer27-performance"><div className="pr-summer27-sectionTop"><h2>Rendimiento</h2><Icon name="wave"/></div>
    <dl className="pr-summer27-stats"><div><dt>Kilómetros</dt><dd>{format.format(stats.kilometers || 0)}</dd></div><div><dt>Salidas</dt><dd>{format.format(stats.sessions || 0)}</dd></div><div><dt>Km este mes</dt><dd>{format.format(stats.monthKm || 0)}</dd></div></dl>
    <div className="pr-summer27-graph"><h3>Últimas salidas registradas</h3>{activities.length ? <ol>{activities.map((row,i)=><li key={row.id || i}><time dateTime={row.date}>{dateFormat.format(new Date(row.date))}</time><div className="pr-summer27-barTrack" aria-hidden="true"><span style={{'--bar-size':(row.km/peak*100)+'%','--bar-order':i}}/></div><strong>{format.format(row.km)} km</strong></li>)}</ol> : <p>No hay salidas recientes para graficar.</p>}</div><Link className="pr-summer27-textlink" to="/app/evolucion">Ver mi evolución ↗</Link></section>
}

export default function ProfileSummer2027({ profile, stats, badges = [], friends = [], paymentStatus, accessory, recent = [] }) {
  const [view, setView] = useState('Muro')
  const [draft, setDraft] = useState('')
  const [feeling, setFeeling] = useState('')
  const [example, setExample] = useState(null)
  const [liked, setLiked] = useState(false)
  const [composing, setComposing] = useState(false)
  const photo = useRef(null)
  const name = [profile.nombre, profile.apellido].filter(Boolean).join(' ') || 'Mi perfil'
  const initials = name.split(/\s+/).slice(0, 2).map(word => word[0]).join('')
  const bio = profile.sobre_mi || profile.sobreMi
  const links = socials.flatMap(([key, label, host, prefix]) => {
    const href = getSocial(profile[key], host, prefix)
    return href ? [{ key, label, href }] : []
  })
  const picture = profile.foto || ''
  const cover = profile.banner || ''
  return <div className="pr-summer27">
    <div className="pr-summer27-toolbar"><span><i/> VISTA PRIVADA</span><Link to="/app/perfil">Perfil actual <span aria-hidden="true">↗</span></Link></div>
    <header className="pr-summer27-hero"><Link className="pr-summer27-editOverlay" to="/app/perfil?vista=verano-2027&editar=1"><Icon name="edit"/>Editar perfil</Link>
      <div className="pr-summer27-cover">{cover && <img src={cover} alt="Tu portada"/>}<div className="pr-summer27-coverTint"/>
        <div className="pr-summer27-light" aria-hidden="true"/><div className="pr-summer27-coverGrain" aria-hidden="true"/><div className="pr-summer27-sweep" aria-hidden="true"/><div className="pr-summer27-seasonOverlay" aria-hidden="true">2027</div>
        <div className="pr-summer27-edition"><Icon name="wave"/><span>PUNTA ROLLERS<small>VERANO · PUNTA DEL ESTE</small></span></div>
        <svg className="pr-summer27-tide" viewBox="0 0 1000 230" preserveAspectRatio="none" aria-hidden="true"><path d="M-20 208C165 150 245 264 468 175S802 53 1020 120"/><path d="M-20 222C165 164 245 278 468 189S802 67 1020 134"/><path d="M-20 195C165 137 245 251 468 162S802 40 1020 107"/></svg>
      </div>
      <div className="pr-summer27-identity">
        <div className="pr-summer27-avatarWrap"><button type="button" aria-label="Ampliar foto de perfil" disabled={!picture} className="pr-summer27-photo" onClick={() => photo.current?.showModal()}>{picture ? <img src={picture} alt=""/> : initials}</button><span className="pr-summer27-avatarShine" aria-hidden="true"/>{accessory}</div>
        <div className="pr-summer27-person"><p className="pr-summer27-kicker">TEMPORADA 2027</p><div className="pr-summer27-name"><h1>{name}</h1>{(profile.verificado === true || profile.verified === true) && <VerifiedBadge size={27}/>}</div><p className={'pr-summer27-status'+(paymentStatus.badge==='VENCIDA'?' pr-summer27-status--late':paymentStatus.badge==='REVISAR'?' pr-summer27-status--review':'')}><i/>{paymentStatus.title}</p></div>
        {(bio || links.length > 0) && <div className="pr-summer27-about">{bio && <p>{bio}</p>}{links.length > 0 && <nav aria-label="Mis redes sociales">{links.map(link => <a className={'pr-summer27-social pr-summer27-social--'+link.key} key={link.key} href={link.href} target="_blank" rel="noopener noreferrer" aria-label={link.label} title={link.label}><SocialMark name={link.key}/></a>)}</nav>}</div>}
      </div>
      <dialog className="pr-summer27-portrait" ref={photo} aria-label="Foto de perfil">{picture && <img src={picture} alt={'Foto de ' + name}/>}<form method="dialog"><button className="pr-summer27-outline">Cerrar foto</button></form></dialog>
    </header>
    <Link to="/app/comunidad" className="pr-summer27-circle"><div><p className="pr-summer27-kicker">TU CÍRCULO</p><h2>Amigos roller</h2></div><div className="pr-summer27-faces">{friends.slice(0,5).map((friend,i) => <span className="pr-summer27-friendTile" style={{'--friend-i':i}} key={friend.id || i}><ProfileAvatar profile={friend} className="h-full w-full" rounded="rounded-[10px]" badge={false}/></span>)}{friends.length>5 && <b>+{friends.length-5}</b>}{!friends.length && <span className="pr-summer27-add" aria-hidden="true">+</span>}</div><span className="pr-summer27-circle-arrow"><Icon name="arrow"/></span></Link>
    <div className="pr-summer27-switch" role="group" aria-label="Secciones de tu perfil">{['Muro','Rendimiento'].map(item => <button type="button" key={item} aria-pressed={view === item} onClick={() => setView(item)}><Icon name={item === 'Muro' ? 'wall' : 'wave'}/>{item}</button>)}</div>
    <div className="pr-summer27-grid">
      <div className="pr-summer27-main">
        {view === 'Muro' ? <>
          <section className="pr-summer27-wall">
            <div className="pr-summer27-sectionTop"><h2>Mi muro</h2><span>PRUEBA · SIN PUBLICAR</span></div><p className="pr-summer27-wallIntro">Contá cómo te sentís o compartí algo de tu día. Tus publicaciones se podrán ver dentro de la comunidad de patinadores de PR.</p>
            {!composing ? <button type="button" className="pr-summer27-openComposer" onClick={() => setComposing(true)}>{picture ? <img src={picture} alt=""/> : <Icon name="wall"/>}<span>Escribí una publicación</span><b aria-hidden="true">+</b></button> :
              <form className="pr-summer27-form" onSubmit={event => {event.preventDefault(); if (!draft.trim()) return; setExample({ text: draft.trim(), feeling }); setDraft(''); setFeeling(''); setLiked(false); setComposing(false)}}>
                <textarea autoFocus aria-label="Tu publicación" maxLength={500} rows={3} value={draft} onChange={event => setDraft(event.target.value)} placeholder="Escribí acá…"/>
                <div className="pr-summer27-composeActions"><label>Me siento… <select value={feeling} onChange={event => setFeeling(event.target.value)}><option value="">Opcional</option><option>Con energía ⚡</option><option>Feliz 😊</option><option>Orgulloso/a ✨</option><option>Con ganas de rodar 🛼</option></select></label><button type="button" className="pr-summer27-outline" onClick={() => setComposing(false)}>Cerrar</button><button type="submit" disabled={!draft.trim()}>Ver en mi muro</button></div>
              </form>}
          </section>
          {example && <article className="pr-summer27-post" aria-live="polite"><p className="pr-summer27-kicker">VISTA PREVIA</p><h3>{name}</h3>{example.feeling && <p>Se siente {example.feeling}</p>}<p className="pr-summer27-postText">{example.text}</p><button type="button" className="pr-summer27-outline" aria-pressed={liked} onClick={() => setLiked(value => !value)}>{liked ? '♥ Te gusta' : '♡ Me gusta'}</button></article>}
        </> : <RecentPerformance recent={recent} stats={stats}/>}
      </div>
      <aside className="pr-summer27-side">
        <section className="pr-summer27-showcase"><p className="pr-summer27-kicker"><Icon name="spark"/> COLECCIÓN PERSONAL</p><h2>Tus últimas insignias</h2><p>Un vistazo a los logros que fuiste desbloqueando.</p>{badges.length > 0 && <ul>{badges.slice(0, 3).map((badge,index) => <li key={badge.id || index}>{badge.titulo || badge.nombre || 'Insignia PR'}</li>)}</ul>}<Link className="pr-summer27-textlink" to="/app/insignias">Ver todas mis insignias ↗</Link></section>
        <div className="pr-summer27-quick"><Link to="/app/tareas"><span className="pr-summer27-quickIcon"><Icon name="list"/></span><span><strong>Mis tareas</strong><small>Deberes, entregas y correcciones</small></span><Icon name="arrow"/></Link><Link to="/app/actividad"><span className="pr-summer27-quickIcon"><Icon name="wall"/></span><span><strong>RollerFeed</strong><small>Lo que comparte la comunidad</small></span><Icon name="arrow"/></Link></div>
      </aside>
    </div>
  </div>
}
