import {useEffect,useRef,useState} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import {PR_MASCOT} from '../lib/prMascotBrand'
import wheelCover from '../assets/workshop/wheel-service-cover.webp'
import './edition-welcome-2027.css'

const editionKey=id=>'pr-edition-2027-welcome-v5:'+id
const sessionSeen=new Set()
const steps=[
 {eyebrow:'PUNTA ROLLERS / NUEVA TEMPORADA',title:'BIENVENIDO',accent:'2027',description:'PR se renueva. Esto es lo que tenemos para vos: más formas de entrenar, jugar y compartir sobre ruedas.',visual:'seal',action:'Descubrí las novedades'},
 {eyebrow:'01 / MÁS FORMAS DE ENTRENAR',title:'Nuevos horarios.',accent:'Nuevas membresías.',description:'Elegí Standard, Pase Libre o Pase Libre VIP. Desde el 11 de enero, Libre y VIP suman clases los lunes. VIP también te permite cambiar de turno los sábados.',visual:'membership',action:'Siguiente'},
 {eyebrow:'02 / PRÓXIMAMENTE · PR GO',title:'La espera casi termina.',accent:'¿Ready para PR GO?',description:'Nuestro juego ya llega: elegí tu gimnasio, conquistá territorios patinando, sumá XP y desbloqueá coleccionables. Te avisaremos cuando esté listo para jugar.',visual:'game',action:'Siguiente'},
 {eyebrow:'03 / CUIDÁ TUS PATINES',title:'Tu propio taller.',accent:'Rotá tus ruedas.',description:'Aprendé paso a paso cómo rotarlas, registrá la fecha de mantenimiento y programá un aviso de revisión dentro de la plataforma.',visual:'workshop',route:'/app/perfil#pr-taller',link:'Conocer Tu Taller',action:'Siguiente'},
 {eyebrow:'04 / TU NUEVO COMPAÑERO',title:'¡Bienvenido, Rollie!',accent:'Tu guía sobre ruedas.',description:'Nuestro lobito marino de Punta del Este está listo para ayudarte. Buscá horarios, tareas, tu QR y las herramientas de PR sin dar vueltas.',visual:'mascot',route:PR_MASCOT.path,link:'Conocer a Rollie',action:'Siguiente'},
 {eyebrow:'05 / EN MOVIMIENTO',title:'Llegó PR RClips.',accent:'Tu feed de videos.',description:'Deslizá para descubrir videos de la comunidad, reaccioná, comentá y guardá tus favoritos. ¡Subí tus propios clips y compartí cómo vivís PR!',visual:'social',route:'/app/actividad?rclips=1',link:'Explorar RClips',action:'Siguiente'},
 {eyebrow:'PUNTA ROLLERS / TEMPORADA 2027',title:'Todo esto y mucho más.',accent:'¿Ready para 2027?',description:'Nuevas experiencias, más comunidad y muchas ganas de rodar juntos. Tu próxima vuelta empieza acá.',visual:'finale',action:'¡Vamos a rodar!'},
]
function alreadySeen(id){try{return sessionSeen.has(id)||localStorage.getItem(editionKey(id))==='1'}catch{return sessionSeen.has(id)}}
function remember(id){sessionSeen.add(id);try{localStorage.setItem(editionKey(id),'1')}catch{}}
function MembershipArt(){
 return <div className="pr27-welcome-passes">
   {[['01','STANDARD','MIÉ · SÁB'],['02','PASE LIBRE','LUN · MIÉ · SÁB'],['03','PASE LIBRE VIP','+ CAMBIO DE TURNO']].map(([n,name,days])=><div key={n} className={'pr27-welcome-pass pr27-welcome-pass--'+n}><div><small>PR / MEMBERSHIP</small><img src="/pr-app-icons-2027/icon-192.png" alt=""/></div><strong>{name}</strong><footer><span>{days}</span><b>{n}</b></footer></div>)}
 </div>
}
function WelcomeGraphic({item}){
 return <div className={'pr27-welcome-graphic pr27-welcome-graphic--'+item.visual} aria-hidden="true">
  <div className="pr27-welcome-track"><i/><i/><i/></div>
  {item.visual==='seal'||item.visual==='finale'?<>
    <span className="pr27-welcome-number">2027</span>
    <span className="pr27-welcome-edition-mark">PUNTA<br/>DEL ESTE<br/><b>UY</b></span>
    <img className="pr27-welcome-seal" src="/pr-app-icons-2027/icon-512.png" alt="" width="512" height="512"/>
    {item.visual==='finale'&&<span className="pr27-welcome-ready">READY.</span>}
  </>:item.visual==='membership'?<MembershipArt/>:
  item.visual==='game'?<><img className="pr27-welcome-game-photo" src="/rollerfeed-december/prgo-teaser.webp" alt=""/><div className="pr27-welcome-game-type"><span>THE GAME</span><strong>PR <em>GO</em></strong><small>PRÓXIMAMENTE</small></div></>:
  item.visual==='workshop'?<><span className="pr27-welcome-chapter">TU<br/>TALLER<span>WHEEL CARE / 2027</span></span><img className="pr27-welcome-workshop-photo" src={wheelCover} alt=""/><div className="pr27-welcome-workshop-label">↻ REVISIÓN · ROTACIÓN</div></>:
  item.visual==='social'?<><span className="pr27-welcome-chapter">RCLIPS<span>PLAY. SWIPE. REPEAT.</span></span><img className="pr27-welcome-clip" src="/rclips/rclip-seal.webp" alt=""/><span className="pr27-welcome-swipe" aria-hidden="true">↑</span></>:
  <><span className="pr27-welcome-chapter">HEY,<br/>ROLLIE<span>HECHO EN PUNTA</span></span><img className="pr27-welcome-mascot" src={PR_MASCOT.poses.greet} alt=""/></>}
 </div>
}
export default function EditionWelcome2027({profileId,authId}){
 const location=useLocation(),navigate=useNavigate()
 const ref=useRef(null),touch=useRef(null),[step,setStep]=useState(0),[open,setOpen]=useState(false),[direction,setDirection]=useState('forward')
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
 function change(value){
  if(value<0||value>=steps.length||value===step)return
  setDirection(value<step?'back':'forward')
  setStep(value)
  ref.current?.scrollTo({top:0})
 }
 function replay(){setDirection('forward');setStep(0);setOpen(true)}
 function onTouchStart(event){
  if(event.target.closest('button,a')||event.touches.length!==1){touch.current=null;return}
  touch.current={x:event.touches[0].clientX,y:event.touches[0].clientY}
 }
 function onTouchEnd(event){
  const start=touch.current;touch.current=null
  if(!start||!event.changedTouches.length)return
  const end=event.changedTouches[0],dx=end.clientX-start.x,dy=end.clientY-start.y
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4)change(step+(dx<0?1:-1))
 }
 if(!eligible)return null
 return <>
  {location.pathname==='/app/mi-pr'&&<div className="pr27-welcome-replay"><button type="button" onClick={replay}>✦ Qué hay de nuevo en 2027 <span aria-hidden="true">↗</span></button></div>}
  {open&&<dialog ref={ref} className="pr27-welcome" data-direction={direction} tabIndex={-1} aria-labelledby="pr27-welcome-title" onCancel={e=>{e.preventDefault();close()}} onKeyDown={event=>{if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();change(step+(event.key==='ArrowRight'?1:-1))}}} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onTouchCancel={()=>{touch.current=null}}>
   <div className="pr27-welcome-top"><span className="pr27-welcome-label"><i/> TEMPORADA <b>2027</b></span><button type="button" onClick={()=>close()} aria-label="Omitir bienvenida">Omitir <span aria-hidden="true">×</span></button></div>
   <div className="pr27-welcome-dots" aria-label={'Paso '+(step+1)+' de '+steps.length}>{steps.map((_,i)=><span key={i} className={step===i?'active':step>i?'seen':''}/>)}</div>
   <div className="pr27-welcome-slide" key={step}>
    <div className={'pr27-welcome-scene pr27-welcome-scene--'+item.visual}>
     <WelcomeGraphic item={item}/>
     <div className="pr27-welcome-scene-foot"><span>PUNTA ROLLERS / 2027</span><span><b>{String(step+1).padStart(2,'0')}</b> / {String(steps.length).padStart(2,'0')}</span></div>
    </div>
    <div className="pr27-welcome-inner">
     <p className="pr27-welcome-eyebrow">{item.eyebrow}</p>
     <div aria-live="polite" className="pr27-welcome-copy"><h2 id="pr27-welcome-title">{item.title}<span>{item.accent}</span></h2><p className="pr27-welcome-desc">{item.description}</p></div>
    </div>
   </div>
   <div className="pr27-welcome-controls">
    {item.route&&<button className="pr27-welcome-secondary" onClick={()=>close(item.route)} type="button">{item.link} <span aria-hidden="true">↗</span></button>}
    <div className="pr27-welcome-actions">{step>0&&<button type="button" className="pr27-welcome-prev" onClick={()=>change(step-1)} aria-label="Anterior">←</button>}<button type="button" className="pr27-welcome-next" onClick={()=>step===steps.length-1?close():change(step+1)}>{item.action} <span aria-hidden="true">→</span></button></div>
    <p className="pr27-welcome-footer">{step===steps.length-1?'TU PRÓXIMA VUELTA EMPIEZA ACÁ':'DESLIZÁ O TOCÁ PARA CONTINUAR'}</p>
   </div>
  </dialog>}
 </>
}
