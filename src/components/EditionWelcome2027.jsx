import {useEffect,useRef,useState} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import {PR_MASCOT} from '../lib/prMascotBrand'
import wheelCover from '../assets/workshop/wheel-service-cover.webp'
import './edition-welcome-2027.css'

const editionKey=id=>'pr-edition-2027-welcome-v4:'+id
const sessionSeen=new Set()
const steps=[
 {eyebrow:'01 / NUEVA TEMPORADA',title:'Nos renovamos.',accent:'Bienvenido a 2027',description:'Más que una escuela, un lugar donde rodar, conectar y crecer. Este año, todo Punta Rollers está más cerca tuyo.',visual:'seal',action:'Descubrí lo nuevo'},
 {eyebrow:'02 / TU ESPACIO PR',title:'Lo tuyo, a mano.',accent:'Mi PR · Tu Taller',description:'Tu perfil reúne tus herramientas, tu QR y tu membresía. Registrá la fecha de rotación de tus ruedas y aprendé a cuidarlas.',visual:'workshop',tags:['Tu membresía','Mantenimiento','QR de clase'],route:'/app/perfil#pr-taller',link:'Abrir Tu Taller',action:'Continuar'},
 {eyebrow:'03 / EN COMUNIDAD',title:'La pista nos conecta.',accent:'RollerFeed · RClips',description:'Descubrí clips, compartí tus momentos, organizá salidas con tus compañeros y seguí La Vuelta, nuestro desafío de kilómetros en comunidad.',visual:'social',tags:['Videos verticales','Meet Up','La Vuelta'],route:'/app/actividad?rclips=1',link:'Explorar RClips',action:'Continuar'},
 {eyebrow:'04 / TU COMPAÑERO PR',title:'¡Hola! Soy Rollie.',accent:'Menos vueltas buscando',description:'Preguntame por tus tareas, horarios, ruedas o cualquier acceso de la plataforma. PR GO y PR MOVE siguen en desarrollo: te iremos contando las novedades.',visual:'mascot',tags:['Guía rápida','Tus preguntas'],route:PR_MASCOT.path,link:'Conocer a Rollie',action:'¡Vamos a rodar!'},
]
function alreadySeen(id){try{return sessionSeen.has(id)||localStorage.getItem(editionKey(id))==='1'}catch{return sessionSeen.has(id)}}
function remember(id){sessionSeen.add(id);try{localStorage.setItem(editionKey(id),'1')}catch{}}
function WelcomeGraphic({item}){
 return <div className={'pr27-welcome-graphic pr27-welcome-graphic--'+item.visual} aria-hidden="true">
  <div className="pr27-welcome-track"><i/><i/><i/></div>
  {item.visual==='seal'?<><span className="pr27-welcome-number">2027</span><span className="pr27-welcome-edition-mark">PUNTA<br/>DEL ESTE<br/><b>UY</b></span><img className="pr27-welcome-seal" src="/pr-app-icons-2027/icon-512.png" alt="" width="512" height="512"/></>:
   item.visual==='workshop'?<><span className="pr27-welcome-chapter">TU<br/>TALLER<span>01 / 02</span></span><img className="pr27-welcome-workshop-photo" src={wheelCover} alt=""/></>:
   item.visual==='social'?<><span className="pr27-welcome-chapter">RCLIPS<span>EN MOVIMIENTO</span></span><img className="pr27-welcome-clip" src="/rclips/rclip-seal.webp" alt=""/></>:
   <><span className="pr27-welcome-chapter">HEY,<br/>ROLLIE<span>TU GUÍA PR</span></span><img className="pr27-welcome-mascot" src={PR_MASCOT.poses.greet} alt=""/></>}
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
  const previous=document.activeElement
  if(!dialog.open){dialog.showModal();dialog.focus({preventScroll:true})}
  const scrollOverflow=document.body.style.overflow
  document.body.style.overflow='hidden'
  return()=>{if(dialog.open)dialog.close();document.body.style.overflow=scrollOverflow;if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true})}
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
    <div className="pr27-welcome-top"><span className="pr27-welcome-label"><i/> TEMPORADA <b>2027</b></span><button type="button" onClick={()=>close()} aria-label="Omitir bienvenida">Omitir <span aria-hidden="true">×</span></button></div>
    <WelcomeGraphic item={item} key={item.visual}/>
    <div className="pr27-welcome-scene-foot"><span>PUNTA ROLLERS / 2027</span><span><b>{String(step+1).padStart(2,'0')}</b> / {String(steps.length).padStart(2,'0')}</span></div>
   </div>
   <div className="pr27-welcome-inner">
    <p className="pr27-welcome-eyebrow">{item.eyebrow}</p>
    <div aria-live="polite" key={step} className="pr27-welcome-copy"><h2 id="pr27-welcome-title">{item.title}<span>{item.accent}</span></h2><p className="pr27-welcome-desc">{item.description}</p></div>
    {item.tags&&<div className="pr27-welcome-tags">{item.tags.map(tag=><span key={tag}>{tag}</span>)}</div>}
    <div className="pr27-welcome-dots" aria-label={'Paso '+(step+1)+' de '+steps.length}>{steps.map((_,i)=><span key={i} className={step===i?'active':''}/>)}</div>
    {item.route&&<button className="pr27-welcome-secondary" onClick={()=>close(item.route)} type="button">{item.link} <span aria-hidden="true">↗</span></button>}
    <div className="pr27-welcome-actions">{step>0&&<button type="button" className="pr27-welcome-prev" onClick={()=>change(step-1)} aria-label="Anterior">←</button>}<button type="button" className="pr27-welcome-next" onClick={()=>step===steps.length-1?close():change(step+1)}>{item.action} <span aria-hidden="true">→</span></button></div>
    <p className="pr27-welcome-footer">TU PRÓXIMA VUELTA EMPIEZA ACÁ</p>
   </div>
  </dialog>}
 </>
}
