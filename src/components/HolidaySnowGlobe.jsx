import {useEffect,useRef} from 'react'
import {Link,useLocation} from 'react-router-dom'
import './holiday-santa.css'

export const SANTA_POST = '4ea66c4a-4e6a-436d-be57-d4156b13e74f'

export default function HolidaySnowGlobe(){
 const card=useRef(null)
 const {hash,key}=useLocation()
 useEffect(()=>{
  if(hash!=='#santa-punta-rollers')return
  const frame=requestAnimationFrame(()=>card.current?.scrollIntoView({block:'start',behavior:'auto'}))
  return ()=>cancelAnimationFrame(frame)
 },[hash,key])
 return <section ref={card} className="pr-santa-hero" id="santa-punta-rollers" aria-labelledby="pr-santa-title">
  <div className="pr-santa-hero-copy">
   <p className="pr-santa-kicker"><span aria-hidden="true">✦</span> EDICIÓN NAVIDEÑA · 2026</p>
   <h2 id="pr-santa-title">¡Santa llegó <em>a Punta Rollers!</em></h2>
   <p className="pr-santa-description">Así vivimos el Amigo Invisible en la Parada 2: una noche de regalos, risas y ruedas.</p>
   <Link className="pr-santa-cta" to={'/app/actividad?socialPost='+SANTA_POST}>Ver fotos y reaccionar <span aria-hidden="true">↗</span></Link>
  </div>
  <img className="pr-santa-globe" src="/holiday-2026/snow-globe.svg" width="444" height="418" alt="Bola de nieve con un patín en línea. Punta Rollers 2026." decoding="async"/>
 </section>
}
