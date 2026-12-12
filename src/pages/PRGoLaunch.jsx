import { useState } from 'react'
import { Link } from 'react-router-dom'
import './pr-go-launch.css'
import PRGoGuide from './PRGoGuide'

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
    if (!team || !Object.hasOwn(zoneNames, zone.id) || seen.has(zone.id)) continue
    seen.add(zone.id)
    team.zones.push({ id: zone.id, name: zoneNames[zone.id] })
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
  const label = gym ? 'Gimnasio ' + gym.name : connected ? 'Sin confirmar' :
    !allowed ? 'No disponible' : error ? 'Sin conexión con PR GO' : 'Consultando PR GO…'
  return <aside className="prgl-gym-banner" aria-label="Tu gimnasio en PR GO"
    style={{ '--prgl-banner-color': gym?.color || '#a9b7ca' }}>
    <svg className="prgl-gym-banner-mark" viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
      <path d="M5 21V4m0 1h14l-3 4 3 4H5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <span className="prgl-gym-banner-copy" aria-live="polite"><span>Tu gimnasio es</span><strong>{label}</strong></span>
    {gym && <small>{error ? 'Última lectura' : 'Desde PR GO'}</small>}
  </aside>
}

export default function PRGoLaunch({ allowed, houses, result, error, retry, Mark, GymPlate, zoneNames }) {
  const [selected, setSelected] = useState('')
  const score = buildLaunchScoreboard(houses, result, zoneNames)
  const myGym = score.teams.find(team => team.id === teamKey(result?.me?.teamId))
  const active = score.teams.find(team => team.id === selected) || myGym || score.teams[0]
  const knownZones = score.teams.flatMap(team => team.zones.map(zone => ({ ...zone, color: team.color })))
  return <div className="prgl">
    <header className="prgl-hero">
      <div className="prgl-hero-copy">
        <p className="prgl-kicker">PUNTA ROLLERS / PR GO</p>
        <h1>Las calles<br/><em>son tuyas.</em></h1>
        <p>Rodá con tu gimnasio. Sumá kilómetros. Mové el mapa.</p>
        <div className="prgl-links"><a href="#prgl-marcador">Ver marcador</a><a href="#prgl-guia">Cómo se juega ↗</a></div>
      </div>
      <div className="prgl-orbit" aria-hidden="true"><Mark /></div>
    </header>
    <GymBanner gym={myGym} connected={Boolean(result)} allowed={allowed} error={error} />
    <section className="prgl-status" aria-labelledby="prgl-connection">
      <div><p className="prgl-kicker">PUNTA ROLLERS × PR GO</p><h2 id="prgl-connection">{result ? 'Tu cuenta está conectada' : 'Conexión con PR GO'}</h2></div>
      <div role="status">{!allowed ? 'Disponible para cuentas habilitadas.' : error ? (result ? 'Mostrando la última lectura de esta sesión.' : 'No pudimos conectar. Probá de nuevo.') : (result ? 'Datos del piloto de PR GO' : 'Consultando tu cuenta…')}</div>
      {allowed && error && <button type="button" onClick={retry}>Volver a intentar</button>}
    </section>

    <section id="prgl-marcador" className="prgl-section">
      <p className="prgl-kicker">MARCADOR / POR EQUIPOS</p><h2>El pulso de los gimnasios</h2>
      <p>{result?.teamTrainingMeters ? 'Kilómetros respaldados que sumaron al gimnasio.' : result ? 'Kilómetros de las salidas compartidas en PR GO.' : 'Los kilómetros aparecen al conectar. No estamos mostrando cifras de ejemplo.'} No suma kilómetros de La Vuelta ni de Strava.</p>
      <div className="prgl-arena">
        <div className="prgl-bars">{score.byDistance.map(team =>
          <div key={team.id} className="prgl-bar" style={{'--team':team.color}}>
            <div><strong>{team.name}</strong><span>{km(team.meters)}</span></div>
            {team.meters === null ? <div className="prgl-unknown" aria-hidden="true"/> :
              <progress aria-label={'Kilómetros de Gimnasio ' + team.name} value={team.meters} max={score.max}/>}
          </div>)}</div>
        <div className="prgl-chart"><Circuit zones={knownZones}/><span>Circuito ilustrado · no representa distancias</span></div>
      </div>
    </section>

    <section id="prgl-gimnasios" className="prgl-section">
      <p className="prgl-kicker">TRES GIMNASIOS / UNA CIUDAD</p><h2>Conocé a los equipos</h2>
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

    <PRGoGuide />

    <section className="prgl-section prgl-mine">
      <div><p className="prgl-kicker">SOLO PARA VOS</p><h2>Mi PR GO</h2>
        <p>{myGym ? 'Tu progreso respaldado en PR GO.' : result ? 'Elegí tu gimnasio en la app.' : 'Conectá tu cuenta para ver tu progreso.'}</p>
      </div>
      <dl><div><dt>Salidas respaldadas</dt><dd>{Number.isFinite(result?.me?.savedOutings) ? result.me.savedOutings : '—'}</dd></div>
        <div><dt>Km privados</dt><dd>{km(result?.me?.privateMeters)}</dd></div>
        <div><dt>Km compartidos</dt><dd>{km(result?.me?.sharedMeters)}</dd></div></dl>
    </section>

    <footer className="prgl-footer"><span>PR GO · PUNTA ROLLERS</span><Link to="/app/ecosistema">Volver a Ecosistema ↗</Link></footer>
  </div>
}
