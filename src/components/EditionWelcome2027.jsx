import {useEffect,useRef,useState} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import './edition-welcome-2027.css'
import cover from '../assets/welcome/edition-2027.webp'
import workshop from '../assets/workshop/skate-axle.webp'

const editionKey=id=>'pr-edition-2027-welcome-v1:'+id
const sessionSeen=new Set()
const steps = [
 {eyebrow:'TEMPORADA 2027 · PUNTA ROLLERS',title:'Nos renovamos.',description:'Un espacio más tuyo, más fácil de explorar. Descubrí las novedades sin perder de vista lo que importa.',image:cover,action:'Descubrir las novedades'},
 {eyebrow:'01 · MI TALLER',title:'Tus ruedas, listas para rodar.',description:'Organizá las fechas de revisión y rotación, guardá tu historial y aprendé paso a paso con ejemplos visuales interactivos.',image:workshop,route:'/app/perfil#pr-taller',link:'Abrir mi Taller',action:'Siguiente'},
 {eyebrow:'02 · LA VUELTA',title:'Cada kilómetro suma.',description:'Seguí la energía colectiva, los objetivos y recompensas del grupo. Lo importante es avanzar juntos, no competir por un puesto.',route:'/ranking-semanal',link:'Ver La Vuelta',action:'Siguiente'},
 {eyebrow:'03 · PR GO',title:'Tres gimnasios. Una ciudad.',description:'Conocé los gimnasios y seguí los datos disponibles del piloto PR GO. La aplicación todavía está en etapa de pruebas.',route:'/app/pr-go?vista=lanzamiento',link:'Explorar PR GO',action:'Siguiente'},
 {eyebrow:'04 · TODO A MANO',title:'Tu día, en pocos toques.',description:'Abrí tu perfil rápido, consultá tu QR de clase y encontrá las herramientas de Mi PR. Las novedades quedan disponibles para volver a verlas.',route:'/app/mi-pr',link:'Abrir Mi PR',action:'Empezar a explorar'},
]
function alreadySeen(id){try{return sessionSeen.has(id)||localStorage.getItem(editionKey(id))==='1'}catch{return sessionSeen.has(id)}}
function remember(id){sessionSeen.add(id);try{localStorage.setItem(editionKey(id),'1')}catch{}}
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
  timer=window.setTimeout(attempt,700)
  return()=>window.clearTimeout(timer)
 },[id,eligible])
 useEffect(()=>{
  const dialog=ref.current
  if(!open||!eligible||!dialog)return
  if(!dialog.open)dialog.showModal()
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
  {open&&<dialog ref={ref} className="pr27-welcome" aria-labelledby="pr27-welcome-title" onCancel={e=>{e.preventDefault();close()}}>
   <div className={'pr27-welcome-scene '+(item.image?'':'pr27-welcome-scene--gradient')}>
    <img src={item.image||cover} alt="" aria-hidden="true"/>
    <div className="pr27-welcome-shade"/>
    <div className="pr27-welcome-top"><span>PR / 2027</span><button type="button" onClick={()=>close()} aria-label="Omitir bienvenida" autoFocus>Omitir <span aria-hidden="true">×</span></button></div>
    <div className="pr27-welcome-count"><b>{String(step+1).padStart(2,'0')}</b> / {String(steps.length).padStart(2,'0')}</div>
   </div>
   <div className="pr27-welcome-inner">
    <p className="pr27-welcome-eyebrow">{item.eyebrow}</p>
    <div aria-live="polite"><h2 id="pr27-welcome-title">{item.title}</h2><p className="pr27-welcome-desc">{item.description}</p></div>
    <div className="pr27-welcome-dots" aria-label={'Paso '+(step+1)+' de '+steps.length}>{steps.map((_,i)=><span key={i} className={step===i?'active':''}/>)}</div>
    {item.route&&<button className="pr27-welcome-secondary" onClick={()=>close(item.route)} type="button">{item.link} <span aria-hidden="true">↗</span></button>}
    <div className="pr27-welcome-actions">{step>0&&<button type="button" className="pr27-welcome-prev" onClick={()=>change(step-1)} aria-label="Anterior">←</button>}<button type="button" className="pr27-welcome-next" onClick={()=>step===steps.length-1?close():change(step+1)}>{item.action} <span aria-hidden="true">→</span></button></div>
    <p className="pr27-welcome-footer">VISTA PREVIA DE LA NUEVA TEMPORADA</p>
   </div>
  </dialog>}
 </>
}
