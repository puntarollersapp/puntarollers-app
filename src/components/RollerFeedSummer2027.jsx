import {useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import RollerFeedOnline from './RollerFeedOnline'
import RollerFeedNotifications from './RollerFeedNotifications'
import RollerFeedCommunity from './RollerFeedCommunity'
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
export default function RollerFeedSummer2027({socialEnabled, avatar, birthdays, upcoming, posts, albums, tracks, formatDistance, formatDuration}){
 function publish(){window.dispatchEvent(socialEnabled?new CustomEvent('pr-social2-open',{detail:{kind:'choose'}}):new Event('pr-social-open-composer'))}
 const birthdayNames=(birthdays.length?birthdays:upcoming).slice(0,3)
 const converso=<Link key="rf27-conversometro" to="/app/conversometro" state={{fromRollerFeed:true}} className="rf27-converso"><div><span className="rf27-eyebrow">EL LABORATORIO DEL BLA BLA BLA</span><h2>Conversómetro<em>.</em></h2><p>Mucho patín. Mucha charla.</p><strong>Ver el ranking ↗</strong></div><Pulse name="chat"/></Link>
 return <div className="pr-page rf27">
  <div className="rf27-private"><span>VISTA PRIVADA · 2027</span><Link to="/app/actividad">Volver al feed actual ↗</Link></div>
  <RollerFeedOnline summer/>
  <header className="rf27-hero"><div className="rf27-notify"><RollerFeedNotifications/></div><span className="rf27-eyebrow">PUNTA ROLLERS · COMUNIDAD</span><h1>Roller<em>Feed.</em></h1><p>El corazón de Punta Rollers.</p><div className="rf27-hero-wave"><Pulse/></div></header>
  <button className="rf27-compose" onClick={publish} type="button"><span className="rf27-face" aria-hidden="true">{avatar?<img src={avatar} alt=""/>:'PR'}</span><span><strong>¿Qué onda sobre ruedas hoy?</strong><small>Publica en el RollerFeed actual</small></span><b>＋</b></button>
  {birthdayNames.length>0&&<div className="rf27-birthday"><span aria-hidden="true">✦</span><p><strong>{birthdays.length?'Cumples de hoy':'Próximos cumples'}</strong> · {birthdayNames.map(person=>person.userName).join(', ')}</p></div>}
  <DemoSignals/>
  <RollerFeedCommunity summer initialPosts={posts} albums={albums} cleanDecember summerInsert={converso}/>
  <aside className="rf27-extra">
   <SocialDaily featuredOnly/>
   <TrackRail entries={tracks} formatDistance={formatDistance} formatDuration={formatDuration}/>
   <DemoPosts/>
  </aside>
 </div>
}
