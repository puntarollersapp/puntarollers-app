import { useRef, useState } from 'react'
import { BENEFIT_NEWS_ID, RANKING_NEWS_ID, CLASS_NEWS_ID } from '../lib/rollerfeedDecemberNews'

export const decemberNewsType = id => ({
  [BENEFIT_NEWS_ID]:'benefit',
  [RANKING_NEWS_ID]:'go',
  [CLASS_NEWS_ID]:'class',
})[id] || ''

export function splitNewsCoupon(body, type) {
  const text=String(body||'')
  if(type!=='benefit')return {text,code:''}
  const hit=text.match(/^Código de descuento:\s*([A-Z0-9_-]{3,40})[ \t]*$/mi)
  return {code:hit?.[1]||'',text:hit?text.replace(hit[0],'').trim():text}
}

export function NewsCoupon({code}) {
  const input=useRef(null)
  const [status,setStatus]=useState('')
  async function copy(){
    try{await navigator.clipboard.writeText(code);setStatus('Código copiado')}
    catch{input.current?.focus();input.current?.select();setStatus('Código seleccionado. Mantenelo pulsado para copiar.')}
  }
  return <div className="rf-dc-coupon"><label>Código de descuento<input ref={input} value={code} readOnly onFocus={e=>e.currentTarget.select()} /></label><button type="button" onClick={copy}>Copiar código</button><p role="status">{status}</p></div>
}

export default function RollerFeedDecemberArt({type,logo}){
 if(type==='class')return <div className="rf-dc-stage rf-dc-class" aria-hidden="true">
  <div className="rf-dc-stage-label"><small>16 DIC · PARADA 2</small><strong>Una clase<br/>distinta.</strong></div>
  <svg className="rf-dc-vector" viewBox="0 0 250 165" fill="none">
   <defs><linearGradient id="rf-dec-gift-main" x1="70" y1="0" x2="191" y2="147" gradientUnits="userSpaceOnUse"><stop stopColor="#ff6084"/><stop offset="1" stopColor="#9e1745"/></linearGradient><linearGradient id="rf-dec-gift-side" x1="100" y1="0" x2="210" y2="160" gradientUnits="userSpaceOnUse"><stop stopColor="#ffc770"/><stop offset="1" stopColor="#df5d76"/></linearGradient></defs>
   <path d="M13 132c64 14 159 12 224-33M13 148c70 11 149 7 222-29" stroke="#ffa4aa" strokeOpacity=".37" strokeWidth="1.5" strokeDasharray="3 5"/>
   <g className="rf-dc-float"><path d="M69 63 138 40 194 62 193 127 126 151 69 125Z" fill="url(#rf-dec-gift-main)" stroke="#ff8ca4" strokeWidth="2"/><path d="m126 83 68-21v65l-68 24z" fill="#7b1846" stroke="#fe8499" strokeWidth="2"/><path d="m69 64 56 22 70-23-57-23z" fill="#ff7e8f"/><path d="m93 54 65 20 0 66 19-7V67l-66-19z" fill="url(#rf-dec-gift-side)"/><path d="M126 81v70l-17-8V73l67-23 16 5z" fill="#ffe0a4"/><path d="M132 58c-20-1-49-11-45-27 5-21 26-8 45 27ZM132 58c4-22 17-41 31-36 21 8-4 36-31 36Z" stroke="#ffdb91" strokeWidth="7" strokeLinecap="round"/></g>
   <path className="rf-dc-spark" d="M37 64v16m-8-8h16M215 36v18m-9-9h18M203 122v12m-6-6h12" stroke="#ffe1a0" strokeWidth="2.5" strokeLinecap="round"/>
  </svg>
 </div>
 if(type==='go')return <div className="rf-dc-stage rf-dc-go" aria-hidden="true">
   <svg viewBox="0 0 420 140" className="rf-dc-map" fill="none" preserveAspectRatio="xMidYMid slice"><path d="m-20 80 120-69 116 58 119-60 107 53M-10 125l120-63 105 53 119-60 93 53M48 154l119-64 111 55M23 8l122 63-113 64m190-140L95 64m88 75L304 74l118 57m-45-143L254 58l112 59" stroke="#73e4fa" strokeOpacity=".30" strokeWidth="2"/><path className="rf-dc-route" d="M7 121 109 68l105 53 117-61 56 30" stroke="#7bf7f4" strokeWidth="3" strokeDasharray="8 6"/><circle cx="332" cy="60" r="8" fill="#e8fdff" fillOpacity=".75"/></svg>
   <img src="/prgo-art/prgo-loader-logo.png" alt="" loading="lazy" />
   <span>PRÓXIMAMENTE · CONQUISTÁ LAS CALLES</span>
 </div>
 if(type==='benefit')return <div className="rf-dc-stage rf-dc-benefit" aria-hidden="true"><div><small>BENEFICIO PARA ALUMNOS</small><strong>Powerslide</strong>{logo?<img className="rf-dc-merchant" src={logo} alt="" loading="lazy"/>:<span>CULTURA SLIDE · URUGUAY</span>}</div><svg viewBox="0 0 125 100" fill="none"><path d="M8 79 89 6m-68 85L111 11M44 91l66-59" stroke="#a7f9ae" strokeOpacity=".6" strokeWidth="3"/><g className="rf-dc-float"><circle cx="73" cy="57" r="30" fill="#1c573e" stroke="#aef7b8" strokeWidth="3"/><circle cx="73" cy="57" r="17" stroke="#c7ff99" strokeWidth="2"/><circle cx="73" cy="57" r="7" fill="#bef88f"/></g></svg></div>
 return null
}
