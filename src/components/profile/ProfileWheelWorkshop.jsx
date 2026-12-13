import { useEffect, useId, useState } from 'react'
import './profile-wheel-workshop.css'

const kinds={inspected:'Revisaste las ruedas',rotated:'Rotaste las ruedas'}
const modes=[['four','4 ruedas iguales'],['three','3 ruedas'],['special','Medidas mixtas o montaje especial']]
const pairs=[[1,4],[2,3],[3,2],[4,1]]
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

function RotationDiagram({ current }){
  const id=useId().replaceAll(':','')
  const [from,to]=pairs[current]
  const y=n=>47+(n-1)*40
  return <svg className="pr-wheelDiagram" viewBox="0 0 350 220" role="img" aria-label={'Intercambiá rueda '+from+' del patín izquierdo con rueda '+to+' del derecho, numerando desde la punta.'}>
    <defs><marker id={id} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#7fffd4"/></marker></defs>
    <text x="78" y="18" textAnchor="middle">IZQUIERDO</text><text x="272" y="18" textAnchor="middle">DERECHO</text>
    <path d="M76 25c-24 0-35 21-34 43l6 101c1 20 13 27 30 27s29-7 30-27l6-101c1-22-10-43-38-43z" fill="#161d45" stroke="#898be0"/>
    <path d="M270 25c-24 0-35 21-34 43l6 101c1 20 13 27 30 27s29-7 30-27l6-101c1-22-10-43-38-43z" fill="#161d45" stroke="#898be0"/>
    <path className="pr-wheelDiagram-route" d={'M99 '+y(from)+' C154 '+y(from)+',196 '+y(to)+',251 '+y(to)} fill="none" stroke="#7fffd4" strokeWidth="2.8" markerStart={'url(#'+id+')'} markerEnd={'url(#'+id+')'}/>
    {[1,2,3,4].map(n=><g key={n}><circle className={from===n?'is-chosen':''} cx="78" cy={y(n)} r="15"/><circle className={to===n?'is-chosen':''} cx="272" cy={y(n)} r="15"/><text className={from===n?'is-chosen':''} x="78" y={y(n)+4} textAnchor="middle">{n}</text><text className={to===n?'is-chosen':''} x="272" y={y(n)+4} textAnchor="middle">{n}</text></g>)}
    <text x="175" y="211" textAnchor="middle">1 = RUEDA DE LA PUNTA</text>
  </svg>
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
    <section className="pr-wheelPanel"><p className="pr-wheelKicker">GUÍA VISUAL PUNTA ROLLERS</p><h3>¿Qué ruedas usás?</h3><p>Elegí el montaje antes de mover ninguna rueda.</p>
      <div className="pr-wheelModes" role="group" aria-label="Configuración del patín">{modes.map(([key,label])=><button type="button" key={key} aria-pressed={mode===key} onClick={()=>{setMode(key);setPair(0)}}>{label}</button>)}</div>
      {mode==='four'?<><p className="pr-wheelNote">Ejemplo de rotación cruzada con cuatro ruedas del mismo diámetro en montaje plano. Usá estas flechas solo si coinciden con el manual de tu modelo.</p><RotationDiagram current={pair}/><div className="pr-wheelModes" role="group" aria-label="Intercambio de ruedas">{pairs.map(([from,to],i)=><button type="button" key={from} aria-pressed={pair===i} onClick={()=>setPair(i)} aria-label={'Izquierda '+from+' con derecha '+to}>{from} ↔ {to}</button>)}</div><p aria-live="polite">Intercambiá la <strong>{pairs[pair][0]} del patín izquierdo</strong> con la <strong>{pairs[pair][1]} del derecho</strong>. Al montarlas, dejá hacia afuera la cara que antes miraba hacia adentro.</p></>:mode?<p className="pr-wheelNote">En este montaje no uses las flechas de cuatro ruedas. Confirmá el orden con el manual de tu modelo o consultale a tu profe antes de intercambiarlas.</p>:null}
      <ol className="pr-wheelChecks"><li><b>01</b><span><strong>Revisá:</strong> fijate si el desgaste es disparejo o si hay grietas o partes sueltas.</span></li><li><b>02</b><span><strong>Volvé a montar:</strong> usá la herramienta y el apriete indicados en el manual de tu patín.</span></li><li><b>03</b><span><strong>Comprobá:</strong> las ruedas deben girar libres y no tener juego. Si están dañadas, cambialas en vez de rotarlas.</span></li></ol>
    </section>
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
