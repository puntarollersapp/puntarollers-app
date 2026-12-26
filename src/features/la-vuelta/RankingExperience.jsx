import {useEffect,useMemo,useState} from 'react'
import {supabase} from '../../lib/supabase'
import {validEcosystemActivity,uniqueEcosystemActivities,ecosystemDayKey} from '../../lib/ecosystemActivity'
import {routeScale,routeClusters,routeX,personalSummary} from './rankingMetrics'
import './rankingExperience.css'
const fmt=(v,d=1)=>new Intl.NumberFormat('es-UY',{maximumFractionDigits:d}).format(v)
const monthText=new Intl.DateTimeFormat('es-UY',{month:'long',year:'numeric',timeZone:'America/Montevideo'})
function Avatar({row,size='normal'}) {
 const [failed,setFailed]=useState(false)
 const src=typeof row?.photo==='string'&&/^https:\/\//i.test(row.photo)?row.photo:''
 const initial=String(row?.name||'PR').trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase()
 return <span className={'rk27-avatar rk27-avatar-'+size}>{src&&!failed?<img src={src} alt="" referrerPolicy="no-referrer" loading="lazy" onError={()=>setFailed(true)}/>:initial}</span>
}
function Marker({cluster,index,scale,select,selected}) {
 const row=cluster[0],pos=Number(row.km)/scale
 return <button className="rk27-marker" type="button" style={{'--p':pos,'--x':routeX(pos)+'%'}} aria-label={cluster.length>1?cluster.length+' personas con aportes próximos; ver aportes':row.name+', '+fmt(row.km)+' km'} aria-pressed={cluster.some(r=>String(r.alumnoId)===selected)} data-side={routeX(pos)>48?1:0} onClick={()=>select(cluster)}>
 <span className="rk27-marker-tail"/><Avatar row={row}/><span className="rk27-marker-label"><strong>{cluster.length>1?row.name.split(' ')[0]+' +'+(cluster.length-1):row.name}</strong>{cluster.length>1&&<span className="rk27-marker-faces">{cluster.slice(1,3).map(r=><Avatar key={r.alumnoId} row={r}/>)}</span>}<span>{cluster.length>1?fmt(Math.min(...cluster.map(r=>r.km)))+'–'+fmt(Math.max(...cluster.map(r=>r.km)))+' km':fmt(row.km)+' km'}</span></span></button>
}
export function JourneyMap({roster,km,goal,countGoal}){
 const scale=routeScale(roster)
 const clusters=useMemo(()=>routeClusters(roster,scale),[roster,scale])
 const [chosen,setChosen]=useState(null),[selected,setSelected]=useState(null),[filter,setFilter]=useState(''),[showAll,setShowAll]=useState(false)
 const picked=roster.find(r=>String(r.alumnoId)===selected)
 const chosenRows=chosen?.map(id=>roster.find(r=>String(r.alumnoId)===id)).filter(Boolean)||[]
 const filtered=roster.filter(r=>r.name.toLowerCase().includes(filter.toLowerCase()))
 const points=Array.from({length:121},(_,i)=>{const p=i/120;return [routeX(p),100-p*100]})
 const line=points.map(([x,y],i)=>(i?'L':'M')+x+','+y).join(' ')
 function select(rows){setChosen(rows.map(r=>String(r.alumnoId)));setSelected(String(rows[0].alumnoId))}
 return <section className="rk27-journey" aria-label="Recorrido individual de La Vuelta">
  <div className="rk27-overview"><div><span className="vuelta-kicker">EN CALLE / {monthText.format(new Date())}</span><strong>{fmt(km)}<small> km</small></strong><p>Acumulados entre todos · meta grupal {goal} km</p></div><div className="rk27-goal-ring" style={{'--fill':Math.min(100,km/goal*100)+'%'}} role="img" aria-label={fmt(km)+' kilómetros de '+goal+' kilómetros de meta'}><span>{fmt(Math.min(100,km/goal*100),0)}%</span></div></div>
  <div className="rk27-graph-header"><span>LA VUELTA · APORTES PERSONALES</span><b>ESCALA EN KM</b></div>
  <div className="rk27-roadmap">
   <div className="rk27-road-axis" aria-hidden="true">{Array.from({length:6},(_,i)=><span key={i} style={{bottom:i*20+'%'}}>{fmt(scale*i/5)}<i> km</i></span>)}</div>
   <div className="rk27-road-inner">
    <svg className="rk27-road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="rk27-route-grad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#657536"/><stop offset=".42" stopColor="#b8d11b"/><stop offset="1" stopColor="#dfff00"/></linearGradient><pattern id="rk27-contours" width="2" height="1.6" patternUnits="userSpaceOnUse"><path d="M0 .5H2" stroke="#dfff00" strokeWidth=".1" opacity=".32"/></pattern><linearGradient id="rk27-terrain"><stop stopColor="#657536" stopOpacity=".12"/><stop offset="1" stopColor="#dfff00" stopOpacity=".3"/></linearGradient></defs>
    {[0,20,40,60,80,100].map(t=><path key={t} d={'M0 '+t+'H100'} stroke="#dbe5d2" strokeOpacity=".12" strokeWidth=".12" strokeDasharray=".8 2"/>)}
    <path d={line+'L73,0L73,100Z'} fill="url(#rk27-terrain)"/><path d={line+'L73,0L73,100Z'} fill="url(#rk27-contours)"/>
    <path d={line} stroke="#b0cd34" strokeWidth="4" fill="none" opacity=".08" vectorEffect="non-scaling-stroke"/>
    <path d={line} stroke="url(#rk27-route-grad)" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
    <path d={line} stroke="#f5f6f3" strokeWidth="1" opacity=".55" strokeDasharray="1 7" fill="none" vectorEffect="non-scaling-stroke"/>
    </svg>
    {roster.map(r=><i className="rk27-position" key={r.alumnoId} aria-hidden="true" style={{bottom:Number(r.km)/scale*100+'%',left:routeX(Number(r.km)/scale)+'%'}}/>)}
    {clusters.map((group,index)=><Marker key={group[0].alumnoId} cluster={group} index={index} scale={scale} select={select} selected={selected}/>)}
   </div>
  </div>
  <p className="rk27-chart-note">Recorrido gráfico simbólico, no representa calles ni ubicaciones GPS. La altura indica los kilómetros individuales acumulados en el mes. Los aportes cercanos se agrupan para que no se superpongan.</p>
  {chosenRows.length>1&&<div className="rk27-cluster" aria-label="Aportes cercanos">{chosenRows.map(r=><button key={r.alumnoId} type="button" aria-pressed={String(r.alumnoId)===selected} onClick={()=>setSelected(String(r.alumnoId))}><Avatar row={r}/><span>{r.name}</span><b>{fmt(r.km)} km</b></button>)}</div>}
  <div className="rk27-spotlight" aria-live="polite">{picked?<><Avatar row={picked} size="large"/><div><span>APORTE DEL MES</span><strong>{picked.name}</strong><small>{km>0?fmt(picked.km/km*100,2):'0'}% de la distancia grupal</small></div><b>{fmt(picked.km)} <small>km</small></b></>:<><span className="rk27-locator">◎</span><div><strong>{roster.length?'Tocá una foto para ver el aporte':'Aún no hay aportes'}</strong><small>{roster.length} personas · meta de participación {countGoal}</small></div></>}</div>
  <div className="rk27-sectionhead"><div><span className="vuelta-kicker">PERSONAS EN MOVIMIENTO</span><h2>Kilómetros por persona</h2></div><small>Escala común<br/>Sin puestos</small></div>
  <label className="rk27-search"><span>Buscar aporte</span><input value={filter} onChange={e=>{setFilter(e.target.value);setShowAll(false)}} placeholder="Nombre"/></label>
  <div className="rk27-bars" aria-label="Aportes individuales, orden alfabético">{(showAll||filter?filtered:filtered.slice(0,6)).map(row=><button type="button" key={row.alumnoId} aria-pressed={String(row.alumnoId)===selected} aria-label={row.name+', '+fmt(row.km)+' km'} onClick={()=>{select([row]);document.querySelector('.rk27-spotlight')?.scrollIntoView({block:'center',behavior:'auto'})}}><Avatar row={row}/><span><strong>{row.name}</strong><i><em style={{width:Number(row.km)/scale*100+'%'}}/></i></span><b>{fmt(row.km)} <small>km</small></b></button>)}</div>
  {!filter&&filtered.length>6&&<button type="button" className="rk27-more" aria-expanded={showAll} onClick={()=>setShowAll(!showAll)}>{showAll?'Mostrar menos':'Ver los '+filtered.length+' aportes completos'} <span aria-hidden="true">{showAll?'−':'↓'}</span></button>}
  {filter&&!filtered.length&&<p className="rk27-chart-note">No encontramos aportes con ese nombre.</p>}
 </section>
}
export function PersonalDistance({viewer,profileId,periodDay}){
 const [state,setState]=useState({loading:true}),[retry,setRetry]=useState(0)
 useEffect(()=>{if(!profileId){setState({loading:false,error:true});return}let current=true
 const load=async()=>{try{const rows=[];let calorieColumn=true;const columns='id,alumno_id,fecha_inicio,distancia_metros,tiempo_movimiento_segundos,tipo,fuente,estado_validacion,eliminada,strava_activity_id';const request=(offset)=>supabase.from('pr_activities').select(columns+(calorieColumn?',calorias':'')).eq('alumno_id',profileId).order('fecha_inicio',{ascending:false}).order('id',{ascending:false}).range(offset,offset+499);for(let offset=0;offset<20000;offset+=500){let r=await request(offset)
 // A legacy schema may lack optional calories; don't discard otherwise verified distance.
 if(r.error&&calorieColumn&&['42703','PGRST204'].includes(r.error.code)&&/calorias/i.test(r.error.message||'')){calorieColumn=false;r=await request(offset)}
 if(r.error)throw r.error
 const data=r.data||[];rows.push(...data.filter(a=>String(a.alumno_id)===String(profileId)));if(data.length<500){if(current)setState({loading:false,data:personalSummary(uniqueEcosystemActivities(rows.filter(a=>validEcosystemActivity(a))),ecosystemDayKey(new Date()).slice(0,7))});return}
 }throw Error('Límite de historial')}catch{if(current)setState({loading:false,error:true})}}
 setState({loading:true});void load();return()=>{current=false}
 },[profileId,periodDay,retry])
 const d=state.data
 const ratio=d&&d.totalKm>0?d.monthKm/d.totalKm:0
 return <section className="rk27-personal"><div className="rk27-sectionhead"><div><span className="vuelta-kicker">SOLO PARA VOS</span><h2>Tu movimiento</h2></div><button type="button" className="rk27-refresh" onClick={()=>setRetry(n=>n+1)} aria-label="Actualizar tus registros" disabled={state.loading}>↻</button><Avatar row={viewer}/></div>
 {state.loading?<p className="rk27-chart-note">Consultando tus registros verificados…</p>:state.error?<p className="rk27-chart-note">No pudimos consultar todo tu historial. No mostramos cifras incompletas.</p>:<>
 <div className="rk27-person-dial" role="img" aria-label={fmt(d.monthKm)+' kilómetros este mes de '+fmt(d.totalKm)+' kilómetros históricos'} style={{'--ratio':Math.min(100,ratio*100)+'%'}}><div><span>ESTE MES</span><strong>{fmt(d.monthKm)}<small> km</small></strong><p>{fmt(ratio*100,1)}% de tu distancia histórica</p></div></div>
 <div className="rk27-person-grid"><div><span>DESDE TUS PRIMEROS REGISTROS DISPONIBLES</span><strong>{fmt(d.totalKm)} <small>km</small></strong><small>{d.totalCount} salidas válidas</small></div><div><span>CALORÍAS REGISTRADAS · ESTE MES</span><strong>{d.calorieCount?fmt(d.calories,0):'—'} <small>{d.calorieCount?'kcal':''}</small></strong><small>{d.calorieCount?'Informadas en '+d.calorieCount+' de '+d.monthCount+' salidas':'Sin datos informados'}</small></div><div><span>SALIDAS · ESTE MES</span><strong>{d.monthCount}</strong><small>Registros de patinaje verificados</small></div><div><span>TIEMPO EN MOVIMIENTO · MES</span><strong>{d.timeCount?fmt(d.minutes/60,1)+' h':'—'}</strong><small>{d.timeCount?d.timeCount+' registros con duración':'Sin duración informada'}</small></div></div>
 <p className="rk27-chart-note">Incluye solo actividades de patinaje sincronizadas o validadas de tu perfil. No estima calorías ni reconstruye rutas. Tus datos personales no se comparten en el mapa colectivo.</p></>}
 </section>
}
