import {useEffect,useId,useMemo,useState} from 'react'
import {supabase} from '../../lib/supabase'
import {validEcosystemActivity,uniqueEcosystemActivities,ecosystemDayKey} from '../../lib/ecosystemActivity'
import {routeScale,routeCallouts,routePalette,routeColor,routeX,personalSummary} from './rankingMetrics'
import './rankingExperience.css'
const fmt=(v,d=1)=>new Intl.NumberFormat('es-UY',{maximumFractionDigits:d}).format(v)
const monthText=new Intl.DateTimeFormat('es-UY',{month:'long',year:'numeric',timeZone:'America/Montevideo'})
function Avatar({row,size='normal'}) {
 const [failed,setFailed]=useState(false)
 const src=typeof row?.photo==='string'&&/^https:\/\//i.test(row.photo)?row.photo:''
 const initial=String(row?.name||'PR').trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase()
 return <span className={'rk27-avatar rk27-avatar-'+size}>{src&&!failed?<img src={src} alt="" referrerPolicy="no-referrer" loading="lazy" onError={()=>setFailed(true)}/>:initial}</span>
}
function Marker({marker,select,selected}) {
 const {group,actual,display,side}=marker,row=group[0],active=group.some(r=>String(r.alumnoId)===selected)
 return <button className="rk27-marker rk27-callout" type="button" style={{'--p':display,'--rail':side?'87%':'13%','--marker-color':routeColor(actual)}} aria-label={group.length>1?group.length+' personas con aportes próximos; ver aportes':row.name+', '+fmt(row.km)+' km'} aria-pressed={active} data-side={side} onClick={()=>select(group)}>
 <span className="rk27-callout-photo" data-group={group.length>1?'true':'false'}><Avatar row={row}/>{group.length>1&&<span className="rk27-callout-stack">{group.slice(1,3).map(r=><Avatar key={r.alumnoId} row={r}/>)}</span>}{group.length>1&&<b>+{group.length-1}</b>}</span><span className="rk27-callout-name"><strong>{group.length>1?row.name.split(' ')[0]+' +'+(group.length-1):row.name}</strong><span>{group.length>1?fmt(Math.min(...group.map(r=>r.km)))+'–'+fmt(Math.max(...group.map(r=>r.km)))+' km':fmt(row.km)+' km'}</span></span></button>
}
function ReliefRibbon({roster,scale,markers,selected}){
 const id=useId().replace(/:/g,'-'),points=Array.from({length:201},(_,i)=>[routeX(i/200),100-i/2])
 const line=points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+','+y.toFixed(2)).join(' ')
 const surface=line+' Q 75,-1 75,2 L 76,98 C 74,105 47,107 34,100 Z'
 return <svg className="rk27-road rk27-relief" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
  <defs>
   <linearGradient id={id+'color'} x1="0%" y1="100%" x2="0%" y2="0%">{routePalette.map(([offset,color])=><stop key={offset} offset={offset} stopColor={color}/>)}</linearGradient>
   <linearGradient id={id+'light'} x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0" stopColor="#090c08" stopOpacity=".01"/><stop offset=".38" stopColor="#fff" stopOpacity=".18"/><stop offset=".75" stopColor="#fff" stopOpacity=".025"/><stop offset="1" stopColor="#0c110e" stopOpacity=".38"/></linearGradient>
   <linearGradient id={id+'edge'} x1="0%" y1="100%" x2="0%" y2="0%"><stop offset="0" stopColor="#ff6135"/><stop offset=".25" stopColor="#ffc43a"/><stop offset=".55" stopColor="#f2ff46"/><stop offset=".78" stopColor="#92ffd3"/><stop offset="1" stopColor="#57e5ff"/></linearGradient>
   <clipPath id={id+'clip'}><path d={surface}/></clipPath>
  </defs>
  {[0,20,40,60,80,100].map(t=><path key={t} d={'M0 '+t+'H100'} stroke="#dbe5d2" strokeOpacity=".12" strokeWidth=".12" strokeDasharray=".8 2"/>)}
  {roster.length>0&&<g className="rk27-terrain-art">
   <path d={surface} fill={'url(#'+id+'color)'}/>
   <path d={surface} fill={'url(#'+id+'light)'}/>
   <g clipPath={'url(#'+id+'clip)'}>
    {Array.from({length:155},(_,i)=>{
     const p=i/154,y=100-p*100,x=routeX(p),span=Math.max(0,76-x),bow=1.6+3.4*Math.sin(p*Math.PI)**2
     return <path key={i} d={`M ${x-1},${y} C ${x+span*.22},${y+bow*.45} ${x+span*.53},${y+bow} 76,${y+bow*.72}`} fill="none" stroke="#17170c" strokeOpacity={i%5===0?.39:.23} strokeWidth={i%5===0?.42:.32} vectorEffect="non-scaling-stroke"/>
    })}
   </g>
   <path d="M75 2L76 98Q74 104 63 105" fill="none" stroke="#101811" strokeOpacity=".29" strokeWidth="1.4" vectorEffect="non-scaling-stroke"/>
   <path d={line} fill="none" stroke="#111411" strokeOpacity=".65" strokeWidth="10" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
   <path d={line} fill="none" stroke={'url(#'+id+'edge)'} strokeWidth="8" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
   <path d={line} fill="none" stroke="#ffffff" strokeOpacity=".43" strokeWidth="1" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
   <path className="rk27-ribbon-motion" d={line} fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="2" strokeDasharray="2 26" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
  </g>}
  {markers.map(({group,actual,display,side})=>{
   const x=routeX(actual),y=100-actual*100,dy=100-display*100,active=group.some(r=>String(r.alumnoId)===selected),rail=side?87:13,edge=side?78:22
   return <g key={group[0].alumnoId}><path d={`M ${x},${y} L ${edge},${y} L ${rail},${dy}`} fill="none" stroke={active?routeColor(actual):'#dce3d3'} strokeOpacity={active?1:.40} strokeWidth={active?1.8:.85} strokeLinejoin="round" vectorEffect="non-scaling-stroke"/><circle cx={rail} cy={dy} r=".7" fill={routeColor(actual)}/></g>
  })}
 </svg>
}
export function JourneyMap({roster,km,goal,countGoal}){
 const scale=routeScale(roster)
 const [expanded,setExpanded]=useState(false)
 const layout=useMemo(()=>routeCallouts(roster,scale,expanded),[roster,scale,expanded])
 const [chosen,setChosen]=useState(null),[selected,setSelected]=useState(null),[filter,setFilter]=useState(''),[showAll,setShowAll]=useState(false)
 const picked=roster.find(r=>String(r.alumnoId)===selected)
 const chosenRows=chosen?.map(id=>roster.find(r=>String(r.alumnoId)===id)).filter(Boolean)||[]
 const filtered=roster.filter(r=>r.name.toLowerCase().includes(filter.toLowerCase()))
 function select(rows){setChosen(rows.map(r=>String(r.alumnoId)));setSelected(String(rows[0].alumnoId))}
 return <section className="rk27-journey" aria-label="Recorrido individual de La Vuelta">
  <div className="rk27-overview"><div><span className="vuelta-kicker">EN CALLE / {monthText.format(new Date())}</span><strong>{fmt(km)}<small> km</small></strong><p>Acumulados entre todos · meta grupal {goal} km</p></div><div className="rk27-goal-ring" style={{'--fill':Math.min(100,km/goal*100)+'%'}} role="img" aria-label={fmt(km)+' kilómetros de '+goal+' kilómetros de meta'}><span>{fmt(Math.min(100,km/goal*100),0)}%</span></div></div>
  <div className="rk27-graph-header"><span>LA VUELTA · APORTES PERSONALES</span><b>ESCALA EN KM</b></div>
  {roster.length>0&&<div className="rk27-graph-controls"><button className="rk27-graph-toggle" type="button" aria-pressed={!expanded} onClick={()=>setExpanded(false)}>Recorrido</button><button className="rk27-graph-toggle" type="button" aria-pressed={expanded} onClick={()=>setExpanded(true)}>Todas las fotos ({roster.length})</button></div>}
  <div className="rk27-roadmap rk27-relief-map" style={{'--plot-height':layout.plotHeight+'px'}}>
   <div className="rk27-road-axis" aria-hidden="true">{Array.from({length:6},(_,i)=><span key={i} style={{bottom:i*20+'%'}}>{fmt(scale*i/5)}<i> km</i></span>)}</div>
   <div className="rk27-road-inner">
    <ReliefRibbon roster={roster} scale={scale} markers={layout.markers} selected={selected}/>
    {roster.map(r=><i className="rk27-position" key={r.alumnoId} aria-hidden="true" data-selected={String(r.alumnoId)===selected?'true':'false'} style={{bottom:Number(r.km)/scale*100+'%',left:routeX(Number(r.km)/scale)+'%','--point':routeColor(Number(r.km)/scale)}}/>)}
    {layout.markers.map(marker=><Marker key={marker.group[0].alumnoId} marker={marker} select={select} selected={selected}/>)}
    {!roster.length&&<span className="rk27-empty-route">Todavía no hay aportes registrados en el mes.</span>}
   </div>
  </div>
  <p className="rk27-chart-note">Recorrido gráfico simbólico, no representa calles ni ubicaciones GPS. Cada punto está ubicado a escala según los kilómetros individuales acumulados del mes. El color representa distancia, no elevación. Tocá las fotos para consultar aportes cercanos o elegí la vista detallada.</p>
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
