import {useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import RollerFeedOnline from './RollerFeedOnline'
import RollerFeedNotifications from './RollerFeedNotifications'
import RollerFeedCommunity,{ConversometroBanner} from './RollerFeedCommunity'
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
function SummerWheel(){
 return <svg className="rf27-wheel" viewBox="0 0 360 240" aria-hidden="true" fill="none">
  <defs><linearGradient id="rf27-rim" x1="0%" y1="0%" x2="100%" y2="100%"><stop stopColor="#ddfff4"/><stop offset=".38" stopColor="#50fee0"/><stop offset=".76" stopColor="#4d5be9"/><stop offset="1" stopColor="#d58fff"/></linearGradient><radialGradient id="rf27-hub"><stop stopColor="#427eaa"/><stop offset=".72" stopColor="#141e56"/><stop offset="1" stopColor="#2d2b71"/></radialGradient></defs>
  <g transform="translate(184 118) rotate(-23)"><ellipse rx="163" ry="45" stroke="#9dfde7" strokeOpacity=".48"/><ellipse rx="156" ry="38" transform="rotate(26)" stroke="#c397ff" strokeOpacity=".52" strokeDasharray="3 9"/>
  <g className="rf27-wheel-float"><g transform="translate(12 12) scale(1 .83)"><circle r="84" fill="#101439" stroke="#5456ba" strokeWidth="5"/><circle r="74" stroke="#734abc" strokeWidth="5"/></g><g transform="scale(1 .83)"><circle r="86" fill="#21205e" stroke="url(#rf27-rim)" strokeWidth="8"/><circle r="70" fill="url(#rf27-hub)" stroke="#98e8ff" strokeWidth="2" strokeDasharray="2 4"/><g className="rf27-wheel-spin" stroke="url(#rf27-rim)" strokeWidth="9" strokeLinecap="round">{[0,60,120,180,240,300].map(deg=><path key={deg} transform={'rotate('+deg+')'} d="M23 1 55 15 63 5"/>)}</g><circle r="25" fill="#95ffe4" stroke="#f2fff9" strokeWidth="2"/><circle r="13" fill="#232d59"/><circle r="5" fill="#effff6"/></g></g>
  <circle cx="-144" cy="-20" r="4" fill="#9bffea"/><circle cx="143" cy="22" r="5" fill="#dfbaff"/><path d="M119-62v20m-10-10h20M-119 48v14m-7-7h14" stroke="#d0fff2" strokeWidth="2" strokeLinecap="round"/></g>
 </svg>
}
function BirthdayStage({birthdays,upcoming,renderBirthday}){
 const people=[...birthdays,...upcoming]
 if(!people.length)return null
 return <section className="rf27-party" aria-labelledby="rf27-party-title">
  <div className="rf27-party-scene" aria-hidden="true"><svg viewBox="0 0 96 96" fill="none"><path d="M24 69h48v13H24z" fill="#ab76ef"/><path d="M24 58c0-4 5-7 24-7s24 3 24 7v13c-8 8-15-4-24 1-11 6-15-4-24 0z" fill="#b9ffe6"/><ellipse cx="48" cy="58" rx="24" ry="7" fill="#e9fff7"/><path d="M45 36h6v22h-6z" fill="#ab76ef"/><path className="rf27-flame" d="M48 15c1 6 7 10 7 15a7 7 0 0 1-14 0c0-5 4-10 7-15Z" fill="#ffd38f"/><path d="M17 27v12m-6-6h12M77 18v14m-7-7h14M80 44v8m-4-4h8" stroke="#ffcefa" strokeWidth="2" strokeLinecap="round"/></svg></div>
  <div className="rf27-party-content"><span className="rf27-eyebrow">PR CUMPLES · {birthdays.length?'HOY FESTEJAMOS':'LOS PRÓXIMOS'}</span><h2 id="rf27-party-title">La vuelta <i>al sol.</i></h2>
  <div className="rf27-party-rail" tabIndex={people.length>1?0:undefined}>{people.map(person=><Link key={person.id} to={'/app/comunidad/perfil/'+encodeURIComponent(person.userId)}><span className="rf27-face" aria-hidden="true">{person.userPhoto?<img src={person.userPhoto} alt="" loading="lazy"/>:initial(person.userName)}</span><span><strong>{person.userName}</strong><small>{person.daysUntil===0?'¡Feliz cumple!':person.daysUntil===1?'Mañana':'En '+person.daysUntil+' días'}</small></span></Link>)}</div>
  </div>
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
export default function RollerFeedSummer2027({socialEnabled, avatar, birthdays, upcoming, renderBirthday, posts, albums, tracks, formatDistance, formatDuration}){
 function publish(){window.dispatchEvent(socialEnabled?new CustomEvent('pr-social2-open',{detail:{kind:'choose'}}):new Event('pr-social-open-composer'))}
 const converso=<ConversometroBanner key="rf27-conversometro"/>
 return <div className="pr-page rf27">
  <div className="rf27-private"><span>VISTA PRIVADA · 2027</span><Link to="/app/actividad">Volver al feed actual ↗</Link></div>
  <RollerFeedOnline summer/>
  <header className="rf27-hero"><div className="rf27-notify"><RollerFeedNotifications/></div><SummerWheel/><div className="rf27-hero-copy"><span className="rf27-eyebrow rf27-heart"><span aria-hidden="true">♥</span> El corazón de Punta Rollers</span><h1 className="font-display">Roller<em>Feed.</em></h1><div className="rf27-hero-wave"><Pulse/></div><p>Tu gente. Tus avances.<br/>Todo lo que pasa sobre ruedas.</p></div></header>
  <button className="rf27-compose" onClick={publish} type="button"><span className="rf27-face" aria-hidden="true">{avatar?<img src={avatar} alt=""/>:'PR'}</span><span><strong>¿Qué onda sobre ruedas hoy?</strong><small>Publica en el RollerFeed actual</small></span><b>＋</b></button>
  <BirthdayStage birthdays={birthdays} upcoming={upcoming} renderBirthday={renderBirthday}/>
  <RollerFeedCommunity summer initialPosts={posts} albums={albums} cleanDecember summerInsert={converso}/>
  <aside className="rf27-extra">
   <DemoSignals/>
   <SocialDaily featuredOnly/>
   <TrackRail entries={tracks} formatDistance={formatDistance} formatDuration={formatDuration}/>
   <DemoPosts/>
  </aside>
 </div>
}
