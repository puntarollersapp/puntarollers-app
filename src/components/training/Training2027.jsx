import React from 'react'
import './training2027.css'

function category(task) {
 const shared=task.metadata?.category
 return shared==='duo'?'Dúo':shared==='team'?'Equipo':/strava|mixed/i.test(task.evidence_type)?'Strava':'Técnica'
}
function stateLabel(task) {
 if(task.latest_status==='approved')return 'Aprobada'
 if(['submitted','under_review'].includes(task.latest_status))return 'En revisión'
 if(['returned','rejected','changes_requested'].includes(task.latest_status))return 'Para corregir'
 return 'Por hacer'
}
export function Training2027Header({month,preview,done,total,inReview,toCorrect,busy,nextPending,continueTask,tasks=[],discovered=0}) {
 const percent=total?Math.round(done/total*100):0
 const monthText=new Intl.DateTimeFormat('es-UY',{month:'long',year:'numeric'}).format(new Date(month+'T12:00:00'))
 const pending=Math.max(0,total-done-inReview-toCorrect)
 const segments=tasks.map((task,index)=>({state:preview?'Consulta':index<discovered?stateLabel(task):'Bloqueada',slot:index+1}))
 const hasPlan=!busy&&total>0
 const metrics=preview?[['Técnica',tasks.filter(t=>category(t)==='Técnica').length],['Dúo / equipo',tasks.filter(t=>['Dúo','Equipo'].includes(category(t))).length],['Strava',tasks.filter(t=>category(t)==='Strava').length]]:[['Aprobadas',done],['En revisión',inReview],['Para corregir',toCorrect],['Por hacer',pending]]
 function viewPlan(){document.getElementById('training27-plan')?.scrollIntoView({block:'start',behavior:'auto'})}
 return <header className="training27-hero">
  <div className="training27-hero-top">
   <div className="training27-eyebrow"><span>PR TRAINING <span className="training27-small-divider">/</span> 2027</span><span>{preview?'Vista docente':'Plan personal'}</span></div>
   <div className="training27-title-row">
    <div><p className="training27-date">{monthText}</p><h1>Tareas<span>.</span></h1><p>Entrená fuera de clase, a tu ritmo.</p></div>
    <div aria-hidden="true" className="training27-track-mark"><i/><i/><i/><i/><span>PR<br/>TRN</span></div>
   </div>
  </div>
  <div className="training27-workout">
   <div className="training27-workout-heading">
    <div><span className="training27-kicker">{preview?'BANCO · EJERCICIOS':'ESTADO · PLAN DEL MES'}</span><div className="training27-score"><strong>{hasPlan?(preview?String(total).padStart(2,'0'):String(done).padStart(2,'0')):'—'}</strong>{hasPlan&&!preview&&<span>/{String(total).padStart(2,'0')}</span>}</div><p>{preview?'Ejercicios visibles':hasPlan?'Tareas aprobadas':busy?'Consultando tu plan':'Sin plan asignado'}</p></div>
    {!preview&&hasPlan?<div className="training27-disc" aria-label={percent+'% completado'} style={{'--training-progress':percent+'%'}}><div><strong>{percent}%</strong><small>COMPLETADO</small></div></div>:<div aria-hidden="true" className="training27-track-icon"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="33"/><circle cx="40" cy="40" r="23"/><circle cx="40" cy="40" r="13"/><path d="M40 7v66M7 40h66"/><path d="M40 40 63 17" className="training27-track-active"/><circle cx="63" cy="17" r="4" className="training27-track-dot"/></svg></div>}
   </div>
   {!!segments.length&&<div className="training27-track" aria-label={preview?'Ejercicios de consulta':'Estado de cada tarea'}>
    {segments.map(({slot,state})=><div key={slot} className="training27-track-step" data-state={state} role="img" aria-label={'Tarea '+slot+': '+state} title={'Tarea '+slot+': '+state}><span aria-hidden="true"> {String(slot).padStart(2,'0')} </span><i aria-hidden="true"/></div>)}
   </div>}
   {hasPlan&&<div className="training27-metrics" data-preview={preview?'true':'false'}>{metrics.map(([label,value])=><div key={label}><b>{value}</b><span>{label}</span></div>)}</div>}
   {preview?<><p className="training27-preview">Consulta docente. No registra entregas ni progreso.</p><button type="button" className="training27-continue" onClick={viewPlan}><span><small>PLAN DEL MES</small><strong>Explorar ejercicios</strong></span><span aria-hidden="true">↓</span></button></>:nextPending?<button type="button" className="training27-continue" onClick={continueTask}><span><small>{stateLabel(nextPending)==='Para corregir'?'PRÓXIMA CORRECCIÓN':'CONTINUÁ TU ENTRENAMIENTO'}</small><strong>{nextPending.title}</strong></span><span aria-hidden="true">→</span></button>:<p className="training27-preview">{busy?'Actualizando tu plan…':total&&done===total?'¡Plan mensual completado!':total?'Descubrí tus ejercicios para comenzar.':'Cuando tengas tu plan, tus tareas aparecerán acá.'}</p>}
  </div>
 </header>
}
export function Training2027Reveal({tasks,discovered,openDuty,revealNext,preview}) {
 if(tasks.length!==6)return null
 return <section id="training27-plan" className="training27-reveal"><div className="training27-section-heading"><div><span>TU RUTA</span><h2>{preview?'Banco del mes':'Descubrí tus desafíos'}</h2></div><b>{discovered} / {tasks.length}</b></div>
  <div className="training27-slots">{tasks.map((task,index)=>{const visible=index<discovered;const mode=visible?category(task):null;return <button key={task.assignment_duty_id||index} disabled={!visible} onClick={()=>openDuty(task,index)} data-mode={mode} data-state={visible?(preview?'Consulta':stateLabel(task)):'Bloqueada'} title={visible?task.title:'Por descubrir'} className="training27-slot"><span className="training27-slot-top"><b>{String(index+1).padStart(2,'0')}</b><span>{visible?(task.latest_status==='approved'?'✓':'↗'):'·'}</span></span><strong>{visible?mode:'Bloqueada'}</strong><small>{visible?(preview?'Consultar':stateLabel(task)):'Por descubrir'}</small></button>})}</div>
  {discovered<tasks.length&&<button className="training27-reveal-next" onClick={revealNext}>Descubrir deber {discovered+1} <span>→</span></button>}
 </section>
}
export function Training2027Filters({filter,setFilter,preview=false}) {
 return <div className="training27-filters" role="group" aria-label="Filtrar mis tareas">{(preview?[['all','Todas'],['Técnica','Técnica'],['shared','Dúo / equipo'],['Strava','Strava']]:[['all','Todas'],['pending','Por hacer'],['review','En revisión'],['approved','Aprobadas']]).map(([key,label])=><button key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{label}</button>)}</div>
}
export function matchesTraining2027Filter(task,filter) {
 const status=task.latest_status
 if(filter==='shared')return ['Dúo','Equipo'].includes(category(task))
 if(['Técnica','Strava'].includes(filter))return category(task)===filter
 return filter==='all'||filter==='approved'&&status==='approved'||filter==='review'&&['submitted','under_review'].includes(status)||filter==='pending'&&!['approved','submitted','under_review'].includes(status)
}
