import { useEffect, useId, useMemo, useRef, useState } from 'react'
import './laVuelta.css'

const GOAL = 400
const COMMUNITY_GOAL = 25
const MILESTONES = [100, 250, GOAL]
const TRACK = 'M 95,178 C 161,183 120,267 235,253 S 345,321 425,296 S 484,242 538,251 S 598,222 618,175 S 676,134 718,148 S 783,103 858,109'
const SHORE = 'M0 0H920V103 C825 91 797 119 747 155 C707 189 676 173 646 208 C604 253 561 263 530 293 C490 331 458 339 423 375 C402 398 384 405 355 388 C314 362 305 322 267 307 C206 284 171 312 117 278 C64 247 53 207 0 207Z'
const DEMO_PEOPLE = ['AR', 'BM', 'CR', 'EV', 'FM', 'JL', 'LC', 'MV'].map((name, index) => ({ alumnoId: index, name, photo: '' }))
const format = (n) => new Intl.NumberFormat('es-UY', { maximumFractionDigits: 1 }).format(n)

function VueltaMap({ km }) {
  const route = useRef(null)
  const id = useId()
  const fraction = Math.min(1, Math.max(0, km / GOAL))
  const [points, setPoints] = useState([])
  useEffect(() => {
    const line = route.current
    if (!line) return
    const length = line.getTotalLength()
    setPoints(MILESTONES.map(m => m / GOAL).concat(fraction).map(at => {
      const { x, y } = line.getPointAtLength(length * at)
      return [x, y]
    }))
  }, [fraction])
  return <svg className="vuelta-map" viewBox="0 0 920 445" role="img" aria-label={`Mapa ilustrado de la costa. Avance colectivo: ${format(km)} de ${GOAL} kilómetros.`}>
    <defs>
      <linearGradient id={id+'water'} x2=".76" y2="1"><stop stopColor="#123c6a"/><stop offset="1" stopColor="#148a95"/></linearGradient>
      <linearGradient id={id+'land'} x2="0" y2="1"><stop stopColor="#d4e5d2"/><stop offset="1" stopColor="#f2d7a7"/></linearGradient>
      <pattern id={id+'streets'} width="52" height="35" patternUnits="userSpaceOnUse" patternTransform="rotate(17)">
        <rect width="45" height="28" x="4" y="4" rx="4" fill="#294351" opacity=".14"/><path d="M 0 0H52 M 0 0V35 M 0 18H52" stroke="#fff9e8" strokeWidth="2" opacity=".95"/>
      </pattern>
      <clipPath id={id+'coast'}><path d={SHORE}/></clipPath>
    </defs>
    <rect width="920" height="445" fill={`url(#${id}water)`}/>
    <path d={SHORE} transform="translate(0 12)" fill="none" stroke="#97f3e2" strokeWidth="6" opacity=".25"/>
    <path d={SHORE} fill={`url(#${id}land)`} stroke="#ffe1ad" strokeWidth="13"/>
    <g clipPath={`url(#${id}coast)`}>
      <rect width="920" height="445" fill={`url(#${id}streets)`}/>
      <path d="M-30 197Q190 147 351 210T650 96L952 54M299 -30Q327 197 445 399M578 -10L521 325" fill="none" stroke="#fdf1cf" strokeWidth="8"/>
      <path d="M70 110l54 -20 52 15 6 25 -52 14zM530 96l63 13 10 52 -57 17 -44 -53zM248 274l65 -20 31 52 -44 37zM722 34l58 -24 44 27 -45 36z" fill="#8bb29a" opacity=".85"/>
    </g>
    <g fill="none" stroke="#c7fff1" strokeWidth="3" opacity=".35"><path d="M58 301q22 -12 45 0m-28 16q18 -8 33 0m523 45q32 -14 61 0m-26 16q19 -8 37 0m47 -109q34 -15 63 0"/></g>
    <path d="M406 340h15v9h-15zM408 349l-4 34h19l-4-34z" fill="#fff7e3"/><path d="M407 360h14l1 7h-16zM403 340l11-8 11 8z" fill="#d15e3d"/>
    <path d={TRACK} fill="none" stroke="white" strokeWidth="15" opacity=".9" strokeLinecap="round"/>
    <path ref={route} d={TRACK} fill="none" stroke="#5b7182" strokeWidth="6" strokeDasharray="9 11" strokeLinecap="round"/>
    {fraction > 0 && <path d={TRACK} pathLength="1" fill="none" stroke="#00a58b" strokeWidth="10" strokeDasharray={`${fraction} 1`} strokeLinecap="round"/>}
    {points.slice(0,3).map(([x,y], i) => <g key={MILESTONES[i]} transform={`translate(${x} ${y})`}>
      <circle r="8" fill={km>=MILESTONES[i]?'#00aa8e':'#f8fbfb'} stroke="#143545" strokeWidth="3"/>
      <rect x={i===2?-79:-40} y={i===1?-68:-56} width="80" height="29" rx="14" fill="#fffaf0"/>
      <text x={i===2?-39:0} y={i===1?-48:-35} textAnchor="middle" fill="#153446" fontSize="18" fontWeight="800">{MILESTONES[i]} km</text>
    </g>)}
    {points[3] && <g transform={`translate(${points[3].join(' ')})`}><path d="M0 5C-8 -7 -23 -18 -23 -31a23 23 0 1 1 46 0C23 -18 8 -7 0 5Z" fill="#ff8b42" stroke="white" strokeWidth="3"/><path d="M-12 -17L13 -40M4 -40h9v9" fill="none" stroke="#142b41" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/></g>}
  </svg>
}

function Avatar({ entry, index }) {
  const [failed, setFailed] = useState(false)
  const photo = typeof entry.photo === 'string' && /^https:\/\//i.test(entry.photo) ? entry.photo : ''
  const firstName = String(entry.name || 'Integrante PR').trim().split(/\s+/)[0]
  const fallback = String(entry.name || 'PR').trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase()
  return <li className="vuelta-avatar" title={entry.photo ? firstName : undefined}>
    {photo && !failed ? <img src={photo} alt={firstName} referrerPolicy="no-referrer" loading="lazy" onError={()=>setFailed(true)}/> : <span style={{'--avatar-hue': 162+(index*47)%200}} aria-label={firstName}>{fallback}</span>}
  </li>
}

export default function LaVueltaPreview({ participants = [], liveReady = false }) {
  const [mode, setMode] = useState('demo')
  const [demoKm, setDemoKm] = useState(248)
  const isDemo = mode === 'demo'
  const roster = useMemo(()=> participants.filter(row=>Number(row.km)>0).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'es-UY')), [participants])
  const km = isDemo ? demoKm : roster.reduce((acc,row)=>acc+Number(row.km),0)
  const count = isDemo ? 18 : roster.length
  const avatars = isDemo ? DEMO_PEOPLE : roster
  const next = MILESTONES.find(at=>at>km)
  const pct = Math.max(0, Math.min(100,Math.round(km/GOAL*100)))
  const ready = km >= GOAL && count >= COMMUNITY_GOAL
  return <div className="vuelta">
    <header className="vuelta-hero">
      <span className="vuelta-kicker">PUNTA ROLLERS · DESAFÍO DE ENERO</span>
      <h1>La Vuelta de<br/>Punta Rollers<span>.</span></h1>
      <p>Cada salida nos lleva más lejos.</p>
    </header>
    <div className="vuelta-tools" aria-label="Modo de vista previa">
      <button type="button" aria-pressed={isDemo} onClick={()=>setMode('demo')}>Simulación de enero</button>
      <button type="button" aria-pressed={!isDemo} disabled={!liveReady} onClick={()=>setMode('live')}>Probar con el mes en curso</button>
    </div>
    <p className="vuelta-notice">{isDemo ? 'Datos de ejemplo · No suma kilómetros reales.' : 'Ensayo con los datos del ranking de este mes · No cuenta para enero.'}</p>
    <VueltaMap km={km}/>
    <section className="vuelta-stats" aria-label="Avance de toda la escuela">
      <p className="vuelta-total" aria-live="polite"><strong>{format(km)}</strong> / {GOAL} km</p>
      <p>Kilómetros entre todos · {pct}%</p>
      <progress aria-label="Progreso de kilómetros" max={GOAL} value={Math.min(km,GOAL)} />
      <p><strong>{count} / {COMMUNITY_GOAL} personas</strong> para la meta de participación.</p>
      {isDemo && <div className="vuelta-demo-actions"><button type="button" disabled={demoKm >= GOAL} onClick={()=>setDemoKm(k=>Math.min(k+4,GOAL))}>Simular salida de +4 km</button>{demoKm!==248&&<button type="button" onClick={()=>setDemoKm(248)}>Reiniciar</button>}</div>}
    </section>
    <section className="vuelta-people">
      <h2>Rodaron con nosotros</h2>
      <p>{isDemo ? 'Avatares de ejemplo. En el modo del mes en curso podés ver las mini fotos.' : 'Una mini foto por persona que sumó kilómetros, sin puestos ni distancias individuales.'}</p>
      {avatars.length > 0 ? <ul aria-label="Participantes sin orden competitivo">{avatars.map((entry,index)=><Avatar key={entry.alumnoId} entry={entry} index={index}/>)}</ul> : <p>Todavía no hay aportes este mes.</p>}
    </section>
    <section className="vuelta-milestones">
      <h2>{next ? `Próximo hito: ${next} km` : 'Meta de kilómetros alcanzada'}</h2>
      <p>{next ? `Faltan ${format(Math.max(0,next-km))} km.` : ready ? '¡Meta grupal cumplida!' : `Faltan ${COMMUNITY_GOAL-count} personas para completar la meta grupal.`}</p>
      <ol>{MILESTONES.map(target=><li key={target}><span>{target} km</span><strong>{km>=target ? 'Alcanzado' : 'Por desbloquear'}</strong></li>)}</ol>
      <small>Los hitos son de prueba. No se entregan premios ni insignias.</small>
    </section>
  </div>
}
