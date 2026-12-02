import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { DEMO_CODE, DEMO_PIN, DEMO_COMMERCE, DEMO_CASES, demoLogin, demoLookup } from './prpass-demo.mjs'
import { supabaseAnonKey, supabaseUrl } from '../lib/supabase'
import './PRPass2027.css'

const STAGING = 'https://nvrapvbbenyojkjgxfkj.supabase.co'
const PRODUCTION = 'https://ycgxnzeaihuwlwfwalom.supabase.co'
function backend(){const url=supabaseUrl.replace(/\/$/,'');if(url===STAGING)return STAGING;if(url===PRODUCTION&&['www.puntarollers.com','puntarollers.com'].includes(window.location.hostname))return PRODUCTION;return null}
// Original public 2027 front visually checked; deployed Git blob: 2af23984e7639fc0a01ac36359ca2ba814f1cdfc.
const ART_VERIFIED = true
const FRONT = '/premios/pr-smart-pass-2027-front.png'
const STEPS = [
  ['01', 'Presentá tu tarjeta', 'Mostrá tu PR Pass física o digital en un comercio adherido.', '▱'],
  ['02', 'Validá tu PR Pass', 'El comercio comprobará de forma segura que tu tarjeta esté habilitada.', '✓'],
  ['03', 'Disfrutá tu beneficio', 'Accedé a las promociones exclusivas de nuestra comunidad.', '✦']
]
function Brand({commercial=false}) {
  return <header className="prp-header"><Link to="/pr-pass" className="prp-brand"><img src="/logo.png" alt="Punta Rollers" /><span>PR <b>PASS</b><small>{commercial?'COMERCIOS':'MEMBRESÍA 2027'}</small></span></Link>
    {commercial ? <Link className="prp-outline" to="/pr-pass">Volver a beneficios</Link> : <Link className="prp-outline" to="/pr-pass/comercios">Soy comercio <span aria-hidden="true">↗</span></Link>}
  </header>
}
function OfficialCard() {
  const ref = useRef(null)
  const [failed,setFailed] = useState(false)
  function move(e) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const box = e.currentTarget.getBoundingClientRect()
    const x = Math.max(0, Math.min(1,(e.clientX-box.left)/box.width))
    const y = Math.max(0, Math.min(1,(e.clientY-box.top)/box.height))
    const el=ref.current
    el.style.setProperty('--rx', ((0.5-y)*18)+'deg')
    el.style.setProperty('--ry', ((x-0.5)*20)+'deg')
    el.style.setProperty('--mx', (x*100)+'%')
    el.style.setProperty('--my', (y*100)+'%')
  }
  function reset() {
    if(!ref.current)return
    for(const [k,v] of [['--rx','0deg'],['--ry','0deg'],['--mx','50%'],['--my','50%']])ref.current.style.setProperty(k,v)
  }
  return <div className="prp-card-stage"><div className="prp-orbit" aria-hidden="true"/><div className="prp-card-art" ref={ref} onPointerMove={move} onPointerLeave={reset} onPointerUp={reset} onPointerCancel={reset}>
    {ART_VERIFIED&&!failed?<img src={FRONT} alt="Tarjeta oficial Punta Rollers 2027" draggable="false" onError={()=>setFailed(true)}/>:<div className="prp-art-pending" role="status"><img src="/logo.png" alt=""/><strong>ARTE OFICIAL 2027</strong><span>Recurso gráfico pendiente de verificación pública</span></div>}
    <div className="prp-foil" aria-hidden="true"/>
  </div><div className="prp-art-caption"><span>01 / EDICIÓN 2027</span><span>MEMBERSHIP · PUNTA ROLLERS</span></div></div>
}
function useCatalog() {
  const [catalog,setCatalog] = useState({status:'loading',benefits:[]})
  useEffect(()=>{
    // Preview must never accidentally call production. Production is deliberately not enabled in this draft.
    const target=backend();if(!target){setCatalog({status:'unavailable',benefits:[]});return}
    const controller = new AbortController()
    let active=true
    fetch(target+'/functions/v1/prpass-public-catalog',{headers:{apikey:supabaseAnonKey},cache:'no-store',signal:controller.signal})
      .then(async r=>{if(!r.ok)throw Error('catalog');return r.json()})
      .then(data=>{if(active)setCatalog({status:data.available===true?'ready':'unavailable',benefits:data.available===true&&Array.isArray(data.benefits)?data.benefits:[]})})
      .catch(()=>{if(active)setCatalog({status:'unavailable',benefits:[]})})
    return()=>{active=false;controller.abort()}
  },[])
  return catalog
}
function BenefitDialog({item,onClose}) {
  const ref=useRef(null)
  useEffect(()=>{ref.current?.showModal();return()=>ref.current?.close()},[])
  return <dialog className="prp-dialog" ref={ref} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}} aria-labelledby="prp-detail-title">
    <article><button className="prp-close" type="button" onClick={onClose} aria-label="Cerrar" autoFocus>×</button><p className="prp-eyebrow">{item.category||'COMERCIO ADHERIDO'}</p><h2 id="prp-detail-title">{item.commerce}</h2><h3>{item.title}</h3><p>{item.description}</p>{item.until&&<p>Vigencia: {item.until.split('-').reverse().join('/')}</p>}</article>
  </dialog>
}
export default function PRPass2027() {
  const catalog=useCatalog()
  const [selected,setSelected]=useState(null)
  const track=useRef(null)
  return <main className="prp-shell"><Brand/><div className="prp-container">
    <section className="prp-hero"><div className="prp-intro"><p className="prp-eyebrow">PUNTA ROLLERS · MEMBRESÍA 2027</p><h1>Tu comunidad.<br/><em>Tus beneficios.</em></h1><p className="prp-subtitle">Mucho más que patinar.</p><a href="#prp-beneficios" className="prp-primary">Explorá tus beneficios <span aria-hidden="true">↓</span></a></div><OfficialCard/></section>
    <section className="prp-how"><p className="prp-eyebrow">01 / TU MEMBRESÍA</p><h2>Así funciona.</h2><div className="prp-steps">{STEPS.map(([n,title,desc,symbol])=><article key={n} className="prp-step"><div className="prp-step-top"><span>{n}</span><i aria-hidden="true">{symbol}</i></div><h3>{title}</h3><p>{desc}</p></article>)}</div></section>
    <section id="prp-beneficios" className="prp-benefits"><div className="prp-section-heading"><div><p className="prp-eyebrow">02 / CONECTÁ CON TU COMUNIDAD</p><h2>Comercios adheridos.</h2></div>{catalog.benefits.length>0&&<div className="prp-arrows"><button type="button" aria-label="Beneficios anteriores" onClick={()=>track.current?.scrollBy({left:-340,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}>←</button><button type="button" aria-label="Beneficios siguientes" onClick={()=>track.current?.scrollBy({left:340,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}>→</button></div>}</div>
      {catalog.status==='loading'?<p role="status">Cargando beneficios…</p>:catalog.status==='unavailable'?<div className="prp-empty" role="status"><p>Estamos preparando los beneficios de la temporada 2027.</p><Link className="prp-outline" to="/app/prcard">Ver mis beneficios actuales ↗</Link></div>:!catalog.benefits.length?<div className="prp-empty">No hay beneficios publicados en este momento.</div>:<div ref={track} className="prp-track" tabIndex={0} aria-label="Comercios y beneficios">{catalog.benefits.map(item=><button key={item.id} className="prp-benefit" onClick={()=>setSelected(item)}><span className="prp-benefit-top">{item.logo?<img src={item.logo} alt="" loading="lazy" referrerPolicy="no-referrer"/>:<span className="prp-no-logo">PR</span>}<span><small>{item.category||'BENEFICIO PR'}</small><b>{item.commerce}</b></span></span><strong>{item.title}</strong><span className="prp-benefit-end">Ver beneficio ↗</span></button>)}</div>}
    </section>
    <footer className="prp-footer"><img src="/logo.png" alt="Punta Rollers"/><p>No es solo patinar, es pertenecer.</p><Link to="/pr-pass/comercios">Portal comercial ↗</Link></footer>
  </div>{selected&&<BenefitDialog item={selected} onClose={()=>setSelected(null)}/>}</main>
}
async function commercialRequest(action,body={},token=null,signal) {
  const target=backend();if(!target)return {status:'unavailable'}
  const controller=new AbortController()
  const abort=()=>controller.abort()
  if(signal?.aborted)return {status:'unavailable'}
  signal?.addEventListener('abort',abort,{once:true})
  const timer=window.setTimeout(abort,12000)
  try {
    const headers={apikey:supabaseAnonKey,'Content-Type':'application/json'}
    if(token)headers['x-prpass-session']=token
    const r=await fetch(target+'/functions/v1/prpass-commerce',{method:'POST',headers,body:JSON.stringify({action,...body}),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal})
    if(!r.ok)return {status:'unavailable'}
    const data=await r.json()
    return data&&typeof data.status==='string'?data:{status:'unavailable'}
  } catch {return {status:'unavailable'}}
  finally{window.clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
const RESULT_COPY={
 enabled:['✓','TARJETA HABILITADA','Beneficio aplicable'],
 disabled:['×','TARJETA INHABILITADA','No corresponde aplicar el beneficio.'],
 not_found:['⌕','NO ENCONTRADO','No se encontró una tarjeta disponible para validar.'],
 unavailable:['!','SERVICIO NO DISPONIBLE','No pudimos completar la consulta. Intentá nuevamente.'],
 limited:['!','LÍMITE DE CONSULTAS','Por seguridad, aguardá antes de volver a consultar.']
}
function ValidationResult({result,onClear,demo=false}) {
 const [seconds,setSeconds]=useState(45)
 useEffect(()=>{const start=Date.now();const timer=setInterval(()=>{const left=Math.max(0,45-Math.floor((Date.now()-start)/1000));setSeconds(left);if(!left)onClear()},250);return()=>clearInterval(timer)},[result,onClear])
 const [symbol,title,subtitle]=RESULT_COPY[result.status]||RESULT_COPY.unavailable
 return <section className={'prp-result prp-result-'+result.status} role="status"><div className="prp-result-icon" aria-hidden="true">{symbol}</div><p className="prp-eyebrow">{demo?'SIMULACIÓN · NO VÁLIDO PARA CANJEAR':'RESULTADO DE VALIDACIÓN'}</p><h2>{title}</h2>
 {result.status==='enabled'&&<><div className="prp-mini-id">{demo?<span className="prp-demo-avatar" aria-hidden="true">PR</span>:<img src="/logo.png" alt=""/>}<div><small>{demo?'IDENTIFICACIÓN FICTICIA':'PUNTA ROLLERS · PR PASS'}</small><strong>{result.name}</strong><span>CI {result.document}</span></div></div><p className="prp-eyebrow">{subtitle}</p>{(result.benefits||[]).map((b,i)=><article key={i} className="prp-offer"><strong>{b.title}</strong>{b.description&&<p>{b.description}</p>}{b.until&&<small>Vigencia: {b.until}</small>}</article>)}</>}
 {result.status!=='enabled'&&<p>{subtitle}</p>}
 <p className="prp-countdown">El resultado se ocultará en {seconds} s</p><button className="prp-primary" type="button" onClick={onClear}>Nueva consulta ↻</button>
 </section>
}
function DemoCommerce() {
 const [code,setCode]=useState(''),[pin,setPin]=useState(''),[logged,setLogged]=useState(false)
 const [document,setDocument]=useState(''),[result,setResult]=useState(null),[error,setError]=useState('')
 const input=useRef(null)
 const clear=useCallback(()=>{setResult(null);setDocument('');requestAnimationFrame(()=>input.current?.focus())},[])
 useEffect(()=>{function hide(){if(window.document.visibilityState==='hidden'){setResult(null);setDocument('');setPin('')}}window.document.addEventListener('visibilitychange',hide);return()=>window.document.removeEventListener('visibilitychange',hide)},[])
 function login(e){e.preventDefault();setError('');if(demoLogin(code,pin)){setLogged(true);setPin('')}else{setError('Usá únicamente las credenciales ficticias indicadas abajo.');setPin('')}}
 function logout(){setLogged(false);setCode('');setPin('');setError('');clear()}
 function lookup(e){e.preventDefault();setResult(demoLookup(document));setDocument('')}
 return <main className="prp-shell prp-commerce-shell"><Brand commercial/><section className="prp-commerce-panel prp-demo-panel" aria-labelledby="prp-demo-title">
 <div className="prp-demo-banner"><strong>ENTORNO DE PRUEBA</strong><span>Datos ficticios · Sin acceso a alumnos reales · Sin canjes</span></div>
 <p className="prp-eyebrow">PR PASS · DEMOSTRACIÓN</p><h1 id="prp-demo-title">{logged?<>Validación de<br/><em>tarjeta.</em></>:<>Probá el<br/><em>portal comercial.</em></>}</h1>
 {!logged?<><p>Simulá el ingreso de un negocio y comprobá cómo se validan las tarjetas.</p><form className="prp-form" onSubmit={login} autoComplete="off">
 <label>Código del comercio<input value={code} onChange={e=>setCode(e.target.value)} autoCapitalize="none" spellCheck={false} maxLength={64} required/></label>
 <label>PIN de prueba<input type="password" inputMode="numeric" value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,''))} maxLength={8} autoComplete="off" required/></label>
 <button className="prp-primary" type="submit">Ingresar al comercio de prueba ↗</button></form>
 <div className="prp-demo-fixtures"><strong>Credenciales ficticias</strong><div><span>Código</span><code>{DEMO_CODE}</code></div><div><span>PIN</span><code>{DEMO_PIN}</code></div><button type="button" className="prp-outline" onClick={()=>{setCode(DEMO_CODE);setPin(DEMO_PIN);setError('')}}>Completar credenciales de prueba</button></div>
 {error&&<p className="prp-error" role="alert">{error}</p>}</>:<>
 <div className="prp-session"><div><small>SESIÓN FICTICIA ACTIVA</small><strong>{DEMO_COMMERCE}</strong><span>Sin conexión a la base de datos</span></div><button className="prp-outline" type="button" onClick={logout}>Cerrar sesión de prueba</button></div>
 <div className="prp-session-offer"><small>BENEFICIO FICTICIO</small><strong>15% de descuento · demostración</strong></div>
 {result?<ValidationResult key={result.status} result={result} onClear={clear} demo/>:<><form className="prp-form" onSubmit={lookup} autoComplete="off"><label>Documento ficticio del titular<input ref={input} inputMode="numeric" value={document} onChange={e=>setDocument(e.target.value.replace(/[^0-9. -]/g,''))} maxLength={20} placeholder="00000000" required autoComplete="off"/></label><button type="submit" className="prp-primary">Validar tarjeta ✓</button></form>
 <div className="prp-demo-fixtures"><strong>Documentos para probar</strong><p>Elegí un ejemplo y luego tocá Validar tarjeta. No ingreses documentos reales.</p><div className="prp-demo-buttons">{DEMO_CASES.map(item=><button type="button" key={item.document} onClick={()=>{setDocument(item.document);input.current?.focus()}}><span>{item.label}</span><code>{item.document}</code></button>)}</div></div></>}
 </>}
 <Link className="prp-outline prp-demo-exit" to="/pr-pass/comercios">Salir de la prueba · Portal real</Link>
 </section></main>
}
export function PRPassCommerce2027() {
 const {search}=useLocation()
 return new URLSearchParams(search).get('demo')==='1'?<DemoCommerce/>:<LiveCommerce/>
}
function LiveCommerce() {
 const [availability,setAvailability]=useState('loading')
 const [validationEnabled,setValidationEnabled]=useState(false)
 const [session,setSession]=useState(null)
 const [code,setCode]=useState(''),[pin,setPin]=useState(''),[document,setDocument]=useState('')
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState(null)
 const tokenRef=useRef(null),inputRef=useRef(null),activeRequest=useRef(null),epoch=useRef(0)
 const clearResult=useCallback(()=>{setResult(null);setDocument('');requestAnimationFrame(()=>inputRef.current?.focus())},[])
 function resetSession(){epoch.current++;activeRequest.current?.abort();activeRequest.current=null;tokenRef.current=null;setSession(null);setPin('');setDocument('');setResult(null);setBusy(false)}
 async function loadAvailability(){
  setAvailability('loading');const data=await commercialRequest('status');setValidationEnabled(data.validation_enabled===true);setAvailability(data.status==='ready'?'ready':'unavailable')
 }
 useEffect(()=>{loadAvailability();return()=>{epoch.current++;activeRequest.current?.abort();const token=tokenRef.current;tokenRef.current=null;if(token)void commercialRequest('logout',{},token)}},[])
 useEffect(()=>{
  if(!session)return
  const expiry=new Date(session.expires_at).getTime()
  const timer=window.setInterval(()=>{if(Date.now()>=expiry){resetSession();setError('La sesión venció. Ingresá nuevamente.')}},1000)
  function hide(){if(window.document.visibilityState==='hidden'){epoch.current++;activeRequest.current?.abort();setBusy(false);setResult(null);setDocument('')}}
  window.document.addEventListener('visibilitychange',hide)
  return()=>{window.clearInterval(timer);window.document.removeEventListener('visibilitychange',hide)}
 },[session])
 async function login(e){
  e.preventDefault();if(busy||availability!=='ready')return;setBusy(true);setError('')
  const id=++epoch.current,controller=new AbortController();activeRequest.current=controller
  const data=await commercialRequest('login',{code:code.trim().toLowerCase(),pin},null,controller.signal);setPin('')
  if(id!==epoch.current)return
  if(data.status==='ok'&&typeof data.token==='string'&&Number.isFinite(Date.parse(data.expires_at))){
   tokenRef.current=data.token;setSession({commerce:data.commerce,expires_at:data.expires_at})
   const details=await commercialRequest('session',{},data.token,controller.signal)
   if(id!==epoch.current)return
   if(details.status==='ok')setSession({commerce:details.commerce,expires_at:details.expires_at,benefits:details.benefits})
   else {resetSession();setError('No se pudo verificar la sesión.')}
  }else setError(data.status==='denied'?'No se pudo iniciar sesión. Verificá los datos o esperá si el acceso está bloqueado.':data.status==='limited'?'Demasiados intentos. Intentá más tarde.':'Servicio no disponible.')
  setBusy(false)
 }
 async function lookup(e){
  e.preventDefault();if(busy||!tokenRef.current||!validationEnabled)return;setBusy(true);setResult(null);setError('')
  const id=++epoch.current,controller=new AbortController();activeRequest.current=controller
  const raw=document;setDocument('')
  const data=await commercialRequest('validate',{document:raw},tokenRef.current,controller.signal)
  if(id!==epoch.current)return
  if(data.status==='denied'){resetSession();setError('La sesión ya no está habilitada.');return}
  const safe=Object.hasOwn(RESULT_COPY,data.status)?data:{status:'unavailable'}
  setResult(safe);setBusy(false)
 }
 async function logout(){const token=tokenRef.current;resetSession();if(token)await commercialRequest('logout',{},token)}
 return <main className="prp-shell prp-commerce-shell"><Brand commercial/><section className="prp-commerce-panel" aria-labelledby="prp-commerce-title">
 <p className="prp-eyebrow">PR PASS · COMERCIOS</p>
 <h1 id="prp-commerce-title">{session?<>Validación de<br/><em>tarjeta.</em></>:<>Portal de<br/><em>validación.</em></>}</h1>
 <p>Portal de validación de beneficios.</p>
 {availability==='loading'?<p role="status">Comprobando disponibilidad…</p>:availability!=='ready'?<><div className="prp-unavailable" role="status"><span aria-hidden="true">!</span><div><strong>Servicio no disponible</strong><p>No se pudo conectar con el portal comercial. Volvé a intentarlo.</p></div></div><button className="prp-outline" type="button" onClick={loadAvailability}>Reintentar</button></>:!session?<form className="prp-form" onSubmit={login} autoComplete="off"><label>Código del comercio<input value={code} onChange={e=>setCode(e.target.value)} maxLength={64} required autoCapitalize="none" spellCheck={false}/></label><label>PIN comercial<input value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,''))} type="password" inputMode="numeric" minLength={8} maxLength={12} required autoComplete="off"/></label><button className="prp-primary" disabled={busy} type="submit">{busy?'Verificando…':'Ingresar al portal ↗'}</button></form>:<>
 <div className="prp-session"><div><small>SESIÓN COMERCIAL</small><strong>{session.commerce}</strong><span>Vence {new Intl.DateTimeFormat('es-UY',{timeZone:'America/Montevideo',hour:'2-digit',minute:'2-digit'}).format(new Date(session.expires_at))}</span></div><button className="prp-outline" type="button" onClick={logout}>Cerrar sesión</button></div>
 {session.benefits?.length>0&&<div className="prp-session-offer"><small>BENEFICIO VIGENTE</small>{session.benefits.map((b,i)=><strong key={i}>{b.title}</strong>)}</div>}
 {!validationEnabled?<div className="prp-unavailable" role="status"><span aria-hidden="true">✓</span><div><strong>Acceso comercial activo</strong><p>Ya podés consultar tus beneficios vinculados. La validación de titulares se habilitará cuando finalice la revisión de seguridad.</p></div></div>:result?<ValidationResult result={result} onClear={clearResult}/>:<form className="prp-form" onSubmit={lookup} autoComplete="off"><label>Documento del titular<input ref={inputRef} value={document} onChange={e=>setDocument(e.target.value.replace(/[^0-9. -]/g,''))} inputMode="numeric" maxLength={20} required placeholder="Sin puntos ni guiones" autoComplete="off"/></label><button className="prp-primary" disabled={busy} type="submit">{busy?'Validando…':'Validar tarjeta ✓'}</button></form>}
 </>}
 {error&&<p role="alert" className="prp-error">{error}</p>}
 {!session&&<div className="prp-demo"><p>¿Querés probar cómo funciona la validación sin usar datos reales?</p><Link className="prp-outline prp-demo-exit" to="/pr-pass/comercios?demo=1">Probar modo demostración ↗</Link></div>}
 </section></main>
}
