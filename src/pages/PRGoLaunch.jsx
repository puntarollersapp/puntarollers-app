import { useState } from 'react'
import { Link } from 'react-router-dom'
import './pr-go-launch.css'
import PRGoGuide from './PRGoGuide'
import './pr-go-editorial-2027.css'
import { projectGyms } from '../features/la-vuelta/VueltaGyms'

const format = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 1 })
const km = value => Number.isFinite(value) && value >= 0 ? format.format(value / 1000) + ' km' : '—'
const teamKey = value => typeof value === 'string' ? value.toLowerCase() : ''
const markers = [[122,91],[202,62],[310,119],[391,71],[500,144],[364,224],[216,200]]

export function buildLaunchScoreboard(houses, result, zoneNames) {
  const totals = result?.teamTrainingMeters || result?.teamMeters
  const teams = houses.map(house => {
    const value = totals?.[house.id]
    return { ...house, meters: Number.isFinite(value) && value >= 0 ? value : null, zones: [] }
  })
  const seen = new Set()
  for (const zone of result?.zones || []) {
    const team = teams.find(entry => entry.id === teamKey(zone?.owner?.teamId))
    if (!team || typeof zone.id !== 'string' || !zone.id || seen.has(zone.id)) continue
    seen.add(zone.id)
    team.zones.push({ id: zone.id, name: Object.hasOwn(zoneNames, zone.id) ? zoneNames[zone.id] : 'Zona activa del piloto' })
  }
  const byDistance = [...teams].sort((a, b) => (b.meters ?? -1) - (a.meters ?? -1))
  return { teams, byDistance, max: Math.max(1, ...teams.map(team => team.meters ?? 0)), flagCount: seen.size }
}

function Circuit({ zones }) {
  return <svg className="prgl-circuit" viewBox="0 0 620 300" role="img" aria-label="Circuito ilustrado, no es un mapa a escala">
    <defs>
      <pattern id="prgl-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0v32" fill="none" stroke="#a6bee8" strokeOpacity=".17"/></pattern>
      <linearGradient id="prgl-route"><stop stopColor="#41dbff"/><stop offset=".52" stopColor="#beee51"/><stop offset="1" stopColor="#ff81c8"/></linearGradient>
    </defs>
    <path d="M24 20H596L620 280H0Z" fill="url(#prgl-grid)" />
    <path d="M63 110 Q99 89 122 91T202 62 Q252 44 310 119T391 71 Q442 60 500 144T566 182 Q499 220 364 224T216 200T63 235" fill="none" stroke="url(#prgl-route)" strokeWidth="13" opacity=".18"/>
    <path className="prgl-track" d="M63 110 Q99 89 122 91T202 62 Q252 44 310 119T391 71 Q442 60 500 144T566 182 Q499 220 364 224T216 200T63 235" fill="none" stroke="url(#prgl-route)" strokeWidth="3" strokeLinecap="round"/>
    {markers.map(([x,y],index) => <g key={x} style={{color:zones[index]?.color || '#b0bdcf'}}><circle cx={x} cy={y} r="12" fill="currentColor" opacity=".16"/><circle cx={x} cy={y} r="5" fill="currentColor"/></g>)}
  </svg>
}

function GymBanner({ gym, connected, allowed, error }) {
  const label = gym ? 'Gimnasio ' + gym.name : connected ? 'No asignado aún' :
    !allowed ? 'No disponible' : error ? 'Sin conexión con PR GO' : 'Consultando PR GO…'
  return <aside className="prgl-gym-banner" aria-label="Tu gimnasio en PR GO"
    style={{ '--prgl-banner-color': gym?.color || '#a9b7ca' }}>
    <svg className="prgl-gym-banner-mark" viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
      <path d="M5 21V4m0 1h14l-3 4 3 4H5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <span className="prgl-gym-banner-copy" aria-live="polite"><span>Tu gimnasio</span><strong>{label}</strong></span>
    {gym && <small>{error ? 'Última lectura' : 'Desde PR GO'}</small>}
  </aside>
}

// Graphic identity, not a live map or a simulated conquest.
function LaunchBadge() {
  return <div className="prgl-emblem" aria-hidden="true">
    <div className="prgl-emblem-ring prgl-emblem-ring-outer"/>
    <div className="prgl-emblem-ring prgl-emblem-ring-inner"/>
    <span className="prgl-emblem-cross prgl-emblem-cross-a">+</span>
    <span className="prgl-emblem-cross prgl-emblem-cross-b">+</span>
    <span className="prgl-emblem-center">
      <img className="prgl-hero-logo" src="/prgo-art/prgo-loader-logo.png" width="1024" height="1024" alt=""/>
    </span>
    <span className="prgl-emblem-serial">PR / GO</span>
    <span className="prgl-emblem-coordinate">2027</span>
  </div>
}

export default function PRGoLaunch({ ownerAuthId, allowed, houses, result, error, retry, GymPlate, zoneNames, spectator=false }) {
  const [selected, setSelected] = useState('')
  const score = buildLaunchScoreboard(houses, result, zoneNames)
  const myGym = score.teams.find(team => team.id === teamKey(result?.me?.teamId))
  const active = score.teams.find(team => team.id === selected) || myGym || score.teams[0]
  const projection = result ? projectGyms(result) : null
  const total = score.teams.every(team => team.meters !== null) ? score.teams.reduce((sum,team)=>sum+team.meters,0) : null
  const knownZones = score.teams.flatMap(team => team.zones.map(zone => ({ ...zone, color: team.color })))
  return <div className="prgl prgl-cinema prgl-editorial">
    <header className="prgl-hero" aria-label="PR GO">
      <div className="prgl-hero-masthead">
        <span>PR GO <i> / </i> PUNTA ROLLERS</span>
        <span className="prgl-hero-season">TEMPORADA 2027</span>
      </div>
      <div className="prgl-hero-copy">
        <p className="prgl-kicker"><span aria-hidden="true"/> Tres equipos · una ciudad</p>
        <h1>Conquistá<br/><em>la ciudad.</em></h1>
        <p>Conocé los gimnasios, las conquistas y todo lo que te espera en el juego.</p>
      </div>
      <LaunchBadge/>
      <div className="prgl-hero-actions">
        <a className="prgl-hero-main" href="#prgl-marcador">Pulso de equipos <span aria-hidden="true">↘</span></a>
        <a className="prgl-hero-secondary" href="#prgl-guia">Guía de juego <span aria-hidden="true">↗</span></a>
      </div>
    </header>
    <GymBanner gym={myGym} connected={Boolean(result)} allowed={allowed} error={error} />
    <section className="prgl-status" aria-labelledby="prgl-connection">
      <div><p className="prgl-kicker">PUNTA ROLLERS × PR GO</p><h2 id="prgl-connection">{result ? 'Tu cuenta está conectada' : 'Conexión con PR GO'}</h2></div>
      <div role="status">{!allowed ? 'El juego estará disponible para perfiles elegibles. Por ahora podés conocer PR GO.' : error ? (result ? 'Mostrando la última lectura de esta sesión.' : 'No pudimos conectar. Probá de nuevo.') : (result ? 'Datos oficiales del piloto · solo lectura' : 'Consultando tu cuenta…')}</div>
      {allowed && error && <button type="button" onClick={retry}>Volver a intentar</button>}
    </section>

    <section id="prgl-marcador" className="prgl-section prgl-pulse">
      <p className="prgl-kicker">PR GO / PULSO DE EQUIPOS</p><h2>Pulso de los gimnasios</h2>
      <p>Tres equipos, una misma ciudad. {result?.teamTrainingMeters ? 'Kilómetros respaldados que sumaron al gimnasio.' : result ? 'Kilómetros compartidos en PR GO.' : 'Los kilómetros aparecen al conectar.'} No suma kilómetros de La Vuelta ni de Strava.</p>
      <div className="prgl-pulse-overview" aria-live="polite">
        <div><span>DATOS DEL PILOTO</span><strong>{total!==null?km(total):'— km'}</strong><small>Entre los tres gimnasios</small></div>
        <div><span>TERRITORIOS ACTIVOS</span><strong>{result?score.flagCount:'—'}{projection&&!projection.territoryComplete?' · parcial':''}</strong><small>{projection&&!projection.territoryComplete?'Hay zonas sin atribución confirmada':'Banderas verificadas, no conquistas históricas'}</small></div>
      </div>
      <ul className="prgl-pulse-grid" aria-label="Gimnasios de PR GO">{score.teams.map(team=>{
        const row=projection?.rows[houses.findIndex(h=>h.id===team.id)]
        const share=total>0&&team.meters!==null?team.meters/total*100:null
        return <li className="prgl-pulse-team" key={team.id} style={{'--team':team.color}}>
          <div className="prgl-pulse-portrait">
            <img src={'/prgo-art/'+team.id+'.webp'} alt="" loading="lazy"/>
            <span className="prgl-pulse-crest" aria-hidden="true">⚑</span>
          </div>
          <div className="prgl-pulse-copy">
            <span>GIMNASIO {team.name.toUpperCase()}</span>
            <h3>{team.coach}</h3>
            <strong>{team.meters===null?'— km':km(team.meters)}</strong>
            {share===null?<small>Sin porcentaje verificado</small>:<><small>{format.format(share)} % del total</small><progress aria-label={'Aporte de Gimnasio '+team.name} value={share} max={100}/></>}
            <p>{row?'⚑ '+row.zones.length+' '+(row.zones.length===1?'territorio activo':'territorios activos')+(projection.territoryComplete?'':' · parcial'):'⚑ Territorios sin confirmar'}</p>
          </div>
        </li>
      })}</ul>
      <details className="prgl-pulse-circuit"><summary>Ver circuito ilustrativo <span aria-hidden="true">+</span></summary>
        <div className="prgl-chart"><Circuit zones={knownZones}/><span>Circuito ilustrado · no representa distancias</span></div>
      </details>
    </section>

    <section id="prgl-gimnasios" className="prgl-section prgl-team-index">
      <p className="prgl-kicker">Fichas de gimnasios</p><h2>Conocé a los equipos</h2>
      <div className="prgl-team-buttons" aria-label="Elegir gimnasio para ver su ficha">{score.teams.map(team =>
        <button key={team.id} type="button" style={{'--team':team.color}} aria-pressed={active.id === team.id} aria-controls="prgl-team-details" onClick={() => setSelected(team.id)}>
          <span aria-hidden="true">⚑</span><strong>{team.name}</strong><small>{team.coach}</small>
        </button>)}</div>
      <div id="prgl-team-details" className="prgl-details" style={{'--team':active.color}}>
        <div><p className="prgl-kicker">GIMNASIO {active.name}</p><h3>{active.coach}</h3>
          <div className="prgl-flags"><strong>{result ? active.zones.length : '—'}</strong><span>Conquistas activas verificadas</span></div>
          {active.zones.length > 0 ? <ul>{active.zones.map(zone => <li key={zone.id}>⚑ {zone.name}</li>)}</ul> :
            <p>{result ? 'No hay zonas activas atribuidas a este gimnasio en la última lectura.' : 'Las banderas aparecen cuando llega la lectura del piloto.'}</p>}
        </div><GymPlate house={active}/>
      </div>
    </section>

    <section className="prgl-section prgl-mine">
      <div><p className="prgl-kicker">SOLO PARA VOS</p><h2>Mi PR GO</h2>
        <p>{myGym ? 'Tu progreso respaldado en PR GO.' : result ? 'Todavía no elegiste gimnasio. Podrás hacerlo desde la app cuando esté disponible.' : 'Los datos personales aparecen cuando se confirma tu cuenta.'}</p>
      </div>
      <dl><div><dt>Salidas respaldadas</dt><dd>{Number.isFinite(result?.me?.savedOutings) ? result.me.savedOutings : '—'}</dd></div>
        <div><dt>Km privados</dt><dd>{km(result?.me?.privateMeters)}</dd></div>
        <div><dt>Km compartidos</dt><dd>{km(result?.me?.sharedMeters)}</dd></div></dl>
    </section>

    <PRGoGuide ownerAuthId={ownerAuthId} spectator={spectator}/>
    <footer className="prgl-footer"><span>PR GO · PUNTA ROLLERS</span><Link to="/app/ecosistema">Volver a Ecosistema ↗</Link></footer>
  </div>
}
