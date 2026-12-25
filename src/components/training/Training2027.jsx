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
export function Training2027Header({month,preview,done,total,inReview,toCorrect,busy,nextPending,continueTask}) {
 const percent=total?Math.round(done/total*100):0
 const monthText=new Intl.DateTimeFormat('es-UY',{month:'long',year:'numeric'}).format(new Date(month+'T12:00:00'))
 return <header className="training27-hero">
  <div className="training27-eyebrow"><span>PR TRAINING</span><span>{preview?'Vista docente':'Mi plan personal'}</span></div>
  <div className="training27-title-row"><div><p className="training27-date">{monthText}</p><h1>Tareas<span>.</span></h1><p>Tu próxima meta empieza sobre ruedas</p></div><div className="training27-disc" aria-label={preview?'Plan de muestra, sin progreso registrado':total?percent+'% completado':'Sin plan asignado'} style={{'--training-progress':percent+'%'}}><div><strong>{preview?'PR':total?percent+'%':'—'}</strong><small>{preview?'DOCENTE':'PROGRESO'}</small></div></div></div>
  <div className="training27-metrics">{[[preview||busy?'—':done,'Aprobadas'],[preview||busy?'—':inReview,'En revisión'],[preview||busy?'—':toCorrect,'Para corregir']].map(([value,label])=><div key={label}><b>{value}</b><span>{label}</span></div>)}</div>
  {preview?<p className="training27-preview">Consultá el banco de ejercicios y las instrucciones. Esta vista no registra entregas ni progreso.</p>:nextPending?<button className="training27-continue" onClick={continueTask}><span><small>CONTINUÁ TU ENTRENAMIENTO</small><strong>{nextPending.title}</strong></span><span aria-hidden="true">→</span></button>:<p className="training27-preview">{busy?'Actualizando tu plan…':total&&done===total?'¡Plan mensual completado!':'Descubrí tus ejercicios para comenzar.'}</p>}
 </header>
}
export function Training2027Reveal({tasks,discovered,openDuty,revealNext,preview}) {
 if(tasks.length!==6)return null
 return <section className="training27-reveal"><div className="training27-section-heading"><div><span>TU RUTA</span><h2>{preview?'Banco del mes':'Descubrí tus desafíos'}</h2></div><b>{discovered} / {tasks.length}</b></div>
  <div className="training27-slots">{tasks.map((task,index)=>{const visible=index<discovered;const mode=visible?category(task):null;return <button key={task.assignment_duty_id||index} disabled={!visible} onClick={()=>openDuty(task,index)} data-mode={mode} data-state={visible?stateLabel(task):'Bloqueada'} title={visible?task.title:'Por descubrir'} className="training27-slot"><span className="training27-slot-top"><b>{String(index+1).padStart(2,'0')}</b><span>{visible?(task.latest_status==='approved'?'✓':'↗'):'·'}</span></span><strong>{visible?mode:'Bloqueada'}</strong><small>{visible?stateLabel(task):'Descubrí la siguiente'}</small></button>})}</div>
  {discovered<tasks.length&&<button className="training27-reveal-next" onClick={revealNext}>Descubrir deber {discovered+1} <span>→</span></button>}
 </section>
}
export function Training2027Filters({filter,setFilter}) {
 return <div className="training27-filters" role="group" aria-label="Filtrar mis tareas">{[['all','Todas'],['pending','Por hacer'],['review','En revisión'],['approved','Aprobadas']].map(([key,label])=><button key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{label}</button>)}</div>
}
export function matchesTraining2027Filter(task,filter) {
 const status=task.latest_status
 return filter==='all'||filter==='approved'&&status==='approved'||filter==='review'&&['submitted','under_review'].includes(status)||filter==='pending'&&!['approved','submitted','under_review'].includes(status)
}
