import {useEffect,useMemo,useRef,useState} from 'react'
import {Link,Navigate,useLocation} from 'react-router-dom'
import AppLayout from '../layouts/AppLayout'
import RouteSkeleton from '../components/RouteSkeleton'
import {useAuth} from '../lib/auth'
import {useEdition2027} from '../lib/prGoLaunchOwner'
import {useOwnerFamily} from '../lib/useOwnerFamily'
import {useCardsAccess} from '../lib/cartas'
import {memberDirectory} from '../lib/prMascotSearch'
import {resolvePR} from '../lib/prMascotHelp'
import {PR_MASCOT,getMascotImage} from '../lib/prMascotBrand'
import {mascotPose} from '../lib/prMascotPose.js'
import './pr-mascot.css'

const suggestions=['¿Dónde está mi QR?','¿Cómo roto mis ruedas?','No me marca el Dúo','Ver mi membresía','Organizar una salida','Mis kilómetros','Conectar Strava','Beneficios PR','Ver mi semana','Mis notificaciones','Ver RClips']
const categories=['Todo','Identidad','Patinaje','Entrenamiento','Comunidad']
const marks={Identidad:'ID',Patinaje:'↗',Entrenamiento:'↟',Comunidad:'✳'}
export default function PRMascot(){
 const {status}=useEdition2027(),{search}=useLocation()
 if(status==='checking')return <RouteSkeleton/>
 if(status!=='allowed'||new URLSearchParams(search).get('vista')==='clasica')return <Navigate to="/app/mi-pr" replace/>
 return <MascotExperience/>
}
function MascotExperience(){
 const {user}=useAuth(),cards=useCardsAccess(user),family=useOwnerFamily(user)
 const [query,setQuery]=useState(''),[category,setCategory]=useState('Todo'),[wave,setWave]=useState(0),[expanded,setExpanded]=useState(false)
 const [greetTick,setGreetTick]=useState(0),[greeting,setGreeting]=useState(false),[editing,setEditing]=useState(false)
 const input=useRef(null),results=useRef(null),editTimer=useRef(null)
 useEffect(()=>()=>window.clearTimeout(editTimer.current),[])
 useEffect(()=>{if(!greetTick)return;const timer=window.setTimeout(()=>setGreeting(false),2400);return()=>window.clearTimeout(timer)},[greetTick])
 const options={cards:Boolean(cards),family:Boolean(family)}
 const directory=useMemo(()=>memberDirectory(options),[cards,family])
 const resolution=useMemo(()=>resolvePR(query,options),[query,cards,family])
 const browsing=directory.filter(e=>category==='Todo'||e.category===category)
 const shown=query.trim()?resolution.results:expanded?browsing:browsing.slice(0,8)
 const poseState={greeting,query,editing,resultCount:resolution.results.length}
 const pose=mascotPose(poseState),heroImage=getMascotImage(poseState)
 const onHello=()=>{setGreeting(true);setGreetTick(n=>n+1);setWave(n=>n+1)}
 const stopEditing=()=>{window.clearTimeout(editTimer.current);setEditing(false)}
 const typeQuery=value=>{setQuery(value);setGreeting(false);setEditing(true);window.clearTimeout(editTimer.current);editTimer.current=window.setTimeout(()=>setEditing(false),350)}
 const searchFor=value=>{stopEditing();setGreeting(false);setQuery(value);setCategory('Todo');setWave(x=>x+1)}
 const clearQuery=()=>{stopEditing();setGreeting(false);setQuery('');input.current?.focus()}

 return <AppLayout title={PR_MASCOT.name+' · Tu guía PR'}><div className="pr-page prm-page" data-pr-mascot="true">
   <section className="prm-hero">
    <div className="prm-hero-track" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
    <div className="prm-heading"><span className="prm-tag"><i/> NUEVO · PR 2027</span><div className="prm-title">¡Hola!<br/><span>SOY {PR_MASCOT.name.toUpperCase()}</span></div><p>La mascota de Punta Rollers</p></div>
    <button type="button" className="prm-character" onClick={onHello} data-pr-mascot-pose={pose} aria-label={'Saludar a '+PR_MASCOT.name}><span className="prm-character-shadow"/><img key={pose+'-'+wave} src={heroImage} alt={PR_MASCOT.alt} /></button>
    <div className="prm-note"><span>✳</span><p>Estoy acá para ayudarte a encontrar todo lo que necesitás. Menos vueltas buscando, <strong>más vueltas rodando</strong></p></div>
   </section>
   <details className="prm-story" aria-label={'Conoceme, la historia de '+PR_MASCOT.name}>
    <summary><span className="prm-story-portrait"><img src={PR_MASCOT.poses.greet} alt=""/></span><span className="prm-story-label"><small>DE LA COSTA A LAS RUEDAS</small><strong>Conoceme</strong><span>Mi historia</span></span><span className="prm-story-chevron" aria-hidden="true">⌄</span></summary>
    <div className="prm-story-body">
     <div className="prm-story-intro"><div><h2>¡Ey! Soy {PR_MASCOT.name} 🤙</h2><p>Soy un lobito marino de Punta del Este que decidió cambiar las aletas por patines y encontró su lugar en Punta Rollers</p></div><img src={PR_MASCOT.poses.greet} alt=""/></div>
     <div className="prm-story-fact"><span className="prm-story-fact-code">DATO {PR_MASCOT.name.toUpperCase()} <i/></span><p>¿Sabías que a poco más de 8 km de nuestra costa está la Isla de Lobos, hogar de dos especies de lobos marinos? ¡De familia somos un montón!</p><a href="https://www.gub.uy/ministerio-ambiente/politicas-y-gestion/isla-islote-lobos-su-entorno-sumergido" target="_blank" rel="noopener noreferrer">Conocé la Isla de Lobos ↗</a></div>
     <p>Ahora soy tu compañero dentro de PR. Si necesitás encontrar algo, preguntame</p>
     <strong className="prm-story-motto">Menos vueltas buscando, más vueltas rodando 🛼</strong>
    </div>
   </details>
   <section className="prm-find" aria-labelledby="prm-find-title">
    <div className="prm-heading-row"><span className="prm-kicker">TU GUÍA DE NAVEGACIÓN</span><span className="prm-live"><i/> LISTO PARA RODAR</span></div>
    <h1 id="prm-find-title">¿Qué buscás hoy?</h1>
    <form className="prm-search" onSubmit={e=>{e.preventDefault();stopEditing();setGreeting(false);setWave(n=>n+1);results.current?.scrollIntoView({block:'nearest',behavior:'smooth'})}}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
      <label className="prm-sr" htmlFor="prm-query">Buscar en Punta Rollers</label><input id="prm-query" ref={input} type="search" maxLength={160} placeholder="Ej. ¿Dónde está mi QR?" value={query} autoComplete="off" onFocus={()=>{setGreeting(false);setEditing(true)}} onBlur={stopEditing} onChange={e=>typeQuery(e.target.value)}/>
      {query&&<button type="button" className="prm-clear" onClick={clearQuery} aria-label="Limpiar búsqueda">×</button>}
      <button type="submit" className="prm-submit" aria-label="Buscar">↗</button>
    </form>
    <div className="prm-examples"><span>PROBÁ CON</span><div>{suggestions.map(s=><button type="button" onClick={()=>searchFor(s)} key={s}>{s}</button>)}</div></div>
   </section>
   <section ref={results} className="prm-results" aria-labelledby="prm-results-title">
    <div className="prm-heading-row"><h2 id="prm-results-title">{query.trim()?(shown.length?'Encontré para vos':'Probemos otra búsqueda'):'Explorá tu mundo PR'}</h2><small aria-live="polite">{shown.length} {shown.length===1?'acceso':'accesos'}</small></div>
    {!query.trim()&&<div className="prm-categories" aria-label="Categorías">{categories.map(c=><button key={c} type="button" aria-pressed={c===category} onClick={()=>{setCategory(c);setExpanded(false)}}>{c}</button>)}</div>}
    {query.trim()&&resolution.help&&<article className="prm-answer" aria-live="polite"><div className="prm-answer-label"><span>{PR_MASCOT.name.toUpperCase()} · TE AYUDO</span></div><div className="prm-answer-body"><div><h3>{resolution.help.title}</h3><p>{resolution.help.answer}</p></div><img src={PR_MASCOT.poses.found} alt="" className="prm-answer-character" data-pr-mascot-pose="found"/></div><Link to={resolution.help.path} className="prm-answer-action">{resolution.help.label}<b aria-hidden="true">↗</b></Link></article>}
    {shown.length===0?<div className="prm-empty"><img src={PR_MASCOT.poses.think} alt="" data-pr-mascot-pose="think"/><strong>No encontré ese acceso</strong><p>{resolution.blocked?"Solo puedo ayudarte con las funciones de alumnos. Las herramientas administrativas no forman parte de la búsqueda.":"Probá con otra palabra, como «ruedas», «QR» o «salidas». No tengo una respuesta para todo, pero puedo guiarte a las funciones de PR."}</p><button type="button" onClick={clearQuery}>Volver a explorar</button></div>:<div className="prm-grid">{shown.map(e=><Link className="prm-card" to={e.path} key={e.id}><span className="prm-mark" aria-hidden="true">{marks[e.category]}</span><span><small>{e.category}</small><strong>{e.title}</strong><p>{e.description}</p></span><b aria-hidden="true">↗</b></Link>)}</div>}
   {!query.trim()&&browsing.length>8&&<button className="prm-more" type="button" onClick={()=>setExpanded(x=>!x)}>{expanded?'Ver menos':'Ver los ' + browsing.length + ' accesos'} <span aria-hidden="true">{expanded?'↑':'↓'}</span></button>}
   </section>
   <div className="prm-foot"><img src={PR_MASCOT.image} alt=""/><span><strong>NO TE PIERDAS. RODÁ.</strong><small>Guía de accesos y respuestas frecuentes PR. No consulta datos privados ni herramientas administrativas.</small></span></div>
 </div></AppLayout>
}
