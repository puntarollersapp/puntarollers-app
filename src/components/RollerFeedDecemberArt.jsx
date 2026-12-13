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
 if(type==='go')return <div className="rf-dc-stage rf-dc-go">
   <div className="rf-dc-go-visual" aria-hidden="true"><img src="/rollerfeed-december/prgo-teaser.webp" alt="" width="518" height="660" /></div>
   <div className="rf-dc-go-copy">
    <span className="rf-dc-chip"><i aria-hidden="true"/> Próximamente</span>
    <img className="rf-dc-go-logo" src="/prgo-art/prgo-loader-logo.png" alt="PR GO"/>
    <p>Conquistá las calles.</p>
   </div>
 </div>
 if(type==='benefit')return <div className="rf-dc-stage rf-dc-benefit">
   <div className="rf-dc-product" aria-hidden="true"><img src="/rollerfeed-december/powerslide-skates.webp" alt="" width="610" height="426" /></div>
   <div className="rf-dc-benefit-copy">
    <span className="rf-dc-chip">Beneficio exclusivo</span>
    <div className="rf-dc-brand"><img src="/rollerfeed-december/powerslide-logo.webp" alt="" width="338" height="82"/><strong className="sr-only">Powerslide</strong></div>
    {logo&&<img className="rf-dc-merchant" src={logo} alt="Cultura Slide" loading="lazy"/>}
   </div>
 </div>
 return null
}

export function PowerSlideFlyerCarousel({images,onImage}){
  const rail=useRef(null)
  const [active,setActive]=useState(0)
  const current=Math.min(active,images.length-1)
  function step(offset){
    const next=Math.max(0,Math.min(current+offset,images.length-1))
    const slider=rail.current
    if(!slider)return
    slider.scrollTo({left:next*slider.clientWidth,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
  }
  return <section className="rf-dc-gallery" aria-label="Flyers oficiales de Powerslide" aria-roledescription="carrusel">
    <div className="rf-dc-gallery-head"><strong>Flyers oficiales</strong><span aria-live="polite">{current+1} / {images.length}</span></div>
    <div className="rf-dc-gallery-frame">
      <div ref={rail} className="rf-dc-gallery-rail" onScroll={e=>{
        const node=e.currentTarget
        if(node.clientWidth)setActive(Math.round(node.scrollLeft/node.clientWidth))
      }}>
        {images.map((url,index)=><button type="button" key={index} className="rf-dc-gallery-slide" onClick={()=>onImage(url,`Flyer oficial de Cultura Slide y Powerslide · ${index+1}`)} aria-label={`Ampliar flyer ${index+1} de ${images.length}`}>
          <img src={url} alt={index===0?'Beneficio para alumnos de Punta Rollers':'Últimos días de preventa: termina el 20 de diciembre'} loading="lazy"/>
          <span aria-hidden="true">⌕ Tocá para ampliar</span>
        </button>)}
      </div>
      {images.length>1&&<><button type="button" className="rf-dc-gallery-back" aria-label="Flyer anterior" onClick={()=>step(-1)} disabled={!current}>‹</button><button type="button" className="rf-dc-gallery-next" aria-label="Flyer siguiente" onClick={()=>step(1)} disabled={current===images.length-1}>›</button></>}
    </div>
  </section>
}
