import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabaseAnonKey, supabaseUrl } from '../lib/supabase'
import './PRPass2027.css'

const STAGING = 'https://nvrapvbbenyojkjgxfkj.supabase.co'
const ART_VERIFIED = import.meta.env.VITE_PRPASS_ART_VERIFIED === 'true'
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
    if(supabaseUrl.replace(/\/$/,'')!==STAGING){setCatalog({status:'unavailable',benefits:[]});return}
    const controller = new AbortController()
    let active=true
    fetch(STAGING+'/functions/v1/prpass-public-catalog',{headers:{apikey:supabaseAnonKey},cache:'no-store',signal:controller.signal})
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
      {catalog.status==='loading'?<p role="status">Cargando beneficios…</p>:catalog.status==='unavailable'?<div className="prp-empty" role="status">El catálogo público todavía no está habilitado.</div>:!catalog.benefits.length?<div className="prp-empty">No hay beneficios publicados en este momento.</div>:<div ref={track} className="prp-track" tabIndex={0} aria-label="Comercios y beneficios">{catalog.benefits.map(item=><button key={item.id} className="prp-benefit" onClick={()=>setSelected(item)}><span className="prp-benefit-top">{item.logo?<img src={item.logo} alt="" loading="lazy" referrerPolicy="no-referrer"/>:<span className="prp-no-logo">PR</span>}<span><small>{item.category||'BENEFICIO PR'}</small><b>{item.commerce}</b></span></span><strong>{item.title}</strong><span className="prp-benefit-end">Ver beneficio ↗</span></button>)}</div>}
    </section>
    <footer className="prp-footer"><img src="/logo.png" alt="Punta Rollers"/><p>No es solo patinar, es pertenecer.</p><Link to="/pr-pass/comercios">Portal comercial ↗</Link></footer>
  </div>{selected&&<BenefitDialog item={selected} onClose={()=>setSelected(null)}/>}</main>
}
export function PRPassCommerce2027() {
  // No credential or document input is accepted before the commercial gateway and security release are verified.
  return <main className="prp-shell prp-commerce-shell"><Brand commercial/><section className="prp-commerce-panel" aria-labelledby="prp-commerce-title"><p className="prp-eyebrow">PR PASS · COMERCIOS</p><h1 id="prp-commerce-title">Portal de<br/><em>validación.</em></h1><p>Portal de validación de beneficios.</p><div className="prp-unavailable" role="status"><span aria-hidden="true">!</span><div><strong>Servicio no disponible</strong><p>El acceso comercial todavía no está habilitado. No ingreses documentos ni credenciales.</p></div></div><Link className="prp-outline" to="/pr-pass">Ver beneficios ↗</Link></section></main>
}
