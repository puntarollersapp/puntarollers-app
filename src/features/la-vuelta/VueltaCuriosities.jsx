import { useState } from 'react'
import VueltaIcon from './VueltaIcon'
import { FACT_EDITIONS, factPicks } from './curiosities.mjs'

const icons={map:'orbit',walk:'clock',lap:'scan'}
export default function VueltaCuriosities({km}) {
  const [edition,setEdition]=useState(0)
  const facts=factPicks(km,edition)
  return <section className="vuelta-curiosities lv-curiosities" aria-label="Curiosidades de la distancia">
    <div className="lv-sectionhead"><span className="vuelta-kicker">EL VIAJE EN NÚMEROS</span><h2>¿Sabías que…?</h2><p>Los mismos kilómetros. Tres formas rarísimas de mirarlos.</p></div>
    <div className="vuelta-facts" aria-live="polite">
      {facts.map(({id,tone,label,title,detail,source})=>{
        const icon=icons[tone]
        return <article key={id} className="vuelta-fact lv-fact" data-tone={tone}>
          <span><VueltaIcon name={icon} size={15}/>{label}</span><h3>{title}</h3><p>{detail}</p>
          {source&&<a href={source.url} target="_blank" rel="noreferrer">Fuente: {source.name} ↗</a>}
        </article>
      })}
      {!facts.length&&<p>Cuando sumemos kilómetros, acá aparecen las primeras curiosidades.</p>}
    </div>
    {facts.length>0&&<button className="lv-secondary" type="button" onClick={()=>setEdition(v=>(v+1)%FACT_EDITIONS)}><VueltaIcon name="shuffle" size={15}/> Otras curiosidades</button>}
  </section>
}
