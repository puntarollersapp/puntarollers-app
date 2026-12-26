import { useEffect, useId, useMemo, useRef, useState } from 'react'
import terrainUrl from './costa-pr-terrain.webp'
import VueltaCuriosities from './VueltaCuriosities'
import { VueltaCommunity } from './VueltaCommunity'
import VueltaRewardLine, {VueltaGuide} from './VueltaRewardLine'
import './laVueltaExpansion.css'
import VueltaHistory from './VueltaHistory'
import './laVuelta.css'
import './laVuelta2027.css'
import './vueltaOrbit2027.css'

const GOAL = 400
const COMMUNITY_GOAL = 25
const MILESTONES = [100, 250, GOAL]
const TRACK = 'M 136,203 C 178,220 204,205 237,216 S 280,247 329,247 S 360,272 414,262 S 477,236 513,248 S 553,269 599,257 S 634,235 666,256 S 737,291 797,258'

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
    <img className="vuelta-map-art" src={terrainUrl} alt="" fetchPriority="high" width="1440" height="960" />
    <div className="vuelta-scan" aria-hidden="true"/>
    <span className="vuelta-map-kicker">LA VUELTA / RUTA COLECTIVA</span>
    <span className="vuelta-map-caption">RECORRIDO SIMBÓLICO</span>
    <svg className="vuelta-map" viewBox="0 0 920 552" role="img" aria-label={`Recorrido simbólico, sin escala geográfica. Avance colectivo: ${format(km)} de ${GOAL} kilómetros.`}>
      <defs><filter id={id+'route'} x="-20%" y="-70%" width="140%" height="240%"><feGaussianBlur stdDeviation="7"/></filter></defs>
      <path ref={route} d={TRACK} fill="none" stroke="#050909" strokeWidth="18" strokeLinecap="round"/>
      <path d={TRACK} fill="none" stroke="#eee8f1" strokeWidth="4" strokeDasharray="3 14" strokeLinecap="round" opacity=".65"/>
      {frame.fraction > 0 && <>
        <path d={TRACK} pathLength="1" fill="none" stroke="#7fffd4" strokeWidth="20" opacity=".7" filter={`url(#${id}route)`} strokeDasharray={`${frame.fraction} 1`} strokeLinecap="round"/>
        <path d={TRACK} pathLength="1" fill="none" stroke="#98ffe5" strokeWidth="9" strokeDasharray={`${frame.fraction} 1`} strokeLinecap="round"/>
        <path className="vuelta-travel" d={TRACK} fill="none" stroke="#edfff8" strokeWidth="3" strokeDasharray="2 24" opacity=".36" strokeLinecap="round"/>
      </>}
      {frame.checkpoints.map(([x,y],i)=>{
        const open=km>=MILESTONES[i]
        return <g key={MILESTONES[i]} transform={`translate(${x} ${y})`}>
          <path d={i===1?'M0 12v48':'M0 -10v-39'} stroke={open?'#7fffd4':'#b29af5'} strokeWidth="2.5" strokeDasharray="3 4"/>
          <circle r="10" fill={open?'#7fffd4':'#191e41'} stroke={open?'#1a344b':'#ae8dff'} strokeWidth="4"/>
          <rect x="-48" y={i===1?60:-84} width="96" height="34" rx="11" fill="#12191b" stroke={open?'#7fffd4':'#ae8dff'} opacity=".96"/>
          <text x="0" y={i===1?83:-61} textAnchor="middle" fill={open?'#dcfff2':'#ede6ff'} fontSize="22" fontWeight="850">{MILESTONES[i]} km</text>
        </g>
      })}
      {frame.marker && <g transform={`translate(${frame.marker.join(' ')})`}>
        <circle className="vuelta-map-beacon" r="24" fill="none" stroke="#b29af5" strokeWidth="3"/>
        <path d="M0 4C-9 -7 -25 -18 -25 -34a25 25 0 1 1 50 0C25 -18 9 -7 0 4Z" fill="#9272eb" stroke="#e1d7ff" strokeWidth="3"/>
        <path d="M-12 -27h24M-10 -30v-15h8v10l12 4v4m-17 5h.1m7 0h.1m7 0h.1" fill="none" stroke="#fff" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round"/>
      </g>}
    </svg>
  </div>
}


export default function LaVueltaPreview({ participants = [], liveReady = false, viewer }) {
  const roster = useMemo(()=>liveReady
    ? participants.filter(row=>Number.isFinite(Number(row.km)) && Number(row.km)>0).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'es-UY'))
    : [],[participants,liveReady])
  const km = roster.reduce((sum,row)=>sum+Number(row.km),0)
  return <div className="vuelta">
    <header className="vuelta-hero">
      <span className="vuelta-kicker">PUNTA ROLLERS / DESAFÍO COLECTIVO</span>
      <h1>La Vuelta<span>.</span></h1>
      <p>Cada salida nos lleva más lejos.</p><span className="vuelta-tag">Mes en curso · Punta Rollers</span>
    </header>
    {!liveReady ? <p className="vuelta-notice" role="status">Esperando los kilómetros confirmados del mes. No mostramos datos de ejemplo.</p> : <>
      <p className="vuelta-notice">Kilómetros reales del mes en curso · La edición de enero todavía no comenzó.</p>
      <VueltaCommunity roster={roster} km={km} goal={GOAL} isDemo={false} countGoal={COMMUNITY_GOAL} afterEnergy={<VueltaRewardLine km={km} milestones={MILESTONES} people={roster.length} countGoal={COMMUNITY_GOAL}/>}/>
      <VueltaHistory/>
      <details className="lv-discover"><summary><span>01</span><div><strong>Recorrido de La Vuelta</strong><small>Mapa simbólico y cómo participás</small></div><b aria-hidden="true">+</b></summary><VueltaMap km={km}/><VueltaGuide/></details>
      <details className="lv-discover"><summary><span>02</span><div><strong>Curiosidades</strong><small>El viaje en números y reacciones</small></div><b aria-hidden="true">+</b></summary><VueltaCuriosities km={km} viewer={viewer}/></details>
    </>}
    {!liveReady && <VueltaHistory/>}
  </div>
}

