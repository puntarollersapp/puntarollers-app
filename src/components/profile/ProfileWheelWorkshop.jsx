import { useEffect, useId, useState } from 'react'
import './profile-wheel-workshop.css'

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
  const id=useId().replaceAll(':','')
  return <svg viewBox="0 0 440 244" className="pr-wheelHero-art" aria-hidden="true">
    <defs>
      <linearGradient id={id+'tire'} x2=".87" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#d6fff2"/><stop offset=".27" stopColor="#78ffe0"/><stop offset=".56" stopColor="#308e9f"/><stop offset="1" stopColor="#8356e0"/></linearGradient>
      <radialGradient id={id+'core'} cx=".32" cy=".2" r=".9"><stop stopColor="#2e638c"/><stop offset=".6" stopColor="#171f4b"/><stop offset="1" stopColor="#0a0f29"/></radialGradient>
      <radialGradient id={id+'glow'}><stop stopColor="#7fffd4" stopOpacity=".5"/><stop offset="1" stopColor="#7fffd4" stopOpacity="0"/></radialGradient>
      <g id={id+'wheel'}>
        <circle cy="8" r="49" fill="#2c2c64" stroke="#a081ff" strokeWidth="2"/>
        <circle r="50" fill={'url(#'+id+'tire)'} stroke="#c4fff2" strokeWidth="1.3"/>
        <circle r="43" fill="none" stroke="#102744" opacity=".42" strokeWidth="2"/>
        <circle r="36" fill={'url(#'+id+'core)'} stroke="#a2ffe9" strokeWidth="1.4"/>
        {Array.from({length:8},(_,i)=><path key={i} d="M-7-31 -1-14 8-14 11-29Z" transform={'rotate('+i*45+')'} fill="#8affdc" opacity={i%2?.36:.7}/>)}
        <circle r="14" fill="#7f9cbe" stroke="#d9fff6" strokeWidth="2"/>
        <circle r="7" fill="#111733" stroke="#c3f9ef" strokeWidth="1"/>
        <path d="M-37-27a46 46 0 0 1 53-17" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".68"/>
      </g>
    </defs>
    <ellipse cx="242" cy="135" rx="192" ry="100" fill={'url(#'+id+'glow)'}/>
    <g fill="none" stroke="#ae8aff" opacity=".48"><ellipse cx="234" cy="120" rx="177" ry="44" transform="rotate(-19 234 120)"/><ellipse cx="234" cy="120" rx="181" ry="56" strokeDasharray="3 8" transform="rotate(-19 234 120)"/><path d="M23 160Q210 229 417 71" stroke="#7fffd4" strokeWidth="1.2"/></g>
    <g transform="translate(102 134)"><g className="pr-wheelHero-float pr-wheelHero-float--a"><use href={'#'+id+'wheel'} transform="rotate(-29) scale(.85 .98)"/></g></g>
    <g transform="translate(223 111)"><g className="pr-wheelHero-float pr-wheelHero-float--b"><use href={'#'+id+'wheel'} transform="rotate(-20) scale(1.24 1.38)"/></g></g>
    <g transform="translate(339 129)"><g className="pr-wheelHero-float pr-wheelHero-float--c"><use href={'#'+id+'wheel'} transform="rotate(-29) scale(.66 .95)"/></g></g>
    <g fill="#dcfff5"><circle cx="45" cy="116" r="2"/><circle cx="394" cy="103" r="2.5"/><circle cx="302" cy="49" r="2"/><path d="M369 51v21m-10-10h20M69 190v13m-7-7h14" fill="none" stroke="#d9fff4" strokeWidth="1.4"/></g>
  </svg>
}

const wearStates=[
  {key:'new',label:'Perfil centrado',tag:'LISTA PARA RODAR',tone:'#7fffd4',desc:'La superficie forma una curva simétrica y el punto más alto coincide con el centro. Seguí revisando el desgaste.',path:'M33 86V37Q33 19 48 13Q70 0 92 13Q107 19 107 37V86Z'},
  {key:'worn',label:'Perfil inclinado',tag:'HORA DE ROTAR',tone:'#c3afff',desc:'Un lado perdió más material y la cresta se desplazó. Si no hay daños y las medidas son compatibles, rotá antes de que el desgaste sea mayor.',path:'M33 86V51Q33 43 56 25L83 9Q101 12 107 31V86Z'},
  {key:'replace',label:'Desgaste severo',tag:'NO USES ESTA RUEDA',tone:'#ffca93',desc:'Si está quebrada, deformada, tiene trozos faltantes, núcleo suelto o desgaste extremo, reemplazala antes de patinar. Rotar no repara daños.',path:'M33 86V66L45 58L41 49L88 16Q104 21 107 38V86Z'}
]

function WearProfile({state}){
  const id=useId().replaceAll(':','')
  return <svg viewBox="0 0 140 109" role="img" aria-label={state.label} className="pr-wheelWearSvg">
    <defs><linearGradient id={id+'wear'} x1="0" y1="0" x2="1" y2="1"><stop stopColor={state.tone} stopOpacity=".95"/><stop offset=".6" stopColor={state.tone} stopOpacity=".38"/><stop offset="1" stopColor="#1c274f"/></linearGradient></defs>
    <path d={wearStates[0].path} fill="none" stroke="#b9b7e0" strokeWidth="1.3" strokeDasharray="4 4" opacity=".6"/>
    <path d={state.path} fill={'url(#'+id+'wear)'} stroke={state.tone} strokeWidth="2" strokeLinejoin="round"/>
    <path d="M43 86V57Q43 47 53 47H87Q97 47 97 57V86" fill="#0d1630" stroke="#b7cdec" strokeWidth="1.5"/>
    <path d="M70 4V92" stroke="#f1faff" strokeDasharray="3 5" opacity=".7"/>
    <path d="M24 88H116" stroke="#7886bd" strokeWidth="1.5"/>
    {state.key==='replace'&&<path d="M77 25L71 38 81 43 71 57" fill="none" stroke="#fef1e1" strokeWidth="2.4" strokeLinejoin="round"/>}
    <text x="70" y="104" textAnchor="middle" fill="#ccd9eb" fontSize="9" fontWeight="700" letterSpacing="1">EJE CENTRAL</text>
  </svg>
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
  const id=useId().replaceAll(':','')
  return <svg viewBox="0 0 360 172" role="img" aria-label="Vista vectorial de una rueda, eje y llave Allen alineada para retirar el eje." className="pr-wheelAxleArt">
    <defs><linearGradient id={id+'metal'} x1="0" x2="0" y1="0" y2="1"><stop stopColor="#e4f6ff"/><stop offset=".42" stopColor="#506d98"/><stop offset="1" stopColor="#a9c9df"/></linearGradient><radialGradient id={id+'rubber'}><stop stopColor="#15254d"/><stop offset=".48" stopColor="#334b78"/><stop offset=".55" stopColor="#a4ffe7"/><stop offset=".83" stopColor="#3c999f"/><stop offset="1" stopColor="#7fffd4"/></radialGradient></defs>
    <path d="M20 85H340" stroke="#ccefff" strokeDasharray="3 5" opacity=".4"/>
    <path d="M28 25H109L126 43V128L109 145H28V132H100L107 122V49L100 38H28Z" fill="#364c7f" stroke="#9fa9da" strokeWidth="1.5"/><circle cx="112" cy="85" r="9" fill="#162749" stroke="#7fffd4" strokeWidth="1.5"/>
    <g transform="translate(170 85)"><ellipse cx="9" rx="34" ry="48" fill="#326078" stroke="#79e7d5"/><ellipse rx="34" ry="48" fill={'url(#'+id+'rubber)'} stroke="#bbfff0" strokeWidth="2"/>{Array.from({length:8},(_,i)=><path key={i} d="M-4-27 -2-14 6-14 10-27Z" transform={'rotate('+i*45+')'} fill="#88c4d7" opacity=".64"/>)}<ellipse rx="12" ry="15" fill="#b0cde4" stroke="#efffff"/><ellipse rx="5" ry="7" fill="#0e1633"/></g>
    <rect x="205" y="80" width="37" height="10" rx="3" fill={'url(#'+id+'metal)'}/><rect x="240" y="75" width="9" height="20" rx="3" fill="#b5cbe3" stroke="#e6faff"/><path d="M245 81L249 83V88L245 90L241 88V83Z" fill="#273b61"/>
    <path d="M270 85H311V26" stroke="#10213e" strokeWidth="11" fill="none" strokeLinejoin="round"/><path d="M270 85H311V26" stroke={'url(#'+id+'metal)'} strokeWidth="7" fill="none" strokeLinejoin="round"/>
    <path d="M268 67L256 85L268 103" stroke="#7fffd4" strokeWidth="2.3" fill="none" strokeLinecap="round"/>
    <g fontSize="10" fontWeight="750" fill="#d4e3fa" textAnchor="middle"><text x="70" y="160">GUÍA</text><text x="170" y="160">RUEDA</text><text x="230" y="116">EJE</text><text x="308" y="116">LLAVE</text></g>
  </svg>
}

function RotationDiagram({current}){
  const id=useId().replaceAll(':','')
  const [from,to]=pairs[current]
  const y=n=>76+(n-1)*43
  return <svg className="pr-wheelDiagram pr-wheelRotationMap" viewBox="0 0 350 276" role="img" aria-label={'Intercambiá rueda '+from+' del patín izquierdo con rueda '+to+' del derecho, numerando desde la punta.'}>
    <defs>
      <marker id={id} viewBox="0 0 12 12" refX="9" refY="6" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 12 6 0 12z" fill="#7fffd4"/></marker>
      <linearGradient id={id+'boot'} x2="1" y2="1"><stop stopColor="#39457d"/><stop offset="1" stopColor="#141b40"/></linearGradient>
    </defs>
    <text x="78" y="18" textAnchor="middle">IZQUIERDO</text><text x="272" y="18" textAnchor="middle">DERECHO</text>
    {[78,272].map((x,i)=><g key={x} transform={'translate('+x+' 0)'}>
      <path d="M0 32C-25 32-37 51-35 80L-26 208Q-24 238 0 238Q24 238 26 208L35 80C37 51 25 32 0 32Z" fill={'url(#'+id+'boot)'} stroke="#909bcc" strokeWidth="1.5"/>
      <path d="M-19 47Q0 37 19 47M-27 116H27M-24 159H24M-18 219H18" fill="none" stroke="#bac4e3" opacity=".45"/>
      <rect x="-13" y="53" width="26" height="176" rx="11" fill="#151d39" stroke="#5f739f"/>
      {[1,2,3,4].map(n=><g key={n}><circle className={(i===0?from:to)===n?'is-chosen':''} cy={y(n)} r="17"/><circle cy={y(n)} r="12" fill="none" stroke="#d1fff2" strokeOpacity=".4"/><text className={(i===0?from:to)===n?'is-chosen':''} x="0" y={y(n)+4} textAnchor="middle">{n}</text></g>)}
    </g>)}
    {pairs.map(([f,t],index)=><path key={f} className={index===current?'pr-wheelDiagram-route':'pr-wheelDiagram-ghost'} d={'M99 '+y(f)+' C155 '+y(f)+',195 '+y(t)+',251 '+y(t)} fill="none" stroke={index===current?'#7fffd4':'#b9a4ff'} strokeWidth={index===current?'3':'1.4'} strokeDasharray={index===current?undefined:'4 5'} opacity={index===current?1:.28} markerStart={index===current?'url(#'+id+')':undefined} markerEnd={index===current?'url(#'+id+')':undefined}/>)}
    <text x="175" y="258" textAnchor="middle">PUNTA = 1  ·  TALÓN = 4</text>
  </svg>
}

function FlipArt(){
  return <svg viewBox="0 0 320 102" role="img" aria-label="Volteá la rueda: la cara que miraba al interior ahora mira al exterior." className="pr-wheelFlipArt">
    <path d="M35 71V41Q35 31 55 20L79 10Q98 15 98 37V71Z" fill="#507eb0" stroke="#c9c3ff" strokeWidth="1.5"/><path d="M222 71V37Q222 15 241 10L265 20Q285 31 285 41V71Z" fill="#507eb0" stroke="#c9c3ff" strokeWidth="1.5"/>
    <path d="M35 41Q35 31 55 20L79 10M241 10L265 20Q285 31 285 41" fill="none" stroke="#7fffd4" strokeWidth="4" strokeLinecap="round"/><path d="M115 54C133 25 187 25 205 54M194 48L205 54 204 42" fill="none" stroke="#7fffd4" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
    <g fill="#cee2f4" fontWeight="750" fontSize="10" textAnchor="middle"><text x="66" y="91">ANTES</text><text x="254" y="91">DESPUÉS</text><text x="160" y="77" fill="#7fffd4">180°</text></g>
  </svg>
}

function Guide({mode,setMode,pair,setPair}){
  return <>
    <section className="pr-wheelPanel pr-wheelTutorial">
      <header className="pr-wheelSectionHead"><span className="pr-wheelStepNo">01</span><div><p className="pr-wheelKicker">DIAGNÓSTICO · TOCÁ CADA EJEMPLO</p><h3>Leé tus ruedas</h3></div></header>
      <p>Rotar distribuye el desgaste y ayuda a mantener un rodar uniforme. Mirá la rueda de frente, a la altura de la guía.</p>
      <WearInspector/>
    </section>
    <section className="pr-wheelPanel pr-wheelTutorial">
      <header className="pr-wheelSectionHead"><span className="pr-wheelStepNo">02</span><div><p className="pr-wheelKicker">PREPARACIÓN · SIN APURARSE</p><h3>Prepará tu taller</h3></div></header>
      <AxleArt/>
      <ol className="pr-wheelChecks"><li><b>01</b><span><strong>Apoyá los patines:</strong> sobre una superficie firme. Sacá una foto del montaje y numerá las ruedas desde la punta.</span></li><li><b>02</b><span><strong>Elegí la llave:</strong> Allen o la herramienta del manual, del tamaño exacto. Algunos ejes requieren una segunda llave.</span></li><li><b>03</b><span><strong>Aflojá y retiralos:</strong> mantené la llave recta, sin forzar si el eje está trabado. Guardá ejes, arandelas y separadores en orden. Limpiá la guía en seco.</span></li></ol>
    </section>
    <section className="pr-wheelPanel pr-wheelTutorial">
      <header className="pr-wheelSectionHead"><span className="pr-wheelStepNo">03</span><div><p className="pr-wheelKicker">MAPA INTERACTIVO</p><h3>Intercambiá las ruedas</h3></div></header>
      <p>Primero elegí el montaje de tus patines. El ejemplo respeta un juego de cuatro ruedas iguales con las cuatro en contacto con el piso.</p>
      <div className="pr-wheelModes" role="group" aria-label="Configuración del patín">{modes.map(([key,label])=><button type="button" key={key} aria-pressed={mode===key} onClick={()=>{setMode(key);setPair(0)}}>{label}</button>)}</div>
      {mode==='four'?<><p className="pr-wheelNote">Método cruzado 1–3 / 2–4. Verificá que el manual y la configuración de tus patines permitan este patrón.</p><RotationDiagram current={pair}/><div className="pr-wheelMapButtons" role="group" aria-label="Intercambio de ruedas">{pairs.map(([from,to],i)=><button type="button" key={from} aria-pressed={pair===i} onClick={()=>setPair(i)} aria-label={'Izquierda '+from+' con derecha '+to}><small>IZQ. {from}</small><span aria-hidden="true">↔</span><small>DER. {to}</small></button>)}</div><p className="pr-wheelLivePair" aria-live="polite">Intercambiá la <strong>{pairs[pair][0]} del patín izquierdo</strong> con la <strong>{pairs[pair][1]} del derecho</strong>. Seleccioná cada par hasta completar los cuatro.</p><FlipArt/><p>Además de cambiar su posición, montá cada rueda con la cara que antes miraba hacia adentro ahora mirando hacia afuera. Si las ruedas tienen orientación específica, respetá el manual.</p></>:mode?<p className="pr-wheelNote">Las configuraciones de 3 ruedas, Hi-Lo, rocker o tamaños mixtos pueden necesitar otro patrón: no apliques las flechas de 4 ruedas. Revisá el diagrama del fabricante, conservá diámetros y posiciones compatibles; si dudás, consultale a tu profe.</p>:null}
    </section>
    <section className="pr-wheelPanel pr-wheelTutorial">
      <header className="pr-wheelSectionHead"><span className="pr-wheelStepNo">04</span><div><p className="pr-wheelKicker">CHECK FINAL</p><h3>Volvé a rodar con confianza</h3></div></header>
      <ol className="pr-wheelChecks"><li><b>01</b><span>Volvé a colocar ruedas, separadores y ejes en su posición correcta. No fuerces ni cruces las roscas.</span></li><li><b>02</b><span>Apretá al par que indique el fabricante; no dejes los ejes flojos ni los sobreaprietes.</span></li><li><b>03</b><span>Con los patines fuera del pie, girá cada rueda: debe moverse libremente sin juego lateral, roce ni ruidos anormales.</span></li><li><b>04</b><span>Con protección, hacé una prueba suave en piso plano y seguro. Revisá los ejes otra vez al terminar. Si algo falla, no salgas a patinar.</span></li></ol>
      <p className="pr-wheelFineprint">Más información: <a href="https://www.rollerblade.com/international/en/maintenance/wheel-rotation" target="_blank" rel="noopener noreferrer">guía Rollerblade</a> · <a href="https://powerslide.com/pages/inline-speed-skates" target="_blank" rel="noopener noreferrer">patrones Powerslide</a>. Consultá siempre el manual de tu modelo.</p>
    </section>
  </>
}

export function WheelWorkshop({ workshop, blockRef }){
  const [mode,setMode]=useState('')
  const [pair,setPair]=useState(0)
  const [logDay,setLogDay]=useState(workshop.current)
  const [planDay,setPlanDay]=useState(workshop.reminder)
  const [message,setMessage]=useState('')
  const record=kind=>{
    const answer=workshop.add(kind,logDay)
    setMessage(answer==='saved'?(kind==='rotated'?'Rotación guardada.':'Revisión guardada.'):answer==='duplicate'?'Ese registro ya existe para esta fecha.':answer==='invalid'?'Elegí una fecha válida que no sea futura.':'No se pudo guardar en este navegador.')
  }
  const plan=clear=>{
    const answer=!clear&&!planDay?'invalid':workshop.plan(clear?'':planDay)
    if(clear&&answer==='saved')setPlanDay('')
    setMessage(answer==='saved'?(clear?'Aviso quitado.':'Fecha de revisión guardada.'):answer==='invalid'?'Elegí hoy o una fecha futura.':'No se pudo guardar en este navegador.')
  }
  return <details className="pr-wheel pr-wheelFeature" ref={blockRef}>
    <summary className="pr-wheelHero">
      <span className="pr-wheelHero-copy">
        <span className="pr-wheelKicker">TALLER PR</span>
        <span className="pr-wheelFeature-title">¡Rotar tus <em>ruedas!</em></span>
        <span className="pr-wheelFeature-intro">Guía visual, historial y avisos para cuidar tus patines.</span>
        {workshop.due&&<span className="pr-wheelFeature-due">Te toca revisar tus ruedas</span>}
        <span className="pr-wheelFeature-cta"><span className="pr-wheelFeature-open">Abrir taller</span><span className="pr-wheelFeature-close">Cerrar taller</span> <span aria-hidden="true">↓</span></span>
      </span>
      <WheelArt/>
    </summary>
    <div className="pr-wheelFeature-body">
    <div className="pr-wheelGuideIntro"><span>PR / WORKSHOP LAB</span><strong>01 — 04</strong><small>Tutorial visual interactivo de mantenimiento</small></div>
    <Guide mode={mode} setMode={setMode} pair={pair} setPair={setPair}/>
    <section className="pr-wheelPanel"><p className="pr-wheelKicker">MI REGISTRO · EN ESTE NAVEGADOR</p><h3>Lo que le hiciste a tus patines</h3><label>Fecha del mantenimiento<input type="date" max={workshop.current} value={logDay} onChange={event=>setLogDay(event.target.value)}/></label>
      <div className="pr-wheelActions"><button type="button" onClick={()=>record('inspected')}>Las revisé</button><button className="is-mint" type="button" onClick={()=>record('rotated')}>Las roté</button></div>
      {workshop.records.length?<ul className="pr-wheelLog">{workshop.records.slice(0,8).map(row=><li key={row.kind+row.day}><span>{kinds[row.kind]}</span><time dateTime={row.day}>{dateText(row.day)}</time></li>)}</ul>:<p>Todavía no hay revisiones ni rotaciones registradas.</p>}
    </section>
    <section className="pr-wheelPanel"><p className="pr-wheelKicker">PRÓXIMA REVISIÓN</p><h3>Elegí cuándo volver a mirar</h3><p>{workshop.due?'Ya llegó la fecha para revisar tus ruedas.':workshop.reminder?'Guardaste una revisión para el '+dateText(workshop.reminder)+'.':'Poné una fecha si querés que te lo recuerde.'}</p>
      <label>Fecha del aviso<input type="date" min={workshop.current} value={planDay} onChange={event=>setPlanDay(event.target.value)}/></label>
      <div className="pr-wheelActions"><button className="is-mint" type="button" onClick={()=>plan(false)}>Guardar aviso</button>{workshop.reminder&&<button type="button" onClick={()=>plan(true)}>Quitar aviso</button>}</div>
      <p className="pr-wheelNote">El aviso aparece en tu Perfil y en Avisos al entrar desde este navegador. No envía SMS ni notificaciones fuera de la página.</p>
    </section>
    <p role="status" aria-live="polite" className="pr-wheelResult">{message}</p>
    </div>
  </details>
}
