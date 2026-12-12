import { useState } from 'react'
import './pr-go-guide.css'

const missions = [
  { icon:'pin', name:'Descubrí', title:'La ciudad es el tablero', description:'Buscá zonas de interés cultural, como Los Dedos o la Torre del Vigía. La app te muestra dónde explorar y qué desafíos están disponibles.', label:'PR ZONES', effect:'Ubicaciones y territorio' },
  { icon:'xp', name:'Sumá XP', title:'Cada hallazgo cuenta', description:'Descubrir un Item y completar desafíos elegibles te da XP. La experiencia hace crecer tu nivel; no se gasta en la tienda.', label:'EXPERIENCIA', effect:'XP → nivel' },
  { icon:'deck', name:'Coleccioná', title:'¿Qué es el GoDex?', description:'Es tu álbum de PR GO. Ahí vas a ver qué PR Items encontraste, cuáles te faltan y la rareza de cada uno. Explorá la ficha de ejemplo y girala.', label:'GODEX', effect:'Común → Mítico' },
  { icon:'coin', name:'Canjeá', title:'De PR Coins a premios', description:'Las salidas elegibles y algunas actividades del juego pueden sumar PR Coins. Guardalas y canjealas en PR Store por los premios disponibles, según las reglas de cada canje.', label:'PR STORE', effect:'PR Coins → premios' },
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

function WheelArt() {
  return <svg className="prgg-wheel" viewBox="0 0 240 200" aria-hidden="true">
    <defs>
      <radialGradient id="prgg-rim"><stop offset=".56" stopColor="#222939"/><stop offset=".62" stopColor="#eef7ff"/><stop offset=".77" stopColor="#77eaff"/><stop offset=".89" stopColor="#34414f"/><stop offset=".95" stopColor="#99fcff"/><stop offset="1" stopColor="#1f354a"/></radialGradient>
      <linearGradient id="prgg-spoke" x2=".8" y2="1"><stop stopColor="#ebf8ff"/><stop offset="1" stopColor="#53687e"/></linearGradient>
    </defs>
    <ellipse cx="120" cy="175" rx="75" ry="10" fill="#000" opacity=".46"/>
    <g transform="rotate(-16 120 99)">
      <ellipse cx="132" cy="98" rx="70" ry="76" fill="#1a2a3c" stroke="#7fe6f5" strokeWidth="2"/>
      <ellipse cx="117" cy="98" rx="70" ry="76" fill="url(#prgg-rim)" stroke="#baf7fa" strokeWidth="1.4"/>
      <circle cx="117" cy="98" r="44" fill="#101720" stroke="#497185" strokeWidth="3"/>
      {[0,60,120,180,240,300].map(n=><path key={n} transform={'rotate('+n+' 117 98)'} d="M109 90 100 54 113 50 122 88Z" fill="url(#prgg-spoke)" stroke="#5d8194"/>)}
      <circle cx="117" cy="98" r="16" fill="#2f4353" stroke="#dffaff" strokeWidth="4"/><circle cx="117" cy="98" r="7" fill="#0a1421"/>
      <path d="M68 59q12-23 41-29" fill="none" stroke="#fff" strokeWidth="3" opacity=".8" strokeLinecap="round"/>
    </g>
    <path d="M172 43h17m-8-8v16M47 129h11m-6-6v12" stroke="#9cf7ff" strokeLinecap="round" opacity=".75"/>
  </svg>
}

function ItemDemo() {
  const [turn,setTurn]=useState(0)
  const [flipped,setFlipped]=useState(false)
  return <div className="prgg-relic">
    <div className="prgg-relic-caption"><span>GODEX / COLECCIÓN 001</span><span>VISTA ILUSTRATIVA</span></div>
    <div className="prgg-stage">
      <div className="prgg-card" style={{'--prgg-turn': (turn+(flipped?180:0))+'deg'}}>
        <div className="prgg-face prgg-front" aria-hidden={flipped}>
          <div className="prgg-card-top"><b>PR <em>GO</em></b><span>IT-001</span></div>
          <WheelArt/>
          <div className="prgg-card-bottom"><strong>Rueda clásica 80 mm</strong><span>COMÚN · 50 XP</span></div>
        </div>
        <div className="prgg-face prgg-back" aria-hidden={!flipped}>
          <span>GODEX / 001</span><strong>PR <em>GO</em></strong><MissionIcon icon="deck"/><span>COLECCIÓN 001</span>
        </div>
      </div>
    </div>
    <div className="prgg-card-controls">
      <label>Ángulo de la carta
        <input type="range" min="-42" max="42" step="3" value={turn} onChange={e=>setTurn(Number(e.target.value))} />
      </label>
      <button type="button" onClick={()=>setFlipped(v=>!v)}>{flipped ? 'Ver frente ↻' : 'Ver reverso ↻'}</button>
    </div>
    <ul className="prgg-tiers" aria-label="Rarezas de los PR Items">{tiers.map(([name,color])=>
      <li key={name} style={{'--prgg-tier':color}}>{name}</li>)}</ul>
  </div>
}

export default function PRGoGuide() {
  const [active,setActive]=useState(0)
  const mission=missions[active]
  return <section id="prgl-guia" className="prgg" aria-labelledby="prgg-title">
    <header><p className="prgl-kicker">GUÍA DE CAMPO / PR GO</p><h2 id="prgg-title">Tu primera misión</h2>
      <p>La web te muestra cómo va tu equipo. La aventura se juega en la app.</p></header>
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
      <ItemDemo/>
    </div>
    <div className="prgg-app"><div><b>El juego está en tu celu</b><p>El acceso se habilitará cuando lancemos PR GO.</p></div>
      <button type="button" disabled>Ir a la app ↗</button></div>
  </section>
}
