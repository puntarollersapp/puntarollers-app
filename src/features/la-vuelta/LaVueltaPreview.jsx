import { useEffect, useId, useMemo, useRef, useState } from 'react'
import terrainUrl from './punta-del-este-terrain.webp'
import VueltaCuriosities from './VueltaCuriosities'
import './laVuelta.css'

const GOAL = 400
const COMMUNITY_GOAL = 25
const MILESTONES = [100, 250, GOAL]
const TRACK = 'M 141,217 C 202,216 256,209 293,237 S 299,295 318,330 S 383,372 435,356 S 525,327 553,296 S 525,265 547,234 S 624,194 679,168 S 735,142 773,130'
const LANDMARKS = [
  { label: 'Puerto', x: 15, y: 59 },
  { label: 'Faro e Iglesia Azul', x: 37, y: 82 },
  { label: 'Los Dedos', x: 73, y: 50, hero: true },
  { label: 'Parada 2 · Clases PR', x: 86, y: 16 },
]
const DEMO_PEOPLE = ['AR', 'BM', 'CR', 'EV', 'FM', 'JL', 'LC', 'MV'].map((name, index) => ({ alumnoId: index, name, photo: '' }))
const format = (n) => new Intl.NumberFormat('es-UY', { maximumFractionDigits: 1 }).format(n)

function VueltaMap({ km }) {
  const route = useRef(null)
  const id = useId()
  const fraction = Math.min(1, Math.max(0, km / GOAL))
  const swept = useRef(fraction)
  const [frame, setFrame] = useState({ checkpoints: [], marker: null, fraction })
  useEffect(() => {
    const line = route.current
    if (!line) return
    const length = line.getTotalLength()
    const position = (at) => {
      const { x, y } = line.getPointAtLength(length * at)
      return [x, y]
    }
    const checkpoints = MILESTONES.map(m=>position(m / GOAL))
    const update = (at) => { swept.current = at; setFrame({checkpoints,marker:position(at),fraction:at}) }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    const from = swept.current
    if (reduce || from === fraction) { update(fraction); return }
    let started
    let animation
    const move = (now) => {
      started ??= now
      const pace = Math.min(1,(now-started)/630)
      update(from+(fraction-from)*(1-(1-pace)**3))
      if(pace<1) animation=requestAnimationFrame(move)
    }
    animation=requestAnimationFrame(move)
    return ()=>cancelAnimationFrame(animation)
  }, [fraction])
  return <div className="vuelta-map-frame">
    <img className="vuelta-map-art" src={terrainUrl} alt="" fetchPriority="high" width="1440" height="864" />
    <div className="vuelta-scan" aria-hidden="true"/>
    <span className="vuelta-map-kicker">PUNTA DEL ESTE / RUTA COLECTIVA</span>
    <span className="vuelta-map-caption">MAPA ILUSTRADO · NO A ESCALA</span>
    <svg className="vuelta-map" viewBox="0 0 920 552" role="img" aria-label={`Mapa ilustrado de Punta del Este, con el Puerto, el Faro y la Iglesia Azul, Los Dedos y la Parada 2 de la Brava. Avance colectivo: ${format(km)} de ${GOAL} kilómetros.`}>
      <defs><filter id={id+'route'} x="-20%" y="-70%" width="140%" height="240%"><feGaussianBlur stdDeviation="7"/></filter></defs>
      <path ref={route} d={TRACK} fill="none" stroke="#050909" strokeWidth="18" strokeLinecap="round"/>
      <path d={TRACK} fill="none" stroke="#eee8f1" strokeWidth="4" strokeDasharray="3 14" strokeLinecap="round" opacity=".65"/>
      {frame.fraction > 0 && <>
        <path d={TRACK} pathLength="1" fill="none" stroke="#bafb4f" strokeWidth="20" opacity=".7" filter={`url(#${id}route)`} strokeDasharray={`${frame.fraction} 1`} strokeLinecap="round"/>
        <path d={TRACK} pathLength="1" fill="none" stroke="#c9fb60" strokeWidth="9" strokeDasharray={`${frame.fraction} 1`} strokeLinecap="round"/>
        <path className="vuelta-travel" d={TRACK} fill="none" stroke="#e4ffad" strokeWidth="3" strokeDasharray="2 24" opacity=".36" strokeLinecap="round"/>
      </>}
      {frame.checkpoints.map(([x,y],i)=>{
        const open=km>=MILESTONES[i]
        const final = i===2
        return <g key={MILESTONES[i]} transform={`translate(${x} ${y})`}>
          <path d={i===1?'M0 12v48':final?'M0 12v20':'M0 -10v-39'} stroke={open?'#c9fb60':'#fda9c5'} strokeWidth="2.5" strokeDasharray="3 4"/>
          <circle r="10" fill={open?'#c9fb60':'#19151d'} stroke={open?'#1a2b15':'#ff83aa'} strokeWidth="4"/>
          <rect x={final?-96:-48} y={i===1?60:final?32:-84} width="96" height="34" rx="11" fill="#12191b" stroke={open?'#c9fb60':'#ff83aa'} opacity=".96"/>
          <text x={final?-48:0} y={i===1?83:final?55:-61} textAnchor="middle" fill={open?'#dfff9d':'#fff0f7'} fontSize="22" fontWeight="850">{MILESTONES[i]} km</text>
        </g>
      })}
      {frame.marker && <g transform={`translate(${frame.marker.join(' ')})`}>
        <circle className="vuelta-map-beacon" r="24" fill="none" stroke="#ff7ba7" strokeWidth="3"/>
        <path d="M0 4C-9 -7 -25 -18 -25 -34a25 25 0 1 1 50 0C25 -18 9 -7 0 4Z" fill="#ff0460" stroke="#ffcbdd" strokeWidth="3"/>
        <path d="M-12 -27h24M-10 -30v-15h8v10l12 4v4m-17 5h.1m7 0h.1m7 0h.1" fill="none" stroke="#fff" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round"/>
      </g>}
    </svg>
    {LANDMARKS.map(({label,x,y,hero})=><span key={label} aria-hidden="true" className={`vuelta-landmark${hero?' vuelta-landmark-hero':''}`} style={{left:`${x}%`,top:`${y}%`}}>{label}</span>)}
  </div>
}

function Avatar({ entry, index }) {
  const [failed, setFailed] = useState(false)
  const photo = typeof entry.photo === 'string' && /^https:\/\//i.test(entry.photo) ? entry.photo : ''
  const firstName = String(entry.name || 'Integrante PR').trim().split(/\s+/)[0]
  const fallback = String(entry.name || 'PR').trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase()
  return <li className="vuelta-avatar" style={{'--lv-phase': `-${(index * 0.81) % 5.4}s`}} title={entry.photo ? firstName : undefined}>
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
      <span className="vuelta-kicker">PUNTA ROLLERS / DESAFÍO COLECTIVO</span>
      <h1>La Vuelta<span>.</span></h1>
      <p>Cada salida nos lleva más lejos.</p><span className="vuelta-tag">Edición de enero · Punta Rollers</span>
    </header>
    <div className="vuelta-tools" aria-label="Modo de vista previa">
      <button type="button" aria-pressed={isDemo} onClick={()=>setMode('demo')}>Simulación de enero</button>
      <button type="button" aria-pressed={!isDemo} disabled={!liveReady} onClick={()=>setMode('live')}>Probar con el mes en curso</button>
    </div>
    <p className="vuelta-notice">{isDemo ? 'Datos de ejemplo · No suma kilómetros reales.' : 'Ensayo con los datos del ranking de este mes · No cuenta para enero.'}</p>
    <VueltaMap km={km}/>
    <section className="vuelta-stats" aria-label="Avance de toda la escuela">
      <div className="vuelta-stat-grid"><div><p className="vuelta-stat-label">Kilómetros entre todos</p><p className="vuelta-total" aria-live="polite"><strong>{format(km)}</strong> / {GOAL} km</p></div><div className="vuelta-pct">{pct}%</div></div>
      <progress aria-label="Progreso de kilómetros" max={GOAL} value={Math.min(km,GOAL)} />
      <p className="vuelta-participation"><strong>{count} / {COMMUNITY_GOAL} personas</strong> para la meta de participación.</p>
      {isDemo && <div className="vuelta-demo-actions"><button type="button" disabled={demoKm >= GOAL} onClick={()=>setDemoKm(k=>Math.min(k+4,GOAL))}>Simular salida de +4 km</button>{demoKm!==248&&<button type="button" onClick={()=>setDemoKm(248)}>Reiniciar</button>}</div>}
    </section>
    <section className="vuelta-people">
      <h2>Rodaron con nosotros</h2>
      <p>{isDemo ? 'Avatares de ejemplo. En el modo del mes en curso podés ver las mini fotos.' : 'Una mini foto por persona que sumó kilómetros, sin puestos ni distancias individuales.'}</p>
      {avatars.length > 0 ? <ul aria-label="Participantes sin orden competitivo">{avatars.map((entry,index)=><Avatar key={entry.alumnoId} entry={entry} index={index}/>)}</ul> : <p>Todavía no hay aportes este mes.</p>}
    </section>
    <VueltaCuriosities km={km} />
    <section className="vuelta-milestones">
      <h2>{next ? `Próximo hito: ${next} km` : 'Meta de kilómetros alcanzada'}</h2>
      <p>{next ? `Faltan ${format(Math.max(0,next-km))} km.` : ready ? '¡Meta grupal cumplida!' : `Faltan ${COMMUNITY_GOAL-count} personas para completar la meta grupal.`}</p>
      <ol>{MILESTONES.map(target=><li key={target} data-reached={km >= target}><span>{target} km</span><strong>{km>=target ? 'Alcanzado' : 'Por desbloquear'}</strong></li>)}</ol>
      <small>Los hitos son de prueba. No se entregan premios ni insignias.</small>
    </section>
  </div>
}
