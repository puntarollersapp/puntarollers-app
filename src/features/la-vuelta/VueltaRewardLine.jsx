import {useState} from 'react'
import VueltaIcon from './VueltaIcon'
import './vueltaRoute2027.css'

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
  return <section className="vuelta-milestones lv-reward-line lv-premium-route" aria-label="Metas Punta Rollers en Calle">
    <div className="lv-sectionhead"><span className="vuelta-kicker">OBJETIVOS DE LA COMUNIDAD</span><h2>Metas Punta Rollers en Calle</h2><p>Un recorrido, tres hitos y un equipo.</p></div>
    <div className="lv-route-console">
      <div><span>DISTANCIA COLECTIVA</span><strong>{fmt(km)} <small>km</small></strong></div>
      <div className="lv-route-count"><span>{completed} / {statuses.length}</span><small>Hitos alcanzados</small></div>
    </div>
    <div className="lv-route-stations" role="group" aria-label="Elegí un hito de la ruta">
      {statuses.map(({m,open,distance,progress},i)=>{
        const phase=open?'open':distance?'participation':'locked'
        return <button type="button" className="lv-route-station" key={m} data-phase={phase} aria-pressed={active===i} aria-label={`${levels[i].title}, ${m} km, ${open?'meta lograda':distance?'distancia cumplida, falta participación':'en camino'}`} onClick={()=>setSelected(i)}>
          <span className="lv-route-index" aria-hidden="true">0{i+1}</span>
          <span className="lv-route-badge" aria-hidden="true"><VueltaIcon name={levels[i].icon} size={26}/></span>
          <span className="lv-route-station-copy">
            <span>{levels[i].title}</span>
            <strong>{m} <small>km</small></strong>
            <span className="lv-route-state"><i aria-hidden="true"/>{open?'Hito logrado':distance?'Falta participación':'En camino'}</span>
          </span>
          <span className="lv-route-rail" aria-hidden="true"><i style={{width:`${progress*100}%`}}/></span>
        </button>
      })}
    </div>
    <div className="lv-route-detail" key={active} data-phase={current.open?'open':current.distance?'participation':'locked'} aria-live="polite">
      <div className="lv-route-detail-top">
        <span className="lv-route-detail-tag"><span>HITO 0{active+1}</span><strong>{current.open?'LOGRADO':current.distance?'PARTICIPACIÓN PENDIENTE':'EN CAMINO'}</strong></span>
        <VueltaIcon name={current.open?'sparkle':'flag'} size={28}/>
      </div>
      <h3>{levels[active].title}</h3>
      <p>{current.open?'¡Hito logrado en equipo!':km<current.m?`Faltan ${fmt(current.m-km)} km${active===2?` y la meta final pide ${countGoal} personas en total`:''}.`:`Distancia cumplida. Faltan ${countGoal-people} personas.`}</p>
      <div className="lv-route-meter">
        <div><span>Distancia</span><strong>{fmt(Math.min(km,current.m))} / {current.m} km</strong></div>
        <progress max={current.m} value={Math.max(0,Math.min(km,current.m))} aria-label="Distancia del hito"/>
      </div>
      {active===2&&<div className="lv-route-meter">
        <div><span>Participación</span><strong>{people} / {countGoal} personas</strong></div>
        <progress max={countGoal} value={Math.max(0,Math.min(people,countGoal))} aria-label="Participación del hito"/>
      </div>}

    </div>
    <div className="lv-route-disclaimer"><VueltaIcon name="flag" size={15}/><small>Metas colectivas de distancia y participación. No otorgan premios.</small></div>
  </section>
}
