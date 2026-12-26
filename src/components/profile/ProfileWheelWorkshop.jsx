import { useEffect, useId, useState } from 'react'
import './profile-wheel-workshop.css'
import wheelNew from '../../assets/workshop/wheel-new.webp'
import wheelWorn from '../../assets/workshop/wheel-worn.webp'
import wheelDamaged from '../../assets/workshop/wheel-damaged.webp'
import skateAxle from '../../assets/workshop/skate-axle.webp'
import wheelServiceCover from '../../assets/workshop/wheel-service-cover.webp'
import skateMap from '../../assets/workshop/skate-map.webp'

const kinds={inspected:'Revisaste las ruedas',rotated:'Rotaste las ruedas'}
const modes=[['four','4 ruedas iguales'],['three','3 ruedas'],['special','Medidas mixtas o montaje especial']]
const pairs=[[1,3],[2,4],[3,1],[4,2]]
const iso=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Montevideo',year:'numeric',month:'2-digit',day:'2-digit'})
const niceDate=new Intl.DateTimeFormat('es-UY',{timeZone:'America/Montevideo',day:'numeric',month:'long',year:'numeric'})
const today=()=>iso.format(new Date())
function validDay(day){
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false
  const d=new Date(day+'T12:00:00Z')
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===day
}
function dateText(value){return validDay(value)?niceDate.format(new Date(value+'T12:00:00Z')):''}
function read(key){
  try{
    const raw=JSON.parse(localStorage.getItem(key)||'{}')
    return {records:Array.isArray(raw?.records)?raw.records.filter(x=>x&&Object.hasOwn(kinds,x.kind)&&validDay(x.day)):[],reminder:validDay(raw?.reminder)?raw.reminder:''}
  }catch{return {records:[],reminder:''}}
}

export function useWheelWorkshop(ownerId){
  const key='pr-wheel-workshop-preview-v1:'+ownerId
  const [data,setData]=useState(()=>({key,...read(key)}))
  const [current,setCurrent]=useState(today)
  useEffect(()=>{
    const update=()=>setCurrent(today())
    window.addEventListener('focus',update)
    const id=window.setInterval(update,60000)
    return()=>{window.removeEventListener('focus',update);window.clearInterval(id)}
  },[])
  useEffect(()=>{setData({key,...read(key)})},[key])
  const value=data.key===key?data:{records:[],reminder:''}
  const save=next=>{
    try{localStorage.setItem(key,JSON.stringify(next));setData({key,...next});return true}catch{return false}
  }
  function add(kind,day){
    if(!Object.hasOwn(kinds,kind)||!validDay(day)||day>today())return 'invalid'
    if(value.records.some(r=>r.kind===kind&&r.day===day))return 'duplicate'
    return save({records:[{kind,day},...value.records].sort((a,b)=>b.day.localeCompare(a.day)),reminder:value.reminder&&day>=value.reminder?'':value.reminder})?'saved':'unavailable'
  }
  function plan(day){
    if(day&&(!validDay(day)||day<today()))return 'invalid'
    return save({records:value.records,reminder:day})?'saved':'unavailable'
  }
  return {...value,current,due:Boolean(value.reminder&&value.reminder<=current),add,plan}
}

function WheelArt(){
  return <span className="pr-wheelHero-visual" aria-hidden="true"><img src={wheelServiceCover} className="pr-wheelHero-detail" alt="" width="355" height="265" decoding="async"/></span>
}

const wearStates=[
  {key:'new',photo:wheelNew,label:'Perfil centrado',tag:'LISTA PARA RODAR',tone:'#7fffd4',desc:'La superficie forma una curva simétrica y el punto más alto coincide con el centro. Seguí revisando el desgaste.',path:'M33 86V37Q33 19 48 13Q70 0 92 13Q107 19 107 37V86Z'},
  {key:'worn',photo:wheelWorn,label:'Perfil inclinado',tag:'HORA DE ROTAR',tone:'#c3afff',desc:'Un lado perdió más material y la cresta se desplazó. Si no hay daños y las medidas son compatibles, rotá antes de que el desgaste sea mayor.',path:'M33 86V51Q33 43 56 25L83 9Q101 12 107 31V86Z'},
  {key:'replace',photo:wheelDamaged,label:'Desgaste severo',tag:'NO USES ESTA RUEDA',tone:'#ffca93',desc:'Si está quebrada, deformada, tiene trozos faltantes, núcleo suelto o desgaste extremo, reemplazala antes de patinar. Rotar no repara daños.',path:'M33 86V66L45 58L41 49L88 16Q104 21 107 38V86Z'}
]

function WearProfile({state}){
  return <img src={state.photo} alt={state.label+' de una rueda vista de frente'} width="250" height="397" className="pr-wheelWearPhoto" loading="lazy" decoding="async"/>
}

function WearInspector(){
  const [active,setActive]=useState(0)
  const selected=wearStates[active]
  return <div className="pr-wheelInspector">
    <div className="pr-wheelWearGrid" role="group" aria-label="Comparar perfiles de desgaste">
      {wearStates.map((state,i)=><button key={state.key} type="button" aria-pressed={active===i} onClick={()=>setActive(i)} style={{'--wear-tone':state.tone}}><WearProfile state={state}/><span>{state.label}</span></button>)}
    </div>
    <div className="pr-wheelWearResult" style={{'--wear-tone':selected.tone}} aria-live="polite"><div><span className="pr-wheelBadge">{selected.tag}</span><h4>{selected.label}</h4></div><p>{selected.desc}</p></div>
    <p className="pr-wheelFineprint">Revisá antes de cada salida y cuando notes menos estabilidad o agarre. No hay una fecha universal: la superficie, el frenado y cuánto patinás cambian el ritmo de desgaste.</p>
  </div>
}

function AxleArt(){
  return <figure className="pr-wheelPhotoFigure">
    <img src={skateAxle} alt="Patín en línea con una rueda retirada, el eje de montaje y una llave Allen." width="900" height="502" loading="lazy" decoding="async"/>
    <figcaption><span>GUÍA DEL PATÍN</span><span>RUEDA · EJE · LLAVE</span></figcaption>
  </figure>
}

function RotationDiagram({current}){
  const id=useId().replaceAll(':','')
  const [from,to]=pairs[current]
  // Source photo shows four wheels, numbered from the toe after rotation.
  const y=n=>74+(n-1)*46
  const xLeft=152, xRight=268
  return <svg className="pr-wheelDiagram pr-wheelRotationMap" viewBox="0 0 420 268" role="img" aria-label={'Intercambiá rueda '+from+' del patín izquierdo con rueda '+to+' del derecho, numerando desde la punta.'}>
    <defs><marker id={id} viewBox="0 0 12 12" refX="9" refY="6" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 12 6 0 12z" fill="#7fffd4"/></marker></defs>
    <text x="100" y="24" textAnchor="middle">IZQUIERDO</text><text x="320" y="24" textAnchor="middle">DERECHO</text>
    <g aria-hidden="true">
      <image href={skateMap} x="0" y="0" width="196" height="200" transform="translate(0 241) rotate(-90)"/>
      <g transform="translate(420 0) scale(-1 1)"><image href={skateMap} x="0" y="0" width="196" height="200" transform="translate(0 241) rotate(-90)"/></g>
    </g>
    {pairs.map(([f,t],index)=><path key={f} className={index===current?'pr-wheelDiagram-route':'pr-wheelDiagram-ghost'} d={'M'+(xLeft+19)+' '+y(f)+' C196 '+y(f)+',224 '+y(t)+','+(xRight-19)+' '+y(t)} fill="none" stroke={index===current?'#7fffd4':'#b9a4ff'} strokeWidth={index===current?'3':'1.4'} strokeDasharray={index===current?undefined:'4 5'} opacity={index===current?1:.28} markerStart={index===current?'url(#'+id+')':undefined} markerEnd={index===current?'url(#'+id+')':undefined}/>)}
    {[xLeft,xRight].map((x,i)=><g key={x}>{[1,2,3,4].map(n=><g key={n}><circle className={(i===0?from:to)===n?'is-chosen':''} cx={x} cy={y(n)} r="15"/><text className={(i===0?from:to)===n?'is-chosen':''} x={x} y={y(n)+4} textAnchor="middle">{n}</text></g>)}</g>)}
    <text x="210" y="258" textAnchor="middle">PUNTA = 1 · TALÓN = 4</text>
  </svg>
}

function FlipArt(){
  return <div className="pr-wheelFlipPhoto" role="img" aria-label="Volteá la rueda 180 grados: la cara que miraba al interior ahora mira al exterior.">
    <div><img src={wheelWorn} alt="" width="250" height="397" loading="lazy"/><span>ANTES</span></div>
    <div className="pr-wheelFlipArrow"><span aria-hidden="true">↔</span><strong>180°</strong></div>
    <div><img src={wheelWorn} className="is-flipped" alt="" width="250" height="397" loading="lazy"/><span>DESPUÉS</span></div>
  </div>
}

function Guide({mode,setMode,pair,setPair}){
  return <>
    <details className="pr-wheelPanel pr-wheelTutorial pr-wheelGuideStep">
      <summary className="pr-wheelSectionHead"><span className="pr-wheelStepNo">01</span><div><p className="pr-wheelKicker">DIAGNÓSTICO · TOCÁ CADA EJEMPLO</p><h3>Leé tus ruedas</h3></div><span className="pr-wheelGuideChevron" aria-hidden="true">⌄</span></summary>
      <p>Rotar distribuye el desgaste y ayuda a mantener un rodar uniforme. Mirá la rueda de frente, a la altura de la guía.</p>
      <WearInspector/>
    </details>
    <details className="pr-wheelPanel pr-wheelTutorial pr-wheelGuideStep">
      <summary className="pr-wheelSectionHead"><span className="pr-wheelStepNo">02</span><div><p className="pr-wheelKicker">PREPARACIÓN · SIN APURARSE</p><h3>Prepará tu taller</h3></div><span className="pr-wheelGuideChevron" aria-hidden="true">⌄</span></summary>
      <AxleArt/>
      <ol className="pr-wheelChecks"><li><b>01</b><span><strong>Apoyá los patines:</strong> sobre una superficie firme. Sacá una foto del montaje y numerá las ruedas desde la punta.</span></li><li><b>02</b><span><strong>Elegí la llave:</strong> Allen o la herramienta del manual, del tamaño exacto. Algunos ejes requieren una segunda llave.</span></li><li><b>03</b><span><strong>Aflojá y retiralos:</strong> mantené la llave recta, sin forzar si el eje está trabado. Guardá ejes, arandelas y separadores en orden. Limpiá la guía en seco.</span></li></ol>
    </details>
    <details className="pr-wheelPanel pr-wheelTutorial pr-wheelGuideStep">
      <summary className="pr-wheelSectionHead"><span className="pr-wheelStepNo">03</span><div><p className="pr-wheelKicker">MAPA INTERACTIVO</p><h3>Intercambiá las ruedas</h3></div><span className="pr-wheelGuideChevron" aria-hidden="true">⌄</span></summary>
      <p>Primero elegí el montaje de tus patines. El ejemplo respeta un juego de cuatro ruedas iguales con las cuatro en contacto con el piso.</p>
      <div className="pr-wheelModes" role="group" aria-label="Configuración del patín">{modes.map(([key,label])=><button type="button" key={key} aria-pressed={mode===key} onClick={()=>{setMode(key);setPair(0)}}>{label}</button>)}</div>
      {mode==='four'?<><p className="pr-wheelNote">Método cruzado 1–3 / 2–4. Verificá que el manual y la configuración de tus patines permitan este patrón.</p><RotationDiagram current={pair}/><div className="pr-wheelMapButtons" role="group" aria-label="Intercambio de ruedas">{pairs.map(([from,to],i)=><button type="button" key={from} aria-pressed={pair===i} onClick={()=>setPair(i)} aria-label={'Izquierda '+from+' con derecha '+to}><small>IZQ. {from}</small><span aria-hidden="true">↔</span><small>DER. {to}</small></button>)}</div><p className="pr-wheelLivePair" aria-live="polite">Intercambiá la <strong>{pairs[pair][0]} del patín izquierdo</strong> con la <strong>{pairs[pair][1]} del derecho</strong>. Seleccioná cada par hasta completar los cuatro.</p><FlipArt/><p>Además de cambiar su posición, montá cada rueda con la cara que antes miraba hacia adentro ahora mirando hacia afuera. Si las ruedas tienen orientación específica, respetá el manual.</p></>:mode?<p className="pr-wheelNote">Las configuraciones de 3 ruedas, Hi-Lo, rocker o tamaños mixtos pueden necesitar otro patrón: no apliques las flechas de 4 ruedas. Revisá el diagrama del fabricante, conservá diámetros y posiciones compatibles; si dudás, consultale a tu profe.</p>:null}
    </details>
    <details className="pr-wheelPanel pr-wheelTutorial pr-wheelGuideStep">
      <summary className="pr-wheelSectionHead"><span className="pr-wheelStepNo">04</span><div><p className="pr-wheelKicker">CHECK FINAL</p><h3>Volvé a rodar con confianza</h3></div><span className="pr-wheelGuideChevron" aria-hidden="true">⌄</span></summary>
      <ol className="pr-wheelChecks"><li><b>01</b><span>Volvé a colocar ruedas, separadores y ejes en su posición correcta. No fuerces ni cruces las roscas.</span></li><li><b>02</b><span>Apretá al par que indique el fabricante; no dejes los ejes flojos ni los sobreaprietes.</span></li><li><b>03</b><span>Con los patines fuera del pie, girá cada rueda: debe moverse libremente sin juego lateral, roce ni ruidos anormales.</span></li><li><b>04</b><span>Con protección, hacé una prueba suave en piso plano y seguro. Revisá los ejes otra vez al terminar. Si algo falla, no salgas a patinar.</span></li></ol>
      <p className="pr-wheelFineprint">Más información: <a href="https://www.rollerblade.com/international/en/maintenance/wheel-rotation" target="_blank" rel="noopener noreferrer">guía Rollerblade</a> · <a href="https://powerslide.com/pages/inline-speed-skates" target="_blank" rel="noopener noreferrer">patrones Powerslide</a>. Consultá siempre el manual de tu modelo.</p>
    </details>
  </>
}

export function WheelWorkshop({ workshop, blockRef }){
  const [mode,setMode]=useState('')
  const [pair,setPair]=useState(0)
  const [logDay,setLogDay]=useState(workshop.current)
  const [planDay,setPlanDay]=useState(workshop.reminder)
  const [message,setMessage]=useState('')
  const [planMessage,setPlanMessage]=useState('')
  const recentRotation=workshop.records.find(row=>row.kind==='rotated')
  const recentInspection=workshop.records.find(row=>row.kind==='inspected')
  const record=kind=>{
    const answer=workshop.add(kind,logDay)
    setMessage(answer==='saved'?(kind==='rotated'?'Rotación guardada.':'Revisión guardada.'):answer==='duplicate'?'Ese registro ya existe para esta fecha.':answer==='invalid'?'Elegí una fecha válida que no sea futura.':'No se pudo guardar en este navegador.')
  }
  const plan=clear=>{
    const answer=!clear&&!planDay?'invalid':workshop.plan(clear?'':planDay)
    if(clear&&answer==='saved')setPlanDay('')
    setPlanMessage(answer==='saved'?(clear?'Aviso quitado.':'Fecha de revisión guardada.'):answer==='invalid'?'Elegí hoy o una fecha futura.':'No se pudo guardar en este navegador.')
  }
  return <details id="pr-taller" className="pr-wheel pr-wheelFeature" ref={blockRef}>
    <summary className="pr-wheelHero pr-wheelHero--editorial">
      <span className="pr-wheelHero-copy">
        <span className="pr-wheelKicker">TALLER PR</span>
        <span className="pr-wheelFeature-title">¡Rotar tus <em>ruedas!</em></span>
        <span className="pr-wheelFeature-intro">Registrá tu mantenimiento y cuidá tus patines.</span>
        {workshop.due&&<span className="pr-wheelFeature-due">Te toca revisar tus ruedas</span>}
        <span className="pr-wheelFeature-cta"><span className="pr-wheelFeature-open">Abrir taller</span><span className="pr-wheelFeature-close">Cerrar taller</span> <span aria-hidden="true">↓</span></span>
      </span>
      <WheelArt/>
    </summary>
    <div className="pr-wheelFeature-body">
    <div className="pr-wheelOverview" aria-label="Resumen del mantenimiento">
      <div><span>ÚLTIMA ROTACIÓN</span><strong>{recentRotation?dateText(recentRotation.day):'Sin registro'}</strong></div>
      <div><span>PRÓXIMA REVISIÓN</span><strong>{workshop.reminder?dateText(workshop.reminder):'Sin programar'}</strong></div>
    </div>
    <section className="pr-wheelPanel pr-wheelDashboard"><p className="pr-wheelKicker">MI REGISTRO · EN ESTE NAVEGADOR</p><h3>Guardá tu mantenimiento</h3><label>Fecha del mantenimiento<input type="date" max={workshop.current} value={logDay} onChange={event=>setLogDay(event.target.value)}/></label>
      <div className="pr-wheelActions"><button type="button" onClick={()=>record('inspected')}>Las revisé</button><button className="is-mint" type="button" onClick={()=>record('rotated')}>Las roté</button></div>
      <p role="status" aria-live="polite" className="pr-wheelResult">{message}</p>
      {recentInspection&&<p className="pr-wheelLastCheck">Última revisión: {dateText(recentInspection.day)}</p>}
      {workshop.records.length?<><ul className="pr-wheelLog">{workshop.records.slice(0,2).map(row=><li key={row.kind+row.day}><span>{kinds[row.kind]}</span><time dateTime={row.day}>{dateText(row.day)}</time></li>)}</ul>{workshop.records.length>2&&<details className="pr-wheelMoreHistory"><summary>Ver historial anterior ({workshop.records.length-2}) <span aria-hidden="true">⌄</span></summary><ul className="pr-wheelLog">{workshop.records.slice(2).map(row=><li key={row.kind+row.day}><span>{kinds[row.kind]}</span><time dateTime={row.day}>{dateText(row.day)}</time></li>)}</ul></details>}</>:<p>Todavía no hay revisiones ni rotaciones registradas.</p>}
    </section>
    <section className="pr-wheelPanel pr-wheelDashboard"><p className="pr-wheelKicker">PRÓXIMA REVISIÓN</p><h3>Elegí cuándo volver a mirar</h3><p>{workshop.due?'Ya llegó la fecha para revisar tus ruedas.':workshop.reminder?'Guardaste una revisión para el '+dateText(workshop.reminder)+'.':'Poné una fecha si querés que te lo recuerde.'}</p>
      <label>Fecha del aviso<input type="date" min={workshop.current} value={planDay} onChange={event=>setPlanDay(event.target.value)}/></label>
      <div className="pr-wheelActions"><button className="is-mint" type="button" onClick={()=>plan(false)}>Guardar aviso</button>{workshop.reminder&&<button type="button" onClick={()=>plan(true)}>Quitar aviso</button>}</div>
      <p role="status" aria-live="polite" className="pr-wheelResult">{planMessage}</p>
      <p className="pr-wheelNote">El aviso aparece en tu Perfil y en Avisos al entrar desde este navegador. No envía SMS ni notificaciones fuera de la página.</p>
    </section>
    <div className="pr-wheelGuideIntro"><span>PR / GUÍA DEL TALLER</span><strong>01 — 04</strong><small>¿Cómo rotar tus ruedas? Abrí cada paso cuando lo necesites.</small></div>
    <Guide mode={mode} setMode={setMode} pair={pair} setPair={setPair}/>
    </div>
  </details>
}
