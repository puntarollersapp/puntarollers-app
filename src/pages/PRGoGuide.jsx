import { useState } from 'react'
import { usePRGoItemArt } from './pr-go-item-art'
import './pr-go-guide.css'

const missions = [
  { icon:'pin', name:'Elegí zona', title:'Poné una zona en la mira', description:'En el mapa de PR GO elegís una zona libre o de otro gimnasio. Podés empezar por lugares como Los Dedos o la Torre del Vigía. Las conquistas se inician desde la app, con conexión.', label:'ELEGÍ TU OBJETIVO', effect:'Zona libre o rival' },
  { icon:'xp', name:'Conquistá', title:'Rodá por tu bandera', description:'Completá el recorrido que pide la zona. Si el juego lo valida, el territorio toma el color de tu gimnasio y la conquista te da XP. El equipo rival puede volver a disputarlo.', label:'EL CORAZÓN DEL JUEGO', effect:'Recorrido válido → bandera + XP' },
  { icon:'deck', name:'Coleccioná', title:'Llená tu RollerDex', description:'El RollerDex es tu álbum de cromos. Descubrí los PR Items, sus rarezas y tu colección. La búsqueda de hologramas permanece deshabilitada durante la prueba. Cada Item tiene su propio arte; el visor lo muestra sin recortar.', label:'PR ITEMS', effect:'De común a mítico' },
  { icon:'coin', name:'Canjeá', title:'Tus PR Coins valen premios', description:'Sumá PR Coins en salidas y actividades que cumplan las reglas. Guardalas para futuros premios de PR Store. El canje permanece deshabilitado durante la prueba. Una bandera no genera monedas por sí sola.', label:'PR STORE', effect:'PR Coins → premios' },
]
const tiers = [['Común','#c2d2e6'],['Raro','#71baff'],['Épico','#bc9aff'],['Legendario','#ffcb65'],['Mítico','#ff82d4']]

function MissionIcon({ icon }) {
  const shapes = {
    pin: <><path d="M12 22S4 16.5 4 10a8 8 0 1 1 16 0c0 6.5-8 12-8 12Z"/><circle cx="12" cy="10" r="2.6"/></>,
    xp: <path d="m13 2-8 12h6l-1 8 9-12h-6z"/>,
    deck: <><rect x="5" y="3" width="14" height="18" rx="3"/><path d="m12 7 1.4 3.6 3.6 1.4-3.6 1.4L12 17l-1.4-3.6L7 12l3.6-1.4Z"/></>,
    coin: <><circle cx="12" cy="12" r="9"/><path d="M10 16V8h3a2 2 0 0 1 0 4h-3m0 2h4"/></>,
  }
  return <svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true"
    fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{shapes[icon]}</svg>
}

function ItemDemo({ ownerAuthId }) {
  const {art,loading,reload}=usePRGoItemArt(ownerAuthId)
  const [failure,setFailure]=useState(null)
  const [turn,setTurn]=useState(0)
  const [flipped,setFlipped]=useState(false)
  const front = art?.front && failure?.front !== art.front ? art.front : null
  const back = art?.back && failure?.back !== art.back ? art.back : null
  function refresh(){setTurn(0);setFlipped(false);setFailure(null);reload()}
  return <div className="prgg-relic">
    <header className="prgg-dex-intro">
      <div className="prgg-relic-caption"><span>ROLLERDEX / COLECCIÓN 001</span><span>PR ITEMS</span></div>
      <h3>Tu álbum de descubrimientos</h3>
      <p>En el RollerDex ves qué cromos encontraste y cuáles te faltan. Cuando desbloqueás uno, queda guardado en tu colección.</p><p className="prgg-pilot-note">Búsqueda de cromos en pausa durante la prueba</p>
    </header>
    <ol className="prgg-dex-flow" aria-label="Cómo sumar un cromo al RollerDex">
      <li><b>01</b><span><strong>Buscá</strong>Seguí la pista y encontrá el sticker en la ciudad.</span></li>
      <li><b>02</b><span><strong>Sacá una foto</strong>Usá la cámara de PR GO en el lugar. La app comprueba la foto y la ubicación.</span></li>
      <li><b>03</b><span><strong>Guardalo</strong>Si se valida, sumás el cromo y XP para subir de nivel. Algunos cromos también dan una bonificación temporal.</span></li>
    </ol>
    <div className="prgg-stage">
      <div className={'prgg-card'+(front?' prgg-original':'')} style={{'--prgg-turn': (turn+(flipped?180:0))+'deg'}}>
        <div className="prgg-face prgg-front" aria-hidden={flipped}>
          {front ? <img src={front} referrerPolicy="no-referrer" onError={()=>setFailure(v=>({...v,front}))}
            alt="Cromo original IT-001, Rueda clásica 80 mm" draggable={false}/> : <div className="prgg-missing" role="status">
            <MissionIcon icon="deck"/><strong>{loading?'Cargando el cromo…':'No se pudo abrir el arte original'}</strong>
            {!loading&&<button type="button" onClick={refresh}>Volver a cargar</button>}
          </div>}
        </div>
        <div className="prgg-face prgg-back" aria-hidden={!flipped}>
          {back ? <img src={back} referrerPolicy="no-referrer" onError={()=>setFailure(v=>({...v,back}))}
            alt="Reverso original de los PR Items" draggable={false}/> : <div className="prgg-missing"><MissionIcon icon="deck"/><strong>Reverso no disponible</strong></div>}
        </div>
      </div>
    </div>
    <div className="prgg-card-controls">
      <label>Ángulo de la carta
        <input disabled={!front||flipped&&!back} type="range" min="-42" max="42" step="3" value={turn} onChange={e=>setTurn(Number(e.target.value))} />
      </label>
      <button type="button" disabled={!back&&!flipped} onClick={()=>setFlipped(v=>!v)}>{flipped ? 'Ver frente ↻' : 'Ver reverso ↻'}</button>
    </div>
    <p className="prgg-card-meta"><strong>IT-001 · Rueda clásica 80 mm</strong><span>Cromo original · Común · 50 XP al desbloquearlo</span></p>
    <ul className="prgg-tiers" aria-label="Rarezas de los PR Items">{tiers.map(([name,color])=>
      <li key={name} style={{'--prgg-tier':color}}>{name}</li>)}</ul>
  </div>
}

export default function PRGoGuide({ ownerAuthId, spectator=false }) {
  const [active,setActive]=useState(0)
  const mission=missions[active]
  return <section id="prgl-guia" className="prgg" aria-labelledby="prgg-title">
    <header><p className="prgl-kicker">GUÍA DE CAMPO / PR GO</p><h2 id="prgg-title">Cómo se conquista</h2>
      <p>Una zona cambia de color cuando una conquista se valida en PR GO.</p></header>
    <div className="prgg-layout">
      <div className="prgg-missions">
        <div className="prgg-progress" aria-label="Pasos de la guía">{missions.map((step,i)=>
          <button key={step.label} type="button" onClick={()=>setActive(i)} aria-controls="prgg-current" aria-pressed={active===i}>
            <span><MissionIcon icon={step.icon}/></span><span>{String(i+1).padStart(2,'0')} · {step.name}</span>
          </button>)}</div>
        <div id="prgg-current" className="prgg-current" aria-live="polite" aria-atomic="true">
          <div key={active} className="prgg-story"><span className="prgg-chapter">{mission.label} / 0{active+1}</span>
            <h3>{mission.title}</h3><p>{mission.description}</p><span className="prgg-effect">{mission.effect}</span></div>
        </div>
        <div className="prgg-step-actions">
          <button type="button" disabled={active===0} onClick={()=>setActive(i=>Math.max(0,i-1))}>← Anterior</button>
          <button type="button" disabled={active===missions.length-1} onClick={()=>setActive(i=>Math.min(missions.length-1,i+1))}>Siguiente →</button>
        </div>
      </div>
      {spectator?<div className="prgg-relic"><header className="prgg-dex-intro"><div className="prgg-relic-caption"><span>ROLLERDEX / COLECCIÓN 001</span><span>PR ITEMS</span></div><h3>Tu álbum de descubrimientos</h3><p>Conocé las rarezas y completá tu colección desde PR GO. Los cromos y el juego se habilitarán con la app oficial.</p></header></div>:<ItemDemo ownerAuthId={ownerAuthId}/>}
    </div>
    <div className="prgg-app"><div><b>PR GO · Próximamente</b><p>El acceso se habilitará cuando lancemos PR GO.</p></div>
      <button type="button" disabled>Próximamente</button></div>
  </section>
}
