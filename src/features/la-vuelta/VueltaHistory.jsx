import { useEffect, useId, useState } from 'react'
import { supabase } from '../../lib/supabase'
import './VueltaHistory.css'

const monthly = new Intl.DateTimeFormat('es-UY', { month:'long', year:'numeric', timeZone:'UTC' })
const compact = new Intl.DateTimeFormat('es-UY', { month:'short', timeZone:'UTC' })
const dateFmt = new Intl.DateTimeFormat('es-UY', { day:'numeric', month:'long', year:'numeric', timeZone:'UTC' })
const n = new Intl.NumberFormat('es-UY', {maximumFractionDigits:1})
const date = month=>new Date(month+'-01T12:00:00Z')
const monthName = month=>monthly.format(date(month))
const colours = ['#758aff','#6fcfff','#7ee8c0','#c9fb60','#ffcb6c','#ff9c81','#ff80ba','#c895fa']

function HistoryRibbon({ rows, active }) {
  const id=useId()
  const max=Math.max(1,...rows.map(row=>row.metres))
  const points=rows.map((row,i)=>({
    ...row, x:32 + i*656/Math.max(1,rows.length-1),
    y:144 - row.metres/max*109,
  }))
  const curve=points.length ? points.slice(1).reduce((path,p,i)=>{
    const prev=points[i], mid=(prev.x+p.x)/2
    return path+' C'+mid+' '+prev.y+' '+mid+' '+p.y+' '+p.x+' '+p.y
  },'M'+points[0].x+' '+points[0].y) : ''
  const selected=points.find(p=>p.month===active.month)
  const ticks=[max,max/2,0]
  return <svg className="lv-history-ribbon" viewBox="0 0 720 166" aria-hidden="true">
    <defs>
      <linearGradient id={id+'-line'} x1="0%" x2="100%" y1="0%" y2="0%">
        <stop offset="0%" stopColor="#788aff"/><stop offset="41%" stopColor="#66e6cd"/><stop offset="71%" stopColor="#c9fb60"/><stop offset="100%" stopColor="#fa89c3"/>
      </linearGradient>
      <linearGradient id={id+'-area'} x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox">
        <stop stopColor="#b3f774" stopOpacity=".18"/><stop offset="100%" stopColor="#67c6e5" stopOpacity="0"/>
      </linearGradient>
    </defs>
    {ticks.map((value,i)=><line key={i} x1="10" x2="710" y1={144-value/max*109} y2={144-value/max*109} stroke="#c2d4db" strokeOpacity=".2" strokeDasharray="2 8"/>)}
    {curve && <>
      <path d={curve+` L${points.at(-1).x} 144 L${points[0].x} 144 Z`} fill={`url(#${id}-area)`}/>
      <path d={curve} fill="none" className="lv-history-glow" stroke={`url(#${id}-line)`} strokeWidth="15" opacity=".28"/>
      <path d={curve} fill="none" stroke={`url(#${id}-line)`} strokeWidth="5.5"/>
      <path d={curve} fill="none" className="lv-history-dash" stroke="#fff" strokeWidth="1.4" strokeDasharray="2 15" opacity=".8"/>
    </>}
    {selected&&<line x1={selected.x} x2={selected.x} y1={selected.y} y2="148" stroke="#eeffbc" opacity=".55" strokeDasharray="2 5"/>}
    {points.map(p=><circle key={p.month} cx={p.x} cy={p.y} r={selected?.month===p.month?8:4} fill={selected?.month===p.month?'#ecffb1':'#cad9dd'} stroke="#152129" strokeWidth="2"/>)}
  </svg>
}

export default function VueltaHistory() {
  const [state,setState]=useState({ status:'loading' })
  const [selected,setSelected]=useState(null)
  const [retry,setRetry]=useState(0)
  useEffect(()=>{
    const ctrl=new AbortController()
    async function read(){
      try {
        const {data}=await supabase.auth.getSession()
        if(ctrl.signal.aborted) return
        const token=data?.session?.access_token
        if(!token) throw new Error('Acceso requerido')
        const response=await fetch('/api/la-vuelta-history',{
          headers:{Authorization:`Bearer ${token}`}, cache:'no-store', signal:ctrl.signal,
        })
        if(!response.ok) throw new Error('Historia no disponible.')
        const payload=await response.json()
        const months=Array.isArray(payload?.months)?payload.months.filter(row=>/^\d{4}-(?:0[1-9]|1[0-2])$/.test(row.month)&&Number.isFinite(row.metres)&&row.metres>=0):[]
        if(!ctrl.signal.aborted) setState({status:'ready', months, asOf:payload.asOf, from:payload.from})
      } catch {
        if(!ctrl.signal.aborted) setState({status:'error'})
      }
    }
    read()
    return ()=>ctrl.abort()
  },[retry])
  const rows=state.months||[]
  const active=rows.find(row=>row.month===selected)||rows.at(-1)
  return <section className="lv-history" aria-label="Historia mensual de kilómetros" aria-busy={state.status==='loading'}>
    <div className="lv-sectionhead"><span className="vuelta-kicker">KILÓMETROS CON HISTORIA</span><h2>La huella del grupo</h2><p>Lo que rodamos mes a mes desde que empezó el registro en la plataforma.</p></div>
    {state.status==='loading'&&<p className="lv-history-note" role="status">Cargando el historial…</p>}
    {state.status==='error'&&<p className="lv-history-note" role="status">No pudimos cargar los datos verificados. <button type="button" onClick={()=>{setState({status:'loading'});setRetry(v=>v+1)}}>Reintentar</button></p>}
    {state.status==='ready'&&!active&&<p className="lv-history-note">Todavía no hay meses con registros verificados.</p>}
    {active&&<>
      <div className="lv-history-stat" aria-live="polite">
        <span>{monthName(active.month)}{active.partial?' · Parcial':''}</span><strong>{n.format(active.metres/1000)} <small>km</small></strong>
      </div>
      <HistoryRibbon rows={rows} active={active}/>
      <ol className="lv-history-months" aria-label="Elegí un mes">
        {rows.map((row,i)=><li key={row.month}>
          <button type="button" style={{'--history-accent':colours[i%colours.length]}} onClick={()=>setSelected(row.month)} aria-pressed={active.month===row.month} aria-label={`${monthName(row.month)}, ${n.format(row.metres/1000)} kilómetros${row.partial?', parcial':''}`}>
            <span>{compact.format(date(row.month))} {row.month.slice(2,4)}</span><strong>{n.format(row.metres/1000)} <small>km</small></strong>{row.partial&&<em>Parcial</em>}
          </button>
        </li>)}
      </ol>
      <p className="lv-history-note">Incluye salidas elegibles registradas en Punta Rollers mediante Strava. No cuenta salidas anteriores que se importaron después ni el piloto PR GO. {state.from ? 'Desde '+dateFmt.format(new Date(state.from+'T12:00:00Z'))+'. ' : ''}Corte: {dateFmt.format(new Date(state.asOf+'T12:00:00Z'))}.</p>
    </>}
  </section>
}
