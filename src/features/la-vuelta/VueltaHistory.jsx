import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import './VueltaHistory.css'

const monthly = new Intl.DateTimeFormat('es-UY', { month:'long', year:'numeric', timeZone:'UTC' })
const compact = new Intl.DateTimeFormat('es-UY', { month:'short', timeZone:'UTC' })
const dateFmt = new Intl.DateTimeFormat('es-UY', { day:'numeric', month:'long', year:'numeric', timeZone:'UTC' })
const n = new Intl.NumberFormat('es-UY', {maximumFractionDigits:1})
const date = month=>new Date(month+'-01T12:00:00Z')
const monthName = month=>monthly.format(date(month))
const axisFormat = new Intl.NumberFormat('es-UY',{maximumFractionDigits:2})

function niceCeiling(value) {
  if(!(value>0))return 1
  const magnitude=10**Math.floor(Math.log10(value))
  return ([1,2,5,10].find(step=>step*magnitude>=value)||10)*magnitude
}

function readableDate(value) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return null
  const parsed=new Date(value+'T12:00:00Z')
  return Number.isFinite(parsed.getTime())?dateFmt.format(parsed):null
}

function HistoryChart({ rows, active, onSelect }) {
  const chart=useRef(null)
  const max=niceCeiling(Math.max(0,...rows.map(row=>row.metres/1000)))
  const activeMonth=active.month
  useEffect(()=>{
    const frame=chart.current
    const button=frame?.querySelector('[aria-pressed="true"]')
    if(frame&&button&&frame.scrollWidth>frame.clientWidth){
      const parentRect=frame.getBoundingClientRect(),buttonRect=button.getBoundingClientRect()
      if(buttonRect.left<parentRect.left||buttonRect.right>parentRect.right){
        frame.scrollLeft+=buttonRect.left-parentRect.left-(frame.clientWidth-buttonRect.width)/2
      }
    }
  },[activeMonth])
  return <div className="lv-history-chart-frame">
    <div className="lv-history-chart-title"><span>EVOLUCIÓN MENSUAL</span><small>km · escala desde 0</small></div>
    <div className="lv-history-chart">
      <div className="lv-history-axis" aria-hidden="true">{[max,max/2,0].map((value,i)=><span key={i}>{axisFormat.format(value)}</span>)}</div>
      <div className="lv-history-chart-scroll" ref={chart}>
        <div className="lv-history-columns" style={{'--month-count':rows.length}} role="group" aria-label="Kilómetros de cada mes. Elegí una barra para ver el detalle.">
          {rows.map(row=>{
            const value=row.metres/1000
            const chosen=activeMonth===row.month
            return <button key={row.month} type="button" className="lv-history-column" data-partial={Boolean(row.partial)} aria-pressed={chosen} onClick={()=>onSelect(row.month)} aria-label={`${monthName(row.month)}, ${n.format(value)} kilómetros${row.partial?', período parcial':''}`}>
              <span className="lv-history-plot" aria-hidden="true">
                <span className="lv-history-column-bar" style={{height:`${value*100/max}%`}}/>
              </span>
              <span className="lv-history-column-label">{compact.format(date(row.month))} <small>{row.month.slice(2,4)}</small></span>
              <strong>{n.format(value)}</strong>
              <span className="lv-history-column-note">{row.partial?'Parcial':'Completo'}</span>
            </button>
          })}
        </div>
      </div>
    </div>
    <div className="lv-history-legend"><span><i/> Mes completo</span><span><i/> Período parcial</span></div>
  </div>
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
        const months=Array.isArray(payload?.months)?payload.months.filter(row=>/^\d{4}-(?:0[1-9]|1[0-2])$/.test(row.month)&&Number.isFinite(row.metres)&&row.metres>=0).sort((a,b)=>a.month.localeCompare(b.month)):[]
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
  const total=rows.reduce((sum,row)=>sum+row.metres,0)/1000
  const fromLabel=readableDate(state.from),cutoffLabel=readableDate(state.asOf)
  return <section className="lv-history lv-premium-history" aria-label="Historia mensual de kilómetros" aria-busy={state.status==='loading'}>
    <div className="lv-sectionhead"><span className="vuelta-kicker">KILÓMETROS CON HISTORIA</span><h2>La huella del grupo</h2><p>Lo que rodamos mes a mes desde el lanzamiento de Road to Shifter.</p></div>
    {state.status==='loading'&&<p className="lv-history-note" role="status">Cargando el historial…</p>}
    {state.status==='error'&&<p className="lv-history-note" role="status">No pudimos cargar los datos verificados. <button type="button" onClick={()=>{setState({status:'loading'});setRetry(v=>v+1)}}>Reintentar</button></p>}
    {state.status==='ready'&&!active&&<p className="lv-history-note">Todavía no hay meses con registros verificados.</p>}
    {active&&<>
      <div className="lv-history-overview">
        <div className="lv-history-distance">
          <span>ACUMULADO DEL HISTORIAL</span>
          <strong>{n.format(total)} <small>km</small></strong>
          <span>{rows.length} {rows.length===1?'mes registrado':'meses registrados'}</span>
        </div>
        <div className="lv-history-orbit-mark" aria-hidden="true">
          <svg viewBox="0 0 76 76" fill="none"><circle cx="38" cy="38" r="33" stroke="currentColor" opacity=".35" strokeDasharray="2 5"/><circle cx="38" cy="38" r="26" stroke="currentColor" opacity=".65"/><circle cx="38" cy="38" r="12" stroke="currentColor" opacity=".55"/><path d="M38 12v14m0 24v14M12 38h14m24 0h14M19.5 19.5l10 10m17 17 10 10m-37 0 10-10m17-17 10-10" stroke="currentColor" strokeLinecap="round" opacity=".7"/><circle cx="38" cy="38" r="4" fill="currentColor"/></svg>
        </div>
      </div>
      <HistoryChart rows={rows} active={active} onSelect={setSelected}/>
      <div className="lv-history-selected" aria-live="polite">
        <div><span>MES SELECCIONADO</span><h3>{monthName(active.month)}</h3><span className="lv-history-period" data-partial={Boolean(active.partial)}>{active.partial?'Período parcial':'Mes completo'}</span></div>
        <strong>{n.format(active.metres/1000)} <small>km</small></strong>
      </div>
      <div className="lv-history-source">
        <p>Incluye salidas elegibles registradas en Punta Rollers mediante Strava. No cuenta salidas anteriores al lanzamiento ni el piloto PR GO.</p>
        <dl>{fromLabel&&<div><dt>Desde</dt><dd>{fromLabel}</dd></div>}{cutoffLabel&&<div><dt>Corte</dt><dd>{cutoffLabel}</dd></div>}</dl>
      </div>
    </>}
  </section>
}
