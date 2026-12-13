import {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import RollerFeedOnline from './RollerFeedOnline'
import RollerFeedNotifications from './RollerFeedNotifications'
import RollerFeedCommunity,{ConversometroBanner} from './RollerFeedCommunity'
import {SocialComposer} from './community/SocialComposer'
import {SocialDaily} from './community/PRSocial2'
import './rollerfeed-summer-2027.css'

const demoSignals=[
 ['Azul','Claudinio','está conquistando una zona','blue'],
 ['Verde','Patinador de ejemplo','está explorando en PR GO','green'],
 ['Rosado','Patinadora de ejemplo','está conquistando una zona','pink'],
]
const initial=name=>(name||'PR').trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('')
function Pulse({name='wave'}){
 const shapes={wave:'M1 21h15l5-10 8 20 9-24 7 14h22',chat:'M10 7h43a7 7 0 0 1 7 7v9a7 7 0 0 1-7 7H27l-11 7v-7h-6a7 7 0 0 1-7-7v-9a7 7 0 0 1 7-7ZM19 19h4m8 0h4m8 0h4',flag:'M15 36V6m0 3h35l-7 9 7 9H15'}
 return <svg viewBox="0 0 68 42" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={shapes[name]}/></svg>
}
function FeedArtwork(){
 return <svg className="rf27-editorial-art" viewBox="0 0 620 270" aria-hidden="true" fill="none">
 <defs>
  <linearGradient id="rfe-ribbon" x1="0%" x2="100%" y2="55%"><stop stopColor="#5878ee" stopOpacity="0"/><stop offset=".32" stopColor="#7684fa"/><stop offset=".68" stopColor="#a78cff"/><stop offset="1" stopColor="#92ffe2"/></linearGradient>
  <linearGradient id="rfe-glass" x1="0%" x2="95%" y2="100%"><stop stopColor="#e5fff8"/><stop offset=".33" stopColor="#69e6dc"/><stop offset=".72" stopColor="#7376e5"/><stop offset="1" stopColor="#29215b"/></linearGradient>
  <linearGradient id="rfe-violet" x2="100%" y2="100%"><stop stopColor="#e4c5ff"/><stop offset=".48" stopColor="#ae89f6"/><stop offset="1" stopColor="#4c4296"/></linearGradient>
 </defs>
 <path d="M-30 195c144-71 185 54 289 8 92-41 91-76 196-72 73 3 120 29 201-32" stroke="url(#rfe-ribbon)" strokeOpacity=".3" strokeWidth="25"/>
 <path d="M-30 194c144-71 185 54 289 8 92-41 91-76 196-72 73 3 120 29 201-32" stroke="url(#rfe-ribbon)" strokeWidth="1.5"/>
 <path className="rf27-art-path" d="M-30 218c144-71 185 38 289-8 92-41 91-76 196-72 73 3 120 29 201-32" stroke="#e2dbff" strokeOpacity=".53" strokeDasharray="1 14" strokeLinecap="round"/>
 <g transform="translate(371 10) rotate(-14)"><g className="rf27-art-float">
  <path d="M15 37Q15 11 44 11h115q28 0 28 27v64q0 28-28 28h-53l-45 28 5-28H45q-30 0-30-29Z" fill="#201f59" stroke="#735fe2" strokeWidth="2"/>
  <path d="M0 29Q0 3 29 3h115q29 0 29 27v64q0 28-29 28H89l-45 28 5-28H29q-29 0-29-29Z" fill="url(#rfe-glass)" fillOpacity=".87" stroke="#c1fff4" strokeWidth="1.6"/>
  <path d="M11 33q0-18 22-18h112q16 0 16 17v55" stroke="#f1fffc" strokeOpacity=".7"/>
  <path d="M28 65h26l12-17 13 35 17-52 16 34h32" stroke="#14264e" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
  <path d="M28 63h26l12-17 13 35 17-52 16 34h32" stroke="#ecfff8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
 </g></g>
 <g transform="translate(307 90) rotate(13)"><g className="rf27-art-float rf27-art-delay"><path d="M3 15Q3 0 19 0h66q16 0 16 16v32q0 16-16 16H60L38 83l2-19H19Q3 64 3 48Z" fill="url(#rfe-violet)" stroke="#efddff" strokeWidth="1.4"/><path d="M23 31h5m20 0h5m20 0h5" stroke="#faf1ff" strokeWidth="7" strokeLinecap="round"/></g></g>
 <path d="M301 34v20m-10-10h20M565 151v21m-11-10h22m-324-16v13m-7-7h14" stroke="#e8f7ff" strokeOpacity=".8" strokeWidth="1.5" strokeLinecap="round"/>
 <circle cx="348" cy="27" r="2.5" fill="#acffe9"/><circle cx="571" cy="56" r="3" fill="#9affde"/><circle cx="260" cy="92" r="3" fill="#d6bbff"/>
 </svg>
}
function BirthdayStage({birthdays,upcoming,renderBirthday}){
 const people=[...birthdays,...upcoming]
 return <section className="rf27-party" aria-labelledby="rf27-party-title">
  <header className="rf27-party-head"><div><span className="rf27-eyebrow">PUNTA ROLLERS · CELEBRACIONES</span><h2 id="rf27-party-title" className="font-display">PR <i>Cumples.</i></h2></div><svg viewBox="0 0 120 72" fill="none" aria-hidden="true"><path d="M7 50C24 29 58 68 88 36S61 0 53 22s53 18 57 35" stroke="#e9a4dc" strokeWidth="7" opacity=".28"/><path d="M7 50C24 29 58 68 88 36S61 0 53 22s53 18 57 35" stroke="#f7d4ef" strokeWidth="1.2"/><path d="M22 11v17m-8-8h16M109 8v16m-8-8h16M84 55v13m-6-6h12" stroke="#f8d991" strokeWidth="1.8" strokeLinecap="round"/></svg></header>
  {!people.length&&<p className="rf27-party-empty">No hay cumpleaños para mostrar por ahora.</p>}
  {people.length>0&&<div className="rf27-party-rail" tabIndex={people.length>1?0:undefined} aria-label="Cumpleaños de hoy y próximos">{people.map(person=><Link key={person.id} to={'/app/comunidad/perfil/'+encodeURIComponent(person.userId)} data-today={person.daysUntil===0}><span className="rf27-face" aria-hidden="true">{initial(person.userName)}{person.userPhoto&&<img src={person.userPhoto} alt="" loading="lazy" onError={e=>{e.currentTarget.hidden=true}}/>}</span><span className="rf27-party-name"><small>{person.daysUntil===0?'HOY':person.daysUntil===1?'MAÑANA':'EN '+person.daysUntil+' DÍAS'}</small><strong>{person.userName}</strong>{person.birthdayDate&&<span>{new Date(person.birthdayDate).toLocaleDateString('es-UY',{day:'numeric',month:'short',timeZone:'UTC'})}</span>}</span><span className="rf27-ticket-arrow" aria-hidden="true">↗</span></Link>)}</div>}
  {birthdays.length>0&&renderBirthday&&<details className="rf27-party-greetings"><summary>Dejar un saludo</summary>{birthdays.map(person=><div key={person.id}>{renderBirthday(person)}</div>)}</details>}
 </section>
}
function DemoSignals(){
 const rail=useRef(null)
 function step(dir){
  const el=rail.current
  if(el)el.scrollBy({left:dir*el.clientWidth,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
 }
 return <section className="rf27-signal" aria-label="Demostración de PR GO en vivo">
  <div className="rf27-signal-head"><span className="rf27-live-dot"/><strong>PR GO · EN JUEGO</strong><span className="rf27-demo">SIMULACIÓN</span><div><button type="button" aria-label="Señal anterior" onClick={()=>step(-1)}>‹</button><button type="button" aria-label="Señal siguiente" onClick={()=>step(1)}>›</button></div></div>
  <div className="rf27-signal-rail" ref={rail} tabIndex={0}>{demoSignals.map(([team,name,action,tone])=><div key={team} data-team={tone}><i aria-hidden="true"/><p><strong>{name} · Equipo {team}</strong><br/>{action}</p><Pulse/></div>)}</div>
 </section>
}
function DemoPosts(){
 const [joined,setJoined]=useState(false)
 return <section className="rf27-demos" aria-label="Ejemplos de publicaciones futuras">
  <article className="rf27-conquest"><Pulse name="flag"/><div><span className="rf27-demo">EJEMPLO · NO ES UNA CONQUISTA REAL</span><h3>Claudinio conquistó Los Dedos</h3><p>Equipo Azul · Así aparecería una conquista confirmada.</p></div></article>
  <article className="rf27-invite"><div><span className="rf27-demo">EJEMPLO · INVITACIÓN</span><h3>¿Nos juntamos a rodar?</h3></div><button type="button" aria-pressed={joined} onClick={()=>setJoined(v=>!v)}>{joined?'✓ Me sumé':'Me sumo'}</button></article>
 </section>
}
function TrackRail({entries,formatDistance,formatDuration}){
 const rail=useRef(null)
 function step(dir){const el=rail.current;if(el)el.scrollBy({top:dir*el.clientHeight,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
 if(!entries.length)return null
 return <section className="rf27-tracks" aria-label="Entrenamientos recientes">
   <div className="rf27-track-head"><div><span className="rf27-eyebrow">EN MOVIMIENTO</span><h2>Rodadas recientes</h2></div><div>{entries.length>2&&<><button type="button" aria-label="Rodadas anteriores" onClick={()=>step(-1)}>↑</button><button type="button" aria-label="Más rodadas" onClick={()=>step(1)}>↓</button></>}</div></div>
   <div className="rf27-track-rail" ref={rail} tabIndex={0}>{entries.map(item=><article key={item.id}>
    <span className="rf27-face" aria-hidden="true">{item.userPhoto?<img src={item.userPhoto} loading="lazy" alt=""/>:initial(item.userName)}</span>
    <div><strong>{item.userName}</strong><small>{item.title}</small></div>
    <div className="rf27-track-metric"><strong>{formatDistance(item.distanceMeters)}</strong><small>{formatDuration(item.durationSeconds)} · {item.source==='strava'?'Strava':'PR'}</small></div>
   </article>)}</div>
   <Link className="rf27-textLink" to="/app/actividad#rollerfeed-actividades">Ver entrenamientos y sus comentarios ↗</Link>
 </section>
}
const countFormat=new Intl.NumberFormat('es-UY',{maximumFractionDigits:0,useGrouping:'always'})
function numberDate(value){
 return /^\d{4}-\d{2}-\d{2}$/.test(value||'')?value.split('-').reverse().join('/'):''
}
function FeedTotals(){
 const [numbers,setNumbers]=useState(null)
 const [unavailable,setUnavailable]=useState(false)
 useEffect(()=>{
  const controller=new AbortController()
  async function load(){
   try{
    const {data}=await supabase.auth.getSession(),token=data.session?.access_token
    if(!token)throw new Error('No session')
    const response=await fetch('/api/rollerfeed-preview-totals',{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal})
    if(!response.ok)throw new Error('No totals')
    const row=await response.json()
    if(!Number.isSafeInteger(row?.students)||row.students<0||!Number.isFinite(row?.kilometers)||row.kilometers<0)throw new Error('Invalid totals')
    if(!controller.signal.aborted)setNumbers(row)
   }catch{if(!controller.signal.aborted)setUnavailable(true)}
  }
  void load()
  return ()=>controller.abort()
 },[])
 return <section className="rf27-board" aria-label="Punta Rollers en números">
  <p className="rf27-board-label"><span aria-hidden="true"/> PUNTA ROLLERS EN NÚMEROS</p>
  <dl>
   <div className="rf27-board-people"><dt>Patinadores</dt><dd className="font-display">{numbers?countFormat.format(numbers.students):'—'}</dd><small>Cuentas de alumnos creadas</small></div>
   <div className="rf27-board-distance"><dt>Distancia acumulada</dt><dd className="font-display">{numbers?countFormat.format(Math.round(numbers.kilometers)):'—'}<em> km</em></dd><small>Desde el 25/09/2026 · Strava</small></div>
  </dl>
  {numbers&&<DistancePostcard km={numbers.kilometers}/>}
  {unavailable&&<p className="rf27-board-stamp">No pudimos cargar los contadores.</p>}
  {numbers&&!numbers.latest&&<p className="rf27-board-stamp">Últimos datos verificados · Alumnos: {numberDate(numbers.studentsAsOf)} · Km: {numberDate(numbers.kilometersAsOf)}</p>}
 </section>
}
const cuscoKm=2931
function DistancePostcard({km}){
 const ratio=Math.min(100,Math.floor(100*km/cuscoKm))
 return <div className="rf27-postcard">
  <svg viewBox="0 0 110 74" aria-hidden="true" fill="none"><path d="m1 65 24-27 12 13L58 23l12 14 13-23 26 51Z" fill="#96d9c4" fillOpacity=".14" stroke="#b0f3dc" strokeWidth="1.4" strokeLinejoin="round"/><path d="M5 57Q40 12 87 8" stroke="#c6a4ff" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round"/><circle cx="5" cy="57" r="3" fill="#a7ffdf"/><circle cx="87" cy="8" r="3.5" fill="#efccfd"/></svg>
  <div><span>POSTAL EN KILÓMETROS</span><strong>{km>=cuscoKm?'¡Llegamos a Cusco!':ratio>=90?'Ya casi llegamos a Cusco':'Rumbo a Cusco, Perú'}</strong>
   <p>{ratio}% de Punta del Este a Cusco en línea recta · ≈ 2.931 km</p>
   <progress value={ratio} max="100" aria-label="Distancia simbólica recorrida hacia Cusco"/>
  </div>
 </div>
}
function CreateArt(){
 return <svg className="rf27-create-art" viewBox="0 0 200 126" aria-hidden="true" fill="none"><g transform="rotate(-17 110 60)" className="rf27-create-float"><rect x="92" y="22" width="78" height="78" rx="18" fill="#26305c" stroke="#b18afc" strokeWidth="2"/><rect x="55" y="17" width="86" height="79" rx="17" fill="#294d63" stroke="#b6ffec" strokeWidth="2"/><path d="M68 74l20-23 14 12 13-17 13 13v21H69Z" fill="#9fffe3" opacity=".68"/><circle cx="81" cy="42" r="6" fill="#ecfff7"/><path d="M147 63h8v8h8v8h-8v8h-8v-8h-8v-8h8z" fill="#ebd6ff"/></g><path d="M33 81v19m-9-10h18m128-79v15m-7-7h14m-18 84v15m-7-7h14" stroke="#bcffe8" strokeWidth="1.7" strokeLinecap="round"/></svg>
}
function LegacyCreate({onClose}){
 const ref=useRef(null)
 useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>{if(dialog?.open)dialog.close()}},[])
 function close(e){e?.preventDefault();if(ref.current?.querySelector('[data-social-uploading="true"]'))return;if(ref.current?.querySelector('textarea')?.value&&!window.confirm('¿Cerrar el editor? Se perderá el borrador.'))return;onClose()}
 return <dialog ref={ref} className="rf27-legacy rf27-studio" aria-label="Crear publicación" onCancel={close}>
   <header className="rf27-studio-intro"><div><span>ROLLERFEED · ESTUDIO</span><h2>Creá tu publicación.</h2></div><button type="button" aria-label="Cerrar editor" onClick={close}>×</button></header>
   <div className="rf27-legacy-inner"><SocialComposer visualKind="post" onPublished={onClose}/></div>
 </dialog>
}
export default function RollerFeedSummer2027({socialEnabled, avatar, birthdays, upcoming, renderBirthday, posts, albums, tracks, formatDistance, formatDuration}){
 const [legacy,setLegacy]=useState(false)
 function publish(kind='choose'){
  if(socialEnabled)window.dispatchEvent(new CustomEvent('pr-social2-open',{detail:{kind,feedTheme:'summer'}}))
  else setLegacy(true)
 }
 const conversometro=<section key="rf-feature-converso" className="rf27-converso-feature" aria-label="Conversómetro"><ConversometroBanner/></section>
 const cumple=<BirthdayStage key="rf-feature-cumples" birthdays={birthdays} upcoming={upcoming} renderBirthday={renderBirthday}/>
 return <div className="pr-page rf27 rf27-first-post">
  <div className="rf27-private"><span>VISTA PRIVADA · 2027</span><Link to="/app/actividad">Volver al feed actual ↗</Link></div>
  <RollerFeedOnline summer/>
  <header className="rf27-hero"><div className="rf27-notify"><RollerFeedNotifications/></div><FeedArtwork/><div className="rf27-hero-copy"><span className="rf27-eyebrow rf27-heart"><span aria-hidden="true">♥</span> El corazón de Punta Rollers</span><h1 className="font-display">Roller<em>Feed.</em></h1><div className="rf27-hero-wave"><Pulse/></div><p>La pista sigue acá.</p></div><div className="rf27-edition" aria-hidden="true">PUNTA ROLLERS <span> / </span> EST. 2016</div></header>
  <div className="rf27-feed-quick"><p><span aria-hidden="true"/> Publicaciones <small>· Lo último en la pista</small></p><button type="button" aria-haspopup="dialog" onClick={()=>publish()}><b aria-hidden="true">＋</b> Publicar</button></div>
  <RollerFeedCommunity summer initialPosts={posts} albums={albums} cleanDecember summerInsert={conversometro} summerSecondInsert={cumple}/>
  <SocialDaily featuredOnly/>
  <FeedTotals/>
  <section className="rf27-create" aria-label="Crear en RollerFeed">
   <CreateArt/>
   <div className="rf27-create-copy"><span className="rf27-eyebrow">EL FEED LO HACEMOS ENTRE TODOS</span><h2 className="font-display">Esto merece<br className="rf27-create-break"/> un post<i>.</i></h2><p>Una foto de la rodada, un logro o una invitación para salir a patinar.</p>
    <div className="rf27-create-actions"><button type="button" aria-haspopup="dialog" onClick={()=>publish()}><span>{avatar?<img src={avatar} alt=""/>:'＋'}</span> Crear publicación <b aria-hidden="true">↗</b></button>{socialEnabled&&<button type="button" aria-haspopup="dialog" onClick={()=>publish('poll')}>Hacer encuesta</button>}</div>
    <small>Al publicar, compartís en el RollerFeed de la escuela.</small>
   </div>
  </section>
  {legacy&&<LegacyCreate onClose={()=>setLegacy(false)}/>}

  <aside className="rf27-extra">
   <DemoSignals/>
   <TrackRail entries={tracks} formatDistance={formatDistance} formatDuration={formatDuration}/>
   <DemoPosts/>
  </aside>
 </div>
}
