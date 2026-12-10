import {useEffect,useRef,useState} from 'react'
import VueltaIcon from './VueltaIcon'
import {FACT_EDITIONS,factPicks} from './curiosities.mjs'

const icons={map:'orbit',walk:'clock',lap:'scan'}
const reactions=[['🤯','Me voló la cabeza'],['🔥','Está buenísimo'],['💜','Me encanta']]
const key='pr-la-vuelta-preview-reactions-v1'
function stored(){
  try{
    const raw=JSON.parse(window.localStorage.getItem(key)||'{}')
    return Object.fromEntries(Object.entries(raw).filter(([f,r])=>/^[a-z]+$/.test(f)&&reactions.some(([emoji])=>emoji===r)))
  }catch{return {}}
}
function ReactionPhoto({photo,name}){
  const [bad,setBad]=useState(false)
  if(typeof photo==='string'&&/^https:\/\//i.test(photo)&&!bad)
    return <img className="lv-reaction-avatar" src={photo} alt="" referrerPolicy="no-referrer" onError={()=>setBad(true)}/>
  return <span className="lv-reaction-avatar" aria-hidden="true">{String(name||'PR').trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase()}</span>
}

export default function VueltaCuriosities({km,viewer}){
  const [edition,setEdition]=useState(0)
  const [current,setCurrent]=useState(0)
  const [picked,setPicked]=useState(stored)
  const rail=useRef(null)
  const frame=useRef(null)
  const facts=factPicks(km,edition)
  useEffect(()=>()=>cancelAnimationFrame(frame.current),[])
  function go(i,smooth=true){
    const el=rail.current
    const child=el?.children[i]
    if(!child)return
    const x=child.getBoundingClientRect().left-el.firstElementChild.getBoundingClientRect().left
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    el.scrollTo({left:x,behavior:smooth&&!reduced?'smooth':'auto'})
    setCurrent(i)
  }
  function follow(){
    cancelAnimationFrame(frame.current)
    frame.current=requestAnimationFrame(()=>{
      const el=rail.current
      if(!el?.firstElementChild)return
      const left=el.getBoundingClientRect().left
      const cards=Array.from(el.children)
      const closest=cards.reduce((best,card,i)=>Math.abs(card.getBoundingClientRect().left-left)<Math.abs(cards[best].getBoundingClientRect().left-left)?i:best,0)
      setCurrent(closest)
    })
  }
  function react(id,emoji){
    const next={...picked}
    if(next[id]===emoji) delete next[id]
    else next[id]=emoji
    setPicked(next)
    try{window.localStorage.setItem(key,JSON.stringify(next))}catch{/* keep the local preview usable without storage */}
  }
  return <section className="vuelta-curiosities lv-curiosities" aria-label="Curiosidades de La Vuelta">
    <div className="lv-sectionhead"><span className="vuelta-kicker">EL VIAJE EN NÚMEROS</span><h2>¿Sabías que…?</h2><p>Deslizá para ver tus kilómetros de otra forma.</p></div>
    {facts.length>0 ? <>
      <div ref={rail} className="lv-fact-rail" onScroll={follow} aria-label="Tarjetas de curiosidades">
        {facts.map(({id,tone,label,title,detail,source},i)=><article key={id} className="vuelta-fact lv-fact lv-fact-slide" data-tone={tone} data-current={i===current}>
          <div className="lv-fact-orbit" aria-hidden="true"><VueltaIcon name={icons[tone]} size={76} strokeWidth={.85}/></div>
          <span><VueltaIcon name={icons[tone]} size={15}/>{label} <b>0{i+1} / 03</b></span>
          <h3>{title}</h3><p>{detail}</p>
          {source&&<a href={source.url} target="_blank" rel="noreferrer">Fuente: {source.name} ↗</a>}
          <div className="lv-reaction-row" aria-label="Tu reacción de prueba">
            {reactions.map(([emoji,name])=><button key={emoji} type="button" aria-label={name} aria-pressed={picked[id]===emoji} onClick={()=>react(id,emoji)}>{picked[id]===emoji&&<ReactionPhoto key={viewer?.photo||'initials'} photo={viewer?.photo} name={viewer?.name}/>}<span aria-hidden="true">{emoji}</span></button>)}
          </div>
        </article>)}
      </div>
      <div className="lv-fact-controls">
        <button type="button" className="lv-secondary lv-arrow" aria-label="Curiosidad anterior" disabled={current===0} onClick={()=>go(current-1)}>‹</button>
        <div className="lv-fact-dots" aria-label="Elegir tarjeta">{facts.map((f,i)=><button type="button" key={f.id} aria-label={f.label} aria-current={i===current?'true':undefined} onClick={()=>go(i)}/>)}</div>
        <button type="button" className="lv-secondary lv-arrow" aria-label="Siguiente curiosidad" disabled={current===facts.length-1} onClick={()=>go(current+1)}>›</button>
      </div>
      <div className="lv-fact-bottom"><button className="lv-secondary" type="button" onClick={()=>{go(0,false);setEdition(v=>(v+1)%FACT_EDITIONS)}}><VueltaIcon name="shuffle" size={15}/> Otras curiosidades</button><small>Reacciones de prueba · Solo en este navegador</small></div>
    </>:<p>Cuando sumemos kilómetros, acá aparecen las primeras curiosidades.</p>}
  </section>
}

