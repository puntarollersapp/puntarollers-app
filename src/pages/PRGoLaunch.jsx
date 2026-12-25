import { useState } from 'react'
import { Link } from 'react-router-dom'
import './pr-go-launch.css'
import PRGoGuide from './PRGoGuide'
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

function TerritoryBackdrop() {
  const ridges = ['M40 306 230 168 436 215 535 126 724 159 892 34',
    'M20 354 197 228 414 271 544 175 740 213 925 80',
    'M8 403 202 280 401 322 560 223 756 255 978 118',
    'M0 449 205 329 422 368 570 268 778 300 1010 164',
    'M0 490 216 372 446 414 597 312 790 342 1060 200'];
  const wards = [
    ['178,296 358,205 518,242 425,333 300,355','#3c8cff'],
    ['363,206 495,140 651,182 566,255 518,242','#87e955'],
    ['570,256 651,182 825,229 710,322 591,306','#fa5cb7'],
    ['300,355 425,333 518,242 570,256 591,306 531,386 437,416','#9c6ffa'],
    ['592,307 710,323 845,283 936,311 829,388 680,410 531,386','#4dccff'],
  ];
  return <svg className="prgl-hero-terrain" viewBox="0 0 1050 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id="prgl-terrain-lit"><stop stopColor="#273c63"/><stop offset="1" stopColor="#080f20"/></radialGradient>
      <pattern id="prgl-terrain-grid" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M44 0H0v44" fill="none" stroke="#93c3ff" strokeOpacity=".22"/></pattern>
      <linearGradient id="prgl-terrain-fade" x2="0" y2="1"><stop stopColor="#fff" stopOpacity=".08"/><stop offset=".69" stopColor="#fff"/><stop offset="1" stopColor="#fff" stopOpacity=".1"/></linearGradient>
      <mask id="prgl-terrain-mask"><rect width="1050" height="540" fill="url(#prgl-terrain-fade)"/></mask>
      <linearGradient id="prgl-pin-route"><stop stopColor="#739aff"/><stop offset=".5" stopColor="#dbff81"/><stop offset="1" stopColor="#fb8ce1"/></linearGradient>
    </defs>
    <rect width="1050" height="540" fill="url(#prgl-terrain-lit)"/>
    <g mask="url(#prgl-terrain-mask)">
      <path d="M-30 453 462 74 1120 215 598 544Z" fill="url(#prgl-terrain-grid)"/>
      {ridges.map((d,i)=><g key={d}><path d={d} transform={'translate(0 '+(i+8)+')'} fill="none" stroke="#13192d" strokeWidth="5"/><path d={d} fill="none" stroke="#6d8ac0" strokeOpacity=".58" strokeWidth="1.5"/></g>)}
      {wards.map(([shape,color])=><g key={shape}><polygon points={shape} transform="translate(0 8)" fill={color} fillOpacity=".18"/><polygon points={shape} fill={color} fillOpacity=".18" stroke={color} strokeOpacity=".76" strokeWidth="2"/></g>)}
      <path className="prgl-hero-spur" d="m192 332 116-59 79 8 95-77 79 23 41-31 82 34 104-9 38 10" fill="none" stroke="url(#prgl-pin-route)" strokeWidth="4" strokeLinecap="round"/>
      {[[308,273,'#6eabfb'],[482,204,'#d9ff80'],[684,230,'#f79cdd'],[788,221,'#b694ff']].map(([x,y,c])=><g key={x} transform={'translate('+x+' '+y+')'}><circle r="14" fill={c} opacity=".22"/><circle r="4" fill={c}/><path d="M0 0V-24l14 4-14 5" fill="none" stroke={c} strokeWidth="2"/></g>)}
    </g>
  </svg>
}

export default function PRGoLaunch({ ownerAuthId, allowed, houses, result, error, retry, GymPlate, zoneNames }) {
  const [selected, setSelected] = useState('')
  const score = buildLaunchScoreboard(houses, result, zoneNames)
  const myGym = score.teams.find(team => team.id === teamKey(result?.me?.teamId))
  const active = score.teams.find(team => team.id === selected) || myGym || score.teams[0]
  const projection = result ? projectGyms(result) : null
  const total = score.teams.every(team => team.meters !== null) ? score.teams.reduce((sum,team)=>sum+team.meters,0) : null
  const knownZones = score.teams.flatMap(team => team.zones.map(zone => ({ ...zone, color: team.color })))
  return <div className="prgl prgl-cinema">
    <header className="prgl-hero">
      <TerritoryBackdrop/>
      <div className="prgl-hero-copy">
        <img className="prgl-hero-logo" src="/prgo-art/prgo-loader-logo.png" width="1024" height="1024" alt="PR GO"/>
        <p className="prgl-kicker">PUNTA ROLLERS / TEMPORADA 2027</p>
        <h1>Conquistá<br/><em>la ciudad.</em></h1>
        <p>Salí a rodar con tu gimnasio. Completá el recorrido y plantá tu bandera.</p>
        <div className="prgl-links"><a href="#prgl-marcador">Ver los gimnasios ↘</a><a href="#prgl-guia">Cómo conquistar</a></div>
      </div>
      <span className="prgl-hero-caption">Visualización del juego · mapa ilustrativo</span>
    </header>
    <GymBanner gym={myGym} connected={Boolean(result)} allowed={allowed} error={error} />
    <section className="prgl-status" aria-labelledby="prgl-connection">
      <div><p className="prgl-kicker">PUNTA ROLLERS × PR GO</p><h2 id="prgl-connection">{result ? 'Tu cuenta está conectada' : 'Conexión con PR GO'}</h2></div>
      <div role="status">{!allowed ? 'Disponible para cuentas habilitadas.' : error ? (result ? 'Mostrando la última lectura de esta sesión.' : 'No pudimos conectar. Probá de nuevo.') : (result ? 'Datos del piloto de PR GO' : 'Consultando tu cuenta…')}</div>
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

    <section className="prgl-section prgl-mine">
      <div><p className="prgl-kicker">SOLO PARA VOS</p><h2>Mi PR GO</h2>
        <p>{myGym ? 'Tu progreso respaldado en PR GO.' : result ? 'Elegí tu gimnasio en la app.' : 'Conectá tu cuenta para ver tu progreso.'}</p>
      </div>
      <dl><div><dt>Salidas respaldadas</dt><dd>{Number.isFinite(result?.me?.savedOutings) ? result.me.savedOutings : '—'}</dd></div>
        <div><dt>Km privados</dt><dd>{km(result?.me?.privateMeters)}</dd></div>
        <div><dt>Km compartidos</dt><dd>{km(result?.me?.sharedMeters)}</dd></div></dl>
    </section>

    <PRGoGuide ownerAuthId={ownerAuthId}/>
    <footer className="prgl-footer"><span>PR GO · PUNTA ROLLERS</span><Link to="/app/ecosistema">Volver a Ecosistema ↗</Link></footer>
  </div>
}
