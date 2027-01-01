import {PRUsagePreference} from '../PRUsageAnalytics'
import Membership2027,{JanuaryMembershipNotice} from './Membership2027'
import MembershipRequest2027 from './MembershipRequest2027'
import OwnerNoticeCenter2027 from './OwnerNoticeCenter2027'
import {useAuth} from '../../lib/auth'
import {usePrGoLaunchOwner} from '../../lib/prGoLaunchOwner'
import {membershipCardState} from '../../lib/membership2027'
import RollerClipsPreview from '../RollerClipsPreview'
import { SocialProfileGallery, useSocialStatus } from '../community/PRSocial2'
import {isRollerClipsPhone} from '../../lib/rollerClipsDevice'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import ProfileAvatar from '../ProfileAvatar'
import ProfileAccessories from '../ProfileAccessories'
import { PilotCover, PilotFrame, PilotPanel, SummerCard, SummerHistory, SummerVector, useProfilePilot } from './ProfileSummer2027Extras'
import { getBadgeImage, normalizeBadgeTitle } from '../../lib/badges'
import VerifiedBadge from '../VerifiedBadge'
import { useWheelWorkshop, WheelWorkshop } from './ProfileWheelWorkshop'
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
    shirt:'m8 4-5 3-2 5 5 2 1-2v9h10v-9l1 2 5-2-2-5-5-3a4 4 0 0 1-8 0z',
    skate:'M3 14h10l3-8h4l-2 9c-.3 2-2 4-4 4H3zM5 22h.01m5-.01h.01m5-.01h.01',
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

function BadgeShelf({ badges }) {
  const strip=useRef(null)
  const seen=new Set()
  const items=badges.flatMap(row=>{
    const title=row.titulo||row.nombre
    const key=normalizeBadgeTitle(title)
    if(!key||seen.has(key))return []
    seen.add(key)
    return [{id:row.id||key,title,image:getBadgeImage(title)}]
  }).slice(0,5)
  if(!items.length)return null
  const scroll=(direction)=>strip.current?.scrollBy({left:direction*Math.round(strip.current.clientWidth*.82),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
  return <section className="pr-summer27-showcase pr-summer27-badgeShelf">
    <div className="pr-summer27-sectionTop"><div><p className="pr-summer27-kicker"><Icon name="spark"/> COLECCIÓN PERSONAL</p><h2>Últimas insignias</h2></div>{items.length>1&&<div className="pr-summer27-badgeArrow"><button type="button" onClick={()=>scroll(-1)} aria-label="Insignias anteriores">‹</button><button type="button" onClick={()=>scroll(1)} aria-label="Siguientes insignias">›</button></div>}</div>
    <ul ref={strip} tabIndex={0} aria-label="Carrusel de últimas insignias">{items.map(item=><li key={item.id}><div className="pr-summer27-badgeFrame"><Icon name="spark"/>{item.image&&<img src={item.image} alt="" decoding="async" onError={event=>{event.currentTarget.hidden=true}}/>}</div><strong>{item.title}</strong></li>)}</ul>
    <Link className="pr-summer27-textlink" to="/app/mi-pr">Ver la colección en Mi PR ↗</Link>
  </section>
}

function JumpCards() {
  return <nav className="pr-summer27-jump" aria-label="Accesos rápidos"><Link className="pr-summer27-jump--tasks" to="/app/tareas"><span className="pr-summer27-jump-icon"><Icon name="list"/></span><span className="pr-summer27-jump-copy"><small>PR TRAINING</small><strong>Mis tareas</strong><span>Deberes, entregas y correcciones</span></span><span className="pr-summer27-jump-arrow"><Icon name="arrow"/></span></Link><Link className="pr-summer27-jump--feed" to="/app/actividad"><span className="pr-summer27-jump-icon"><Icon name="wall"/></span><span className="pr-summer27-jump-copy"><small>EN COMUNIDAD</small><strong>RollerFeed</strong><span>Lo que estamos compartiendo</span></span><span className="pr-summer27-jump-arrow"><Icon name="arrow"/></span></Link></nav>
}
function ProfileClub({ profile, loading, stravaConnected, stravaConnecting, stravaError, onConnectStrava, observations, pilot }) {
  return <div className="pr-summer27-club">
    <section aria-labelledby="pr-summer27-apps"><div className="pr-summer27-sectionTop"><div><p className="pr-summer27-kicker">PUNTA ROLLERS</p><h2 id="pr-summer27-apps">Apps</h2></div></div>
    <div className="pr-summer27-clubGrid">
      <div className="pr-summer27-connections" aria-label="Conexiones de Strava y PR GO"><article className="pr-summer27-clubCard pr-summer27-club--strava"><div className="pr-summer27-stravaHead"><div><span className="pr-summer27-kicker">SINCRONIZACIÓN</span><h3>{loading?'Consultando Strava…':stravaConnected?'Strava sincronizado':'Strava no sincronizado'}</h3></div>{!loading&&<span className={'pr-summer27-stravaMark '+(stravaConnected?'is-ok':'is-off')} aria-hidden="true">{stravaConnected?'✓':'×'}</span>}</div><p>{loading?'Buscando tu conexión.':stravaConnected?'Vinculado a Punta Rollers.':'Vinculá tus rodadas.'}</p>{!loading&&!stravaConnected&&<button className="pr-summer27-outline" type="button" disabled={stravaConnecting} onClick={onConnectStrava}>{stravaConnecting?'Conectando…':'Sincronizar Strava'}</button>}{stravaError&&<p role="alert">{stravaError}</p>}</article>
      <PilotPanel state={pilot}/></div>
      <article className="pr-summer27-clubCard pr-summer27-club--move"><img className="pr-summer27-moveLogo" src="/prgo-art/pr-move-official.webp" alt="Logo oficial de PR MOVE"/><span className="pr-summer27-kicker">EN DESARROLLO</span><h3>PR MOVE</h3><p>Nuestra futura app para registrar salidas, abierta a todos los patinadores. Mientras tanto, seguí usando Strava.</p></article>
    </div></section>
    <section className="pr-summer27-clubSection" aria-labelledby="pr-summer27-benefits-title"><div className="pr-summer27-sectionTop"><h2 id="pr-summer27-benefits-title">Beneficios</h2></div><SummerCard profile={profile}/></section>
    <section className="pr-summer27-clubSection" aria-labelledby="pr-summer27-track-title"><div className="pr-summer27-sectionTop"><h2 id="pr-summer27-track-title">En la pista</h2></div><div className="pr-summer27-clubGrid">
      <article className="pr-summer27-clubCard pr-summer27-club--uniform"><div className="pr-summer27-sectionArt" aria-hidden="true"><SummerVector type="shirt"/></div><p className="pr-summer27-kicker">TU EQUIPO</p><h3>Indumentaria oficial</h3><p>Elegí tu talle y encargá tu remera o buzo de Punta Rollers.</p><Link className="pr-summer27-outline" to="/uniformes?origen=perfil">Solicitar uniforme</Link></article>
      
    </div>
    {observations&&<details id="observaciones" className="pr-summer27-clubCard pr-summer27-observations"><summary><span className="pr-summer27-observationIcon"><SummerVector type="note"/></span><span><strong>Observaciones de clase</strong><small>Acá tus profes te dejan devoluciones para ayudarte a seguir mejorando.</small></span></summary>{observations}</details>}
  </section></div>
}
export default function ProfileSummer2027({ profile, stats, badges = [], friends = [], paymentStatus, membershipDue, januaryNotice, membershipChoice, accessory, recent = [], loading, stravaConnected, stravaConnecting, stravaError, onConnectStrava, observations, referral, authId }) {
  const [view, setView] = useState('Muro')
  const clipsOnPhone=isRollerClipsPhone()
  const workshop=useWheelWorkshop(profile.id)
  const workshopBlock = useRef(null)
  const [workshopJump, setWorkshopJump] = useState(0)
  const {hash:profileHash,key:profileLocationKey} = useLocation()
  useEffect(()=>{if(profileHash==='#pr-avisos')setView('Avisos')},[profileHash,profileLocationKey])
  useEffect(()=>{if(profileHash!=='#pr-avisos'||view!=='Avisos')return;const frame=requestAnimationFrame(()=>document.getElementById('pr-avisos')?.scrollIntoView({block:'start',behavior:'instant'}));return()=>cancelAnimationFrame(frame)},[view,profileHash,profileLocationKey])

  const personalPlan=membershipCardState(membershipDue,paymentStatus).plan
  useEffect(()=>{if(profileHash!=='#pr-membresia')return;const frame=requestAnimationFrame(()=>document.getElementById('pr-membresia')?.scrollIntoView({block:'start',behavior:'instant'}));return()=>cancelAnimationFrame(frame)},[profileHash,profileLocationKey])
  useEffect(() => { if(profileHash==='#pr-taller') setWorkshopJump(value=>value+1) }, [profileHash,profileLocationKey])
  useEffect(() => {
    if (!workshopJump) return
    const block = workshopBlock.current
    if (!block) return
    block.open = true
    block.querySelector('summary')?.focus({ preventScroll: true })
    const scrollFrame=requestAnimationFrame(()=>{
      block.scrollIntoView({ block: 'start', behavior: 'instant' })
      setWorkshopJump(0)
    })
    return()=>cancelAnimationFrame(scrollFrame)
  }, [workshopJump])
  const wheelNotice=workshop.due?<button className="pr-wheelReminder" type="button" onClick={()=>{setWorkshopJump(value=>value+1)}}>Te toca revisar tus ruedas <span aria-hidden="true">↗</span></button>:null
  const {user}=useAuth()
  const ownerPilot=usePrGoLaunchOwner(user,true)
  const pilot=useProfilePilot(ownerPilot?authId:null)
  const socialStatus = useSocialStatus()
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
    <div className="pr-summer27-toolbar"><span><i/> TEMPORADA 2027</span><Link to="/app/perfil?vista=clasica">Versión anterior <span aria-hidden="true">↗</span></Link></div>
    <PilotFrame authId={ownerPilot?authId:null} setFrame={pilot.setFrame}/><header className="pr-summer27-hero"><Link className="pr-summer27-editOverlay" to="/app/perfil?editar=1"><Icon name="edit"/>Editar perfil</Link>
      <div className="pr-summer27-cover">{cover && <img src={cover} alt="Tu portada"/>}<div className="pr-summer27-coverTint"/>
        <div className="pr-summer27-light" aria-hidden="true"/><div className="pr-summer27-coverGrain" aria-hidden="true"/><div className="pr-summer27-sweep" aria-hidden="true"/><div className="pr-summer27-seasonOverlay" aria-hidden="true">2027</div>
        <div className="pr-summer27-edition"><Icon name="wave"/><span>PUNTA ROLLERS<small>VERANO · PUNTA DEL ESTE</small></span></div>
        <svg className="pr-summer27-tide" viewBox="0 0 1000 230" preserveAspectRatio="none" aria-hidden="true"><path d="M-20 208C165 150 245 264 468 175S802 53 1020 120"/><path d="M-20 222C165 164 245 278 468 189S802 67 1020 134"/><path d="M-20 195C165 137 245 251 468 162S802 40 1020 107"/></svg>
      </div>
      <div className="pr-summer27-identity">
        <div className="pr-summer27-avatarWrap"><button type="button" aria-label="Ampliar foto de perfil" disabled={!picture} className="pr-summer27-photo" onClick={() => photo.current?.showModal()}>{picture ? <img src={picture} alt=""/> : initials}</button><span className="pr-summer27-avatarShine" aria-hidden="true"/>{accessory}</div>
        <div className="pr-summer27-person"><p className="pr-summer27-kicker">TEMPORADA 2027</p><div className="pr-summer27-name"><h1>{name}</h1>{(profile.verificado === true || profile.verified === true) && <VerifiedBadge size={27}/>}</div><p className={'pr-summer27-status'+(paymentStatus.badge==='VENCIDA'?' pr-summer27-status--late':paymentStatus.badge==='REVISAR'?' pr-summer27-status--review':'')}><i/>{paymentStatus.title}{personalPlan?': '+personalPlan.name:''}</p></div>
        <div className="pr-summer27-about">{bio && <p>{bio}</p>}<div className="pr-summer27-identityRow">{links.length > 0 && <nav aria-label="Mis redes sociales">{links.map(link => <a className={'pr-summer27-social pr-summer27-social--'+link.key} key={link.key} href={link.href} target="_blank" rel="noopener noreferrer" aria-label={link.label} title={link.label}><SocialMark name={link.key}/></a>)}</nav>}<PilotCover state={pilot.state}/></div></div>
      </div>
      <dialog className="pr-summer27-portrait" ref={photo} aria-label="Foto de perfil">{picture && <img src={picture} alt={'Foto de ' + name}/>}<form method="dialog"><button className="pr-summer27-outline">Cerrar foto</button></form></dialog>
    </header>
    <nav className="pr-summer27-essentials" aria-label="Tu identidad PR">
      {authId&&<Link to="/app/qr-id" className="pr-summer27-essentialsQR"><svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M5 17V5h12M31 5h12v12M43 31v12H31M17 43H5V31"/><path d="M13 13h8v8h-8zM27 13h7v8h-7zM13 27h8v7h-8zM27 27h3v3h-3zM34 28v6h-5"/></svg><span><small>ASISTENCIA</small><strong>Mi QR ID</strong></span><b aria-hidden="true">↗</b></Link>}
      <Link to="/app/prcard" className="pr-summer27-essentialsCard"><svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><rect x="5" y="10" width="38" height="28" rx="6"/><path d="M5 19h38M13 29h11m4 0h7"/></svg><span><small>BENEFICIOS</small><strong>PR Card</strong></span><b aria-hidden="true">↗</b></Link>
    </nav>
    <Membership2027 due={membershipDue} paymentStatus={paymentStatus}/>
    <JanuaryMembershipNotice notice={januaryNotice}/>
    <MembershipRequest2027 choice={membershipChoice}/>
    <WheelWorkshop workshop={workshop} blockRef={workshopBlock}/>
    <ProfileAccessories profile={profile} compact/>
    <Link to="/app/comunidad" className="pr-summer27-circle"><div><p className="pr-summer27-kicker">TU CÍRCULO</p><h2>Amigos roller</h2></div><div className="pr-summer27-faces">{friends.slice(0,5).map((friend,i) => <span className="pr-summer27-friendTile" style={{'--friend-i':i}} key={friend.id || i}><ProfileAvatar profile={friend} className="h-full w-full" rounded="rounded-[10px]" badge={false}/></span>)}{friends.length>5 && <b>+{friends.length-5}</b>}{!friends.length && <span className="pr-summer27-add" aria-hidden="true">+</span>}</div><span className="pr-summer27-circle-arrow"><Icon name="arrow"/></span></Link>
    {view!=='Muro'&&view!=='Avisos'&&wheelNotice}<div className="pr-summer27-switch" role="group" aria-label="Secciones de tu perfil">{['Muro',...(clipsOnPhone?['RClips']:[]),'Rendimiento','Historial','Avisos'].map(item => <button type="button" key={item} aria-pressed={view === item} onClick={() => setView(item)}>{item==='Avisos'?<SummerVector type="bell"/>:<Icon name={item==='Muro'?'wall':item==='Historial'?'list':'wave'}/>}{item}</button>)}</div>
    <div className="pr-summer27-grid">
      <div className="pr-summer27-main">
        {view === 'Muro' ? <>
          <section className="pr-summer27-wall">
            <div className="pr-summer27-sectionTop"><h2>Mi muro</h2><span>COMUNIDAD PR</span></div>
            <p className="pr-summer27-wallIntro">Compartí tus momentos con la comunidad de patinadores de Punta Rollers.</p>
            {socialStatus?.enabled && !socialStatus.preview ? <button type="button" className="pr-summer27-openComposer" onClick={()=>window.dispatchEvent(new CustomEvent('pr-social2-open',{detail:{kind:'post',feedTheme:'summer'}}))}>{picture ? <img src={picture} alt=""/> : <Icon name="wall"/>}<span>Escribí una publicación</span><b aria-hidden="true">+</b></button> : <Link className="pr-summer27-textlink" to="/app/actividad">Crear publicación en RollerFeed ↗</Link>}
          </section>
          <SocialProfileGallery compact/>
        </> : view==='RClips'&&clipsOnPhone?<><RollerClipsPreview surface="profile" shared target={profile.id} official={ownerPilot}/>{ownerPilot&&<details className="rc-private-gallery"><summary>Mis clips de prueba · solo yo</summary><RollerClipsPreview surface="profile" name={name}/></details>}</>:view==='Rendimiento'?<RecentPerformance recent={recent} stats={stats}/>:view==='Historial'?<SummerHistory/>:<>{wheelNotice}<OwnerNoticeCenter2027 profileId={profile.id} socialStatus={socialStatus}/></>}
      </div>
      <aside className="pr-summer27-side">
        <JumpCards/><BadgeShelf badges={badges}/></aside>
    </div>
    <ProfileClub profile={profile} loading={loading} stravaConnected={stravaConnected} stravaConnecting={stravaConnecting} stravaError={stravaError} onConnectStrava={onConnectStrava} observations={observations} pilot={pilot.state}/>
    {authId&&<PRUsagePreference/>}
    {referral&&<div className="pr-summer27-referral">{referral}</div>}
  </div>
}
