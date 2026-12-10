import { useState } from 'react'
import VueltaIcon from './VueltaIcon'

const fmt = (n,d=1)=>new Intl.NumberFormat('es-UY',{maximumFractionDigits:d}).format(n)
const PALETTE = ['#cbfb69','#f78fc4','#74ddf8','#b6a1fa','#ffba7c','#86efbf','#ff86a4','#e1e990','#92b8ff']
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
export function VueltaCommunity({roster,km,goal,isDemo,countGoal,children}) {
  const [selected,setSelected]=useState(null)
  const [all,setAll]=useState(false)
  const ratio=Math.min(1,km/goal)
  const pct=ratio===1?'100':fmt(Math.floor(ratio*1000)/10)
  let start=0
  const slices=roster.map((row,i)=>{
    const width=Number(row.km)/km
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
      <div className="lv-energy-grid">
        <div className="lv-wheel" role="group" aria-label={`Meta grupal: ${pct} %. Sectores interiores: proporción del aporte individual.`}>
          <svg viewBox="0 0 300 300" aria-hidden="true">
            <circle cx="150" cy="150" r="143" fill="none" stroke="#a1d06e" strokeOpacity=".16" strokeDasharray="1 5"/>
            <circle cx="150" cy="150" r="111" fill="#151d1b" stroke="#455641"/>
            {Array.from({length:60},(_,i)=>{
              const ang=(i+.5)/60
              const [ax,ay]=pt(123,ang-.005),[bx,by]=pt(123,ang+.005),[cx,cy]=pt(i%5===0?141:134,ang)
              return <polygon key={i} points={`${ax},${ay} ${bx},${by} ${cx},${cy}`} className="lv-wheel-tooth" data-lit={ang<=ratio} />
            })}
            {slices.map(({row,start,end,i})=>{
              const active=selected===String(row.alumnoId)
              return <path key={row.alumnoId} d={sector(active?118:107,start,end)} fill={color(i)} fillOpacity={active?'.94':'.65'} stroke="#101714" strokeWidth="1.1" className="lv-slice">
                <title>{row.name}: {fmt(row.km)} km</title>
              </path>
            })}
            <circle cx="150" cy="150" r="58" fill="#0c1412" stroke="#556947" strokeWidth="2"/>
            <circle cx="150" cy="150" r="51" fill="none" stroke="#a2c678" strokeOpacity=".22" strokeDasharray="2 4"/>
          </svg>
          <div className="lv-wheel-core" aria-hidden="true"><strong>{pct}<small>%</small></strong><span>DE LA META</span></div>
          {labelled.map(({row,i,at})=>{
            const [x,y]=pt(84,at)
            return <button type="button" key={row.alumnoId} className="lv-wheel-avatar" aria-label={`Ver aporte de ${row.name}`} aria-pressed={selected===String(row.alumnoId)} style={{left:x/3+'%',top:y/3+'%'}} onClick={()=>setSelected(String(row.alumnoId))}><Photo row={row} index={i}/></button>
          })}
        </div>
        <div className="lv-energy-summary">
          <div><span className="vuelta-stat-label">Kilómetros entre todos</span><p className="vuelta-total" aria-live="polite"><strong>{fmt(km)}</strong> / {goal} km</p></div>
          <p className="vuelta-participation"><strong>{roster.length} / {countGoal} personas</strong> para la meta de participación.</p>
          <div className="lv-chart-key"><span><i/>Triángulos de afuera: avance a la meta</span><span><i/>Porciones de adentro: aporte de cada persona</span></div>
          {children}
        </div>
      </div>
      <p className="lv-spotlight" aria-live="polite">{picked?<><Photo row={picked.row} index={picked.i}/><strong>{picked.row.name}</strong><span>{fmt(picked.row.km)} km · {fmt(Number(picked.row.km)*100/km,2)} % del aporte grupal</span></>:roster.length?'Tocá una foto o un nombre para ver su aporte.':'Los primeros aportes van a encender la rueda.'}</p>
    </section>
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

const levels=[{title:'Primer impulso',icon:'bolt'},{title:'Modo equipo',icon:'sparkle'},{title:'La Vuelta completa',icon:'flag'}]
export function VueltaUnlocks({km,milestones,people,countGoal}) {
  const [reveals,setReveals]=useState({})
  const next=milestones.find((m,i)=>km<m || (i===milestones.length-1 && people<countGoal))
  return <section className="vuelta-milestones lv-unlocks">
    <div className="lv-sectionhead"><span className="vuelta-kicker">RECOMPENSAS DE LA COMUNIDAD</span><h2>Desbloqueos</h2><p>{next ? km<next ? `Faltan ${fmt(next-km)} km para el próximo desbloqueo.` : `La distancia está cumplida. Faltan ${countGoal-people} personas.` : 'La comunidad completó todos los hitos.'}</p></div>
    <div className="lv-unlock-grid">
      {milestones.map((target,i)=>{
        const last=i===milestones.length-1
        const open=km>=target && (!last || people>=countGoal)
        const revealed=open && !!reveals[target]
        const icon=levels[i].icon
        return <article className="lv-unlock" data-open={open} data-revealed={revealed} key={target}>
          <div className="lv-unlock-top"><span>NIVEL 0{i+1}</span><span>{open?'Desbloqueado':'Bloqueado'}</span></div>
          <div className="lv-vault" aria-hidden="true">{open?<VueltaIcon name={icon} size={38} strokeWidth={1.5}/>:<VueltaIcon name="lock" size={31} strokeWidth={1.5}/>}</div>
          <h3>{levels[i].title}</h3>
          <p>{target} km{last?` + ${countGoal} personas`:''}</p>
          <progress aria-label={`Distancia para el nivel ${i+1}`} max={target} value={Math.min(km,target)}/>
          {open && <button type="button" className="lv-secondary" onClick={()=>setReveals(v=>({...v,[target]:true}))} disabled={revealed}>{revealed ? <><VueltaIcon name="unlock" size={14}/> Hito revelado</> : 'Revelar hito'}</button>}
          {revealed && <p className="lv-reveal-note" role="status">¡Lo lograron juntos! Este desbloqueo es de prueba.</p>}
        </article>
      })}
    </div>
    <small>Vista de prueba: no cambia las reglas actuales ni entrega premios o insignias.</small>
  </section>
}
