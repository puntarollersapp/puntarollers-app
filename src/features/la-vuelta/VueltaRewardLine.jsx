import {useState} from 'react'
import VueltaIcon from './VueltaIcon'
import './vueltaRoute2027.css'
import './goalsPremium2027.css'

const levels=[
  {title:'Primer impulso',icon:'bolt'},
  {title:'Modo equipo',icon:'sparkle'},
  {title:'La Vuelta completa',icon:'flag'},
]
const fmt=n=>new Intl.NumberFormat('es-UY',{maximumFractionDigits:1}).format(n)

export function VueltaGuide(){
  return <section className="lv-guide" aria-label="Cómo funciona La Vuelta">
    <div className="lv-sectionhead"><span className="vuelta-kicker">LA IDEA EN 20 SEGUNDOS</span><h2>¿Cómo funciona?</h2></div>
    <ol><li><b>01</b><p><strong>Registrá tu salida.</strong> Los kilómetros válidos del período se suman al total de la escuela.</p></li><li><b>02</b><p><strong>Avanzamos juntos.</strong> Cada aporte mueve la ruta y enciende la rueda. No hay puestos individuales.</p></li><li><b>03</b><p><strong>Alcanzamos metas.</strong> El grupo alcanza tres objetivos de distancia. El último también pide participación.</p></li></ol>
    <p>Las metas son comunitarias: no asignan premios ni posiciones individuales.</p>
  </section>
}

export default function VueltaRewardLine({km,milestones,people,countGoal}){
  const [selected,setSelected]=useState(null)
  const statuses=milestones.map((m,i)=>({
    m,
    distance:km>=m,
    open:km>=m&&(i!==2||people>=countGoal),
    progress:Math.max(0,Math.min(1,km/m)),
  }))
  const next=statuses.findIndex(s=>!s.open)
  const active=selected??(next===-1?statuses.length-1:next)
  const current=statuses[active]
  if(!current)return null
  const completed=statuses.filter(s=>s.open).length
  return <section className="lv-goals-premium" aria-label="Metas Punta Rollers en Calle">
    <header className="lv-goals-header">
      <div><span className="lv-goals-kicker"><i/> RUMBO A LA META</span><h2>Metas Punta Rollers en Calle</h2></div>
      <div className="lv-goals-count"><strong>{completed}<span> / {statuses.length}</span></strong><small>METAS LOGRADAS</small></div>
    </header>
    <div className="lv-goals-total"><span>Distancia colectiva</span><strong>{fmt(km)} <small>km</small></strong></div>
    <div className="lv-goals-board" role="group" aria-label="Elegí una meta de la comunidad">
      {statuses.map(({m,open,distance,progress},i)=>{
        const phase=open?'open':distance?'participation':'locked'
        return <button type="button" className="lv-goals-level" key={m} data-level={i} data-phase={phase} aria-pressed={active===i} aria-label={`${levels[i].title}, ${m} km, ${open?'meta lograda':distance?'distancia cumplida, falta participación':'en camino'}`} onClick={()=>setSelected(i)}>
          <span className="lv-goals-stage">NIVEL 0{i+1}</span>
          <span className="lv-goals-insignia" aria-hidden="true">
            <svg className="lv-goals-emblem" viewBox="0 0 100 106" fill="none">
              <path className="lv-goals-shield" d="M50 5 87 23 90 66 50 96 10 66 13 23Z"/>
              <path className="lv-goals-bevel" d="M50 12 80 27 83 63 50 88 17 63 20 27Z"/>
              <path className="lv-goals-wings" d="M5 38H16M5 46H13M84 38H95M87 46H95M33 91 50 103 67 91"/>
              <circle className="lv-goals-ring-track" cx="50" cy="49" r="30"/>
              <circle className="lv-goals-ring-value" cx="50" cy="49" r="30" pathLength="100" transform="rotate(-90 50 49)" strokeDasharray={`${progress*100} 100`}/>
              <path className="lv-goals-tick" d="M50 5v6M13 23l5 3m69-3-5 3"/>
            </svg>
            <span className="lv-goals-symbol"><VueltaIcon name={levels[i].icon} size={27} strokeWidth={2.3}/></span>
            {open&&<span className="lv-goals-done">✓</span>}
          </span>
          <strong>{m}<small> km</small></strong>
          <span className="lv-goals-name">{levels[i].title}</span>
          <span className="lv-goals-status"><i/>{open?'Lograda':distance?'Participación':'En camino'}</span>
        </button>
      })}
    </div>
    <div className="lv-goals-detail" key={active} data-level={active} data-phase={current.open?'open':current.distance?'participation':'locked'} aria-live="polite">
      <div className="lv-goals-detail-top"><div><span className="lv-goals-detail-kicker">Nivel 0{active+1} <span>·</span> {current.open?'Meta lograda':current.distance?'Falta participación':'En camino'}</span><h3>{levels[active].title}</h3></div><strong className="lv-goals-percent" aria-label={Math.round(current.progress*100)+'% de distancia'}>{Math.round(current.progress*100)}<small>%</small><span className="lv-goals-percent-label">DISTANCIA</span></strong></div>
      <p>{current.open?'¡Meta lograda en equipo!':km<current.m?`Faltan ${fmt(current.m-km)} km${active===2?` y la meta final pide ${countGoal} personas en total`:''}.`:`Distancia cumplida. Faltan ${countGoal-people} personas.`}</p>
      <div className="lv-goals-meter">
        <div><span>Distancia</span><strong>{fmt(Math.min(km,current.m))} / {current.m} km</strong></div>
        <progress max={current.m} value={Math.max(0,Math.min(km,current.m))} aria-label="Distancia de la meta"/>
      </div>
      {active===2&&<div className="lv-goals-meter">
        <div><span>Participación</span><strong>{people} / {countGoal} personas</strong></div>
        <progress max={countGoal} value={Math.max(0,Math.min(people,countGoal))} aria-label="Participación de la meta"/>
      </div>}
    </div>
    <footer className="lv-goals-foot"><VueltaIcon name="flag" size={15}/><small>Metas colectivas de distancia y participación. No otorgan premios.</small></footer>
  </section>
}
