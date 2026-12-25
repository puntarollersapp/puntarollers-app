import { useId, useState } from 'react'

const fmt = (n,d=1)=>new Intl.NumberFormat('es-UY',{maximumFractionDigits:d}).format(n)
const PALETTE = ['#7fffd4','#a995ff','#4abcfb','#e0b4fa','#5aebbd','#8c73e9','#a9d7ff','#4ba8ca','#c2f6e4','#7b9ff7','#c3a4ff','#54dbd7']
const color = i=>PALETTE[i%PALETTE.length]
const pt = (r,t)=>[150 + r*Math.sin(t*2*Math.PI),150-r*Math.cos(t*2*Math.PI)]
function sector(r,start,end) {
  const [x,y] = pt(r,start)
  const [x2,y2] = pt(r,end)
  if(end-start>=.99999999) return 'M150 '+(150-r)+'a'+r+' '+r+' 0 1 1 0 '+(r*2)+'a'+r+' '+r+' 0 1 1 0 '+(-r*2)+'Z'
  return ['M150 150L',x,y,'A',r,r,0,end-start>.5?1:0,1,x2,y2,'Z'].join(' ')
}
function Photo({row,index}) {
  const [bad,setBad]=useState(false)
  const src=typeof row.photo==='string' && /^https:\/\//i.test(row.photo)?row.photo:''
  const initials=String(row.name||'PR').trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase()
  return <span className="lv-photo" style={{'--slice':color(index)}} aria-hidden="true">
    {src&&!bad?<img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setBad(true)}/>:initials}
  </span>
}
export function VueltaCommunity({roster,km,goal,isDemo,countGoal,children,afterEnergy}) {
  const uid=useId()
  const [selected,setSelected]=useState(null)
  const [all,setAll]=useState(false)
  const ratio=Math.max(0,Math.min(1,goal>0?km/goal:0))
  const pct=ratio===1?'100':fmt(Math.floor(ratio*1000)/10)
  let start=0
  const slices=roster.map((row,i)=>{
    const width=km>0?Number(row.km)/km:0
    const arc={row,start,end:start+width,i}
    start+=width
    return arc
  })
  const picked=slices.find(x=>String(x.row.alumnoId)===selected)
  // Spread out profile bubbles for the sectors that have physical room. Every slice stays in the chart.
  const labelled = []
  for (const slice of slices) {
    const mid=(slice.start+slice.end)/2
    const spaced = labelled.every(x=>Math.min(Math.abs(mid-x.at),1-Math.abs(mid-x.at))>=.082)
    if(labelled.length<10 && spaced && slice.end-slice.start>=.047) labelled.push({...slice,at:mid})
  }
  return <>
    <section className="vuelta-stats lv-energy" aria-label="Avance de toda la escuela">
      <div className="lv-sectionhead"><span className="vuelta-kicker">AVANCE GRUPAL</span><h2>Energía colectiva</h2><p>La rueda se enciende con cada aporte.</p></div>
      <div className="lv-energy-status"><span className="lv-energy-pulse" aria-hidden="true"/>{ratio===1?'Meta de kilómetros alcanzada':km>0?'Energía en movimiento':'Esperando los primeros aportes'}</div>
      <div className="lv-energy-grid">
        <div className="lv-wheel" role="group" aria-label={`Meta grupal: ${pct} %. Sectores interiores: proporción del aporte individual.`}>
          <svg viewBox="0 0 300 300" aria-hidden="true">
            <defs>
              <radialGradient id={uid+'shell'} cx="38%" cy="24%" r="84%"><stop stopColor="#32537b"/><stop offset=".49" stopColor="#141e40"/><stop offset=".8" stopColor="#0b1129"/><stop offset="1" stopColor="#34446b"/></radialGradient>
              <radialGradient id={uid+'core'} cx="38%" cy="25%" r="80%"><stop stopColor="#23446b"/><stop offset=".48" stopColor="#111d3e"/><stop offset="1" stopColor="#080d20"/></radialGradient>
              <linearGradient id={uid+'metal'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c0fcf0"/><stop offset=".24" stopColor="#2c5280"/><stop offset=".55" stopColor="#8d74ec"/><stop offset=".8" stopColor="#374c79"/><stop offset="1" stopColor="#e6eaff"/></linearGradient>
              <linearGradient id={uid+'charge'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c9fff0"/><stop offset=".5" stopColor="#7fffd4"/><stop offset="1" stopColor="#7ea8ff"/></linearGradient>
              <clipPath id={uid+'disc'}><circle cx="150" cy="150" r="108"/></clipPath>
              {slices.map(({i})=><radialGradient key={i} id={uid+'sector'+i} cx="50%" cy="50%" r="56%">
                <stop stopColor={color(i)} stopOpacity=".36"/><stop offset=".52" stopColor={color(i)} stopOpacity=".77"/><stop offset=".92" stopColor={color(i)} stopOpacity=".94"/><stop offset="1" stopColor={color(i)} stopOpacity=".70"/>
              </radialGradient>)}
            </defs>
            <circle cx="150" cy="150" r="147" fill="none" stroke="#82cbed" strokeOpacity=".23" strokeDasharray="1 5"/>
            <circle cx="150" cy="150" r="143" fill="none" stroke="#9aa6fc" strokeOpacity=".11" strokeWidth="2"/>
            <circle cx="150" cy="150" r="120" fill="none" stroke="#84ece1" strokeOpacity=".12" strokeWidth="2"/>
            <circle cx="150" cy="150" r="116" fill={'url(#'+uid+'shell)'} stroke={'url(#'+uid+'metal)'} strokeWidth="2.8"/>
            <circle cx="150" cy="150" r="110" fill="#101a31" stroke="#a1ccef" strokeOpacity=".27"/>
            {/* Fixed sectors faithfully represent distance; only decorative lighting moves. */}
            {slices.map(({row,start,end,i})=>{
              const active=selected===String(row.alumnoId)
              return <path key={row.alumnoId} d={sector(108,start,end)} fill={'url(#'+uid+'sector'+i+')'} fillOpacity={selected&&!active?'.58':'1'} stroke={active?'#effffb':'#0c1631'} strokeWidth={active?'1.7':'.7'} className="lv-slice" data-active={active}>
                <title>{row.name}: {fmt(row.km)} km</title>
              </path>
            })}
            <g clipPath={'url(#'+uid+'disc)'} className="lv-wheel-concentric" pointerEvents="none">
              {[72,89,101].map(r=><circle key={r} cx="150" cy="150" r={r} fill="none" stroke="#e6ffff" strokeOpacity=".16" strokeDasharray="1.5 4"/>)}
            </g>
            <circle cx="150" cy="150" r="112" fill="none" stroke={'url(#'+uid+'metal)'} strokeWidth="1.1"/>
            {Array.from({length:60},(_,i)=>{
              const ang=(i+.5)/60
              const [ax,ay]=pt(123,ang-.005),[bx,by]=pt(123,ang+.005),[cx,cy]=pt(i%5===0?141:134,ang)
              return <polygon key={i} points={`${ax},${ay} ${bx},${by} ${cx},${cy}`} className="lv-wheel-tooth" data-lit={ang<=ratio} style={{'--charge':'url(#'+uid+'charge)','--tooth-delay':`${-i*.075}s`}} />
            })}
            <circle cx="150" cy="150" r="119" pathLength="100" fill="none" stroke="#324567" strokeWidth="2.4"/>
            {ratio>0&&<circle className="lv-charge-ring" cx="150" cy="150" r="119" pathLength="100" fill="none" stroke={'url(#'+uid+'charge)'} strokeWidth="2.8" strokeDasharray={`${ratio*100} 100`} transform="rotate(-90 150 150)" strokeLinecap="round"/>}
            <g className="lv-wheel-hub">
              <circle cx="150" cy="150" r="61" fill="#090e21" stroke={'url(#'+uid+'metal)'} strokeWidth="2.3"/>
              <circle cx="150" cy="150" r="56.5" fill={'url(#'+uid+'core)'} stroke="#7af5d4" strokeOpacity=".37"/>
              <circle cx="150" cy="150" r="50.8" fill="none" stroke="#d3f8ff" strokeOpacity=".2" strokeDasharray="1 4"/>
              <path d="M134 116h32M134 184h32" stroke="#7fffd4" strokeOpacity=".45" strokeLinecap="round"/>
            </g>
          </svg>
          <div className="lv-wheel-core" aria-hidden="true"><span className="lv-core-cap">META COLECTIVA</span><strong>{pct}<small>%</small></strong><span>{ratio===1?'¡META EN KM!':'DE LA META'}</span></div>
          {labelled.map(({row,i,at})=>{
            const [x,y]=pt(84,at)
            return <button type="button" key={row.alumnoId} className="lv-wheel-avatar" aria-label={`Ver aporte de ${row.name}`} aria-pressed={selected===String(row.alumnoId)} style={{left:x/3+'%',top:y/3+'%'}} onClick={()=>setSelected(String(row.alumnoId))}><Photo row={row} index={i}/></button>
          })}
        </div>
        <div className="lv-energy-summary">
          <div><span className="vuelta-stat-label">Kilómetros entre todos</span><p className="vuelta-total" aria-live="polite"><strong>{fmt(km)}</strong> / {goal} km</p></div>
          <div className="lv-energy-participation">
            <p className="vuelta-participation"><strong>{roster.length} / {countGoal} personas</strong> para la meta de participación.</p>
            <progress aria-label="Avance de participación" max={countGoal} value={Math.min(roster.length,countGoal)}/>
          </div>
          <div className="lv-chart-key"><span><i/>Triángulos de afuera: avance a la meta</span><span><i/>Porciones de adentro: aporte de cada persona</span></div>
          {children}
        </div>
      </div>
      <p className="lv-spotlight" aria-live="polite">{picked?<><Photo row={picked.row} index={picked.i}/><strong>{picked.row.name}</strong><span>{fmt(picked.row.km)} km · {fmt(Number(picked.row.km)*100/km,2)} % del aporte grupal</span></>:roster.length?'Tocá una foto o un nombre para ver su aporte.':'Los primeros aportes van a encender la rueda.'}</p>
    </section>
    {afterEnergy}
    <section className="vuelta-people lv-roster">
      <div className="lv-sectionhead"><span className="vuelta-kicker">LA COMUNIDAD EN MOVIMIENTO</span><h2>Rodaron con nosotros</h2><p>{isDemo?'Nombres y aportes de ejemplo.':'Aportes del mes en curso.'} Orden alfabético, sin puestos.</p></div>
      {roster.length>0 ? <ul className="lv-roster-list">
        {slices.slice(0,all?undefined:12).map(({row,i})=><li key={row.alumnoId}>
          <button type="button" onClick={()=>setSelected(String(row.alumnoId))} aria-pressed={selected===String(row.alumnoId)}>
            <Photo row={row} index={i}/><span>{row.name}</span><strong>{fmt(row.km)} <small>km</small></strong>
          </button>
        </li>)}
      </ul>:<p>Todavía no hay aportes este mes.</p>}
      {roster.length>12 && <button className="lv-secondary" type="button" aria-expanded={all} onClick={()=>setAll(v=>!v)}>{all?'Ver menos':`Ver los ${roster.length} aportes`}</button>}
    </section>
  </>
}

