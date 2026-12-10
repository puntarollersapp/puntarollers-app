import {useState} from 'react'
import VueltaIcon from './VueltaIcon'

const levels=[
  {title:'Primer impulso',icon:'bolt',path:'M0 75 C38 75 54 44 100 75'},
  {title:'Modo equipo',icon:'sparkle',path:'M100 75 C160 115 235 28 300 75'},
  {title:'La Vuelta completa',icon:'flag',path:'M300 75 C360 115 435 28 500 75'},
]
const fmt=n=>new Intl.NumberFormat('es-UY',{maximumFractionDigits:1}).format(n)

export function VueltaGuide(){
  return <section className="lv-guide" aria-label="Cómo funciona La Vuelta">
    <div className="lv-sectionhead"><span className="vuelta-kicker">LA IDEA EN 20 SEGUNDOS</span><h2>¿Cómo funciona?</h2></div>
    <ol><li><b>01</b><p><strong>Registrá tu salida.</strong> Los kilómetros válidos del período se suman al total de la escuela.</p></li><li><b>02</b><p><strong>Avanzamos juntos.</strong> Cada aporte mueve la ruta y enciende la rueda. No hay puestos individuales.</p></li><li><b>03</b><p><strong>Desbloqueamos hitos.</strong> El grupo abre tres niveles al llegar a las metas. El último también pide participación.</p></li></ol>
    <details><summary>¿Y qué pasa con el PR UNLOCK de hoy?</summary><p>El ranking actual cuenta el mes calendario. PR UNLOCK empieza de cero en las fechas de cada misión: el grupo desbloquea niveles y el primer puesto se lleva solo el premio mayor alcanzado. Esa regla sigue vigente en el sistema actual. La Vuelta es una prueba colectiva y todavía no entrega premios.</p></details>
  </section>
}

export default function VueltaRewardLine({km,milestones,people,countGoal}){
  const [selected,setSelected]=useState(null)
  const [revealed,setRevealed]=useState({})
  const statuses=milestones.map((m,i)=>({m,open:km>=m&&(i!==2||people>=countGoal)}))
  const active=selected??Math.max(0,statuses.findIndex(s=>!s.open))
  const current=statuses[active]
  return <section className="vuelta-milestones lv-reward-line">
    <div className="lv-sectionhead"><span className="vuelta-kicker">RECOMPENSAS DE LA COMUNIDAD</span><h2>Ruta de premios</h2><p><strong>{fmt(km)} km</strong> entre todos. Tocá un círculo para ver ese nivel.</p></div>
    <div className="lv-reward-map">
      <svg viewBox="0 0 600 150" preserveAspectRatio="none" className="lv-reward-path" aria-hidden="true">
        {levels.map(({path},i)=>{
          const previous=milestones[i-1]||0
          const amount=Math.max(0,Math.min(1,(km-previous)/(milestones[i]-previous)))
          return <g key={path}><path d={path} className="lv-reward-track"/><path d={path} pathLength="1" className="lv-reward-charge" style={{strokeDasharray:amount+' 1'}}/><path d={path} className="lv-reward-sparks"/></g>
        })}
      </svg>
      <div className="lv-reward-nodes">
        {statuses.map(({m,open},i)=><button type="button" key={m} className="lv-prize-node" data-open={open} aria-pressed={active===i} aria-label={`${levels[i].title}: ${m} km, ${open?'desbloqueado':'bloqueado'}`} onClick={()=>setSelected(i)}>
          <span className="lv-prize-orb"><VueltaIcon name={open?levels[i].icon:'lock'} size={28}/></span>
          <strong>{m} km</strong><small>{open?'Desbloqueado':'Bloqueado'}</small>
        </button>)}
      </div>
    </div>
    <div className="lv-prize-info" key={active} data-revealed={current.open&&Boolean(revealed[active])}>
      <div><span>NIVEL 0{active+1}</span><h3>{levels[active].title}</h3>
      <p>{current.open?'¡Hito logrado en equipo!':km<current.m?`Faltan ${fmt(current.m-km)} km${active===2?` y la meta final pide ${countGoal} personas en total`:''}.`:`Distancia cumplida. Faltan ${countGoal-people} personas.`}</p></div>
      {current.open&&<button className="lv-secondary" type="button" disabled={Boolean(revealed[active])} onClick={()=>setRevealed(v=>({...v,[active]:true}))}>{revealed[active]?'Hito revelado':'Revelar hito'}</button>}
    </div>
    <small>Simulación. No cambia los premios del PR UNLOCK actual.</small>
  </section>
}

