import {useEffect,useRef,useState} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import './edition-welcome-2027.css'
import wheelCover from '../assets/workshop/wheel-service-cover.webp'

const editionKey=id=>'pr-edition-2027-welcome-v3:'+id
const sessionSeen=new Set()
const steps = [
 {eyebrow:'NUEVA TEMPORADA / 2027',title:'Nos renovamos',accent:'Bienvenido a 2027',description:'Una nueva forma de vivir Punta Rollers, dentro y fuera de la pista',chapter:'2027',visual:'seal',tags:['Tu progreso','Tu comunidad','Tus ruedas'],action:'Descubrir las novedades'},
 {eyebrow:'01 / MI PR',title:'Todo a mano',accent:'Tu espacio personal',description:'Tu QR, tu perfil rápido, tus cartas y tus herramientas en un solo lugar. En Mi Taller registrá cuándo rotaste tus ruedas y aprendé cómo hacerlo',chapter:'MI PR',visual:'workshop',tags:['QR ID','Mi Taller','Coleccionables'],route:'/app/mi-pr',link:'Explorar Mi PR',action:'Siguiente'},
 {eyebrow:'02 / EN MOVIMIENTO',title:'Cada kilómetro suma',accent:'La Vuelta',description:'Avanzamos juntos. Mirá los kilómetros de la comunidad en una nueva gráfica, tus estadísticas y las metas de Punta Rollers en calle',chapter:'LA VUELTA',visual:'route',tags:['Recorrido colectivo','Estadísticas','Metas'],route:'/ranking-semanal',link:'Ver La Vuelta',action:'Siguiente'},
 {eyebrow:'03 / TU PROGRESO',title:'Entrená a tu ritmo',accent:'Ecosistema + Tareas',description:'Consultá tu actividad, asistencias y evolución. Organizá tus deberes y encontrá lo importante más rápido',chapter:'ACTIVE',visual:'stats',tags:['ACTIVE','ORBIT','PATCH'],route:'/app/ecosistema',link:'Ver Ecosistema',action:'Siguiente'},
 {eyebrow:'04 / COMUNIDAD',title:'Nos vemos en la pista',accent:'Tu red privada',description:'Conectá con tus compañeros, compartí fotos y organizá salidas por nivel o con amigos. Las invitaciones aparecen en RollerFeed y en tus avisos',chapter:'MEET UP',visual:'social',tags:['RollerFeed','Amigos','Meet Up'],route:'/app/comunidad',link:'Explorar Comunidad',action:'Siguiente'},
 {eyebrow:'05 / LO QUE VIENE',title:'La ciudad es tu pista',accent:'PR GO + PR MOVE',description:'Conocé los tres gimnasios y el pulso de los equipos en PR GO. PR GO y PR MOVE siguen en desarrollo, con más experiencias en camino',chapter:'PR GO',visual:'go',tags:['BLUE','GREEN','PINK'],route:'/app/pr-go?vista=lanzamiento',link:'Conocer PR GO',action:'Empezar a explorar'},
]
function alreadySeen(id){try{return sessionSeen.has(id)||localStorage.getItem(editionKey(id))==='1'}catch{return sessionSeen.has(id)}}
function remember(id){sessionSeen.add(id);try{localStorage.setItem(editionKey(id),'1')}catch{}}

function WelcomeGraphic({item}){
 return <div className={'pr27-welcome-graphic pr27-welcome-graphic--'+item.visual} aria-hidden="true">
  {item.visual==='seal'?<>
    
    <img className="pr27-welcome-seal" src="/pr-app-icons-2027/icon-512.png" alt="" width="512" height="512"/>
  </>:item.visual==='workshop'?<>
    <img className="pr27-welcome-workshop-photo" src={wheelCover} alt=""/>
    <span className="pr27-welcome-chapter">{item.chapter}</span>
  </>:item.visual==='go'?<>
    <div className="pr27-welcome-go"><img src="/prgo-art/prgo-loader-logo.png" alt="" /><div className="pr27-welcome-go-teams">{['blue','green','pink'].map(g=><img alt="" key={g} src={'/prgo-art/'+g+'.webp'}/>)}</div><img className="pr27-welcome-move" src="/prgo-art/pr-move-official.webp" alt=""/></div>
  </>:<>
    <span className="pr27-welcome-chapter">{item.chapter}</span>
    <div className="pr27-welcome-diagram">
      {item.visual==='route'?<><i/><i/><i/><i/><i/><b/></>:item.visual==='stats'?<>{[44,81,61,94,72,52,87,67,95].map((h,i)=><i key={i} style={{'--h':h+'%'}}/>)}</>:item.visual==='social'?<><i/><i/><i/><i/><b>PR</b></>:<><i/><i/><i/><i/><b>PR</b></>}
    </div>
  </>}
 </div>
}
export default function EditionWelcome2027({profileId,authId}){
 const location=useLocation(),navigate=useNavigate()
 const ref=useRef(null),[step,setStep]=useState(0),[open,setOpen]=useState(false)
 const id=profileId&&authId?profileId+':'+authId:''
 const eligible=Boolean(id)&&location.pathname.startsWith('/app/')
 const item=steps[step]
 useEffect(()=>{
  if(!eligible||alreadySeen(id))return
  let timer
  const attempt=()=>{
   if(document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]:not(.pr27-welcome)')){timer=window.setTimeout(attempt,500);return}
   if(!alreadySeen(id))setOpen(true)
  }
  timer=window.setTimeout(attempt,450)
  return()=>window.clearTimeout(timer)
 },[id,eligible])
 useEffect(()=>{
  const dialog=ref.current
  if(!open||!eligible||!dialog)return
  if(!dialog.open){dialog.showModal();dialog.focus({preventScroll:true})}
  return()=>{if(dialog.open)dialog.close()}
 },[eligible,open])
 function close(route){
  if(id)remember(id)
  setOpen(false)
  if(route)navigate(route)
 }
 function change(value){setStep(value);ref.current?.scrollTo({top:0})}
 function replay(){setStep(0);setOpen(true)}
 if(!eligible)return null
 return <>
  {location.pathname==='/app/mi-pr'&&<div className="pr27-welcome-replay"><button type="button" onClick={replay}>✦ Qué hay de nuevo en 2027 <span aria-hidden="true">↗</span></button></div>}
  {open&&<dialog ref={ref} className="pr27-welcome" tabIndex={-1} aria-labelledby="pr27-welcome-title" onCancel={e=>{e.preventDefault();close()}}>
   <div className="pr27-welcome-scene">
    <div className="pr27-welcome-top"><span className="pr27-welcome-label"><i/> PUNTA ROLLERS <b>2027</b></span><button type="button" onClick={()=>close()} aria-label="Omitir bienvenida">Omitir <span aria-hidden="true">×</span></button></div>
    <WelcomeGraphic item={item} key={item.visual}/>
    <div className="pr27-welcome-scene-foot"><span>PR / LA NUEVA EXPERIENCIA</span><span><b>{String(step+1).padStart(2,'0')}</b> / {String(steps.length).padStart(2,'0')}</span></div>
   </div>
   <div className="pr27-welcome-inner">
    <p className="pr27-welcome-eyebrow">{item.eyebrow}</p>
    <div aria-live="polite" key={step} className="pr27-welcome-copy"><h2 id="pr27-welcome-title">{item.title}<span>{item.accent}</span></h2><p className="pr27-welcome-desc">{item.description}</p></div>
    {step>0&&<div className="pr27-welcome-tags">{item.tags.map(tag=><span key={tag}>{tag}</span>)}</div>}
    <div className="pr27-welcome-dots" aria-label={'Paso '+(step+1)+' de '+steps.length}>{steps.map((_,i)=><span key={i} className={step===i?'active':''}/>)}</div>
    {item.route&&<button className="pr27-welcome-secondary" onClick={()=>close(item.route)} type="button">{item.link} <span aria-hidden="true">↗</span></button>}
    <div className="pr27-welcome-actions">{step>0&&<button type="button" className="pr27-welcome-prev" onClick={()=>change(step-1)} aria-label="Anterior">←</button>}<button type="button" className="pr27-welcome-next" onClick={()=>step===steps.length-1?close():change(step+1)}>{item.action} <span aria-hidden="true">→</span></button></div>
    <p className="pr27-welcome-footer">Tu próxima vuelta empieza acá</p>
   </div>
  </dialog>}
 </>
}
