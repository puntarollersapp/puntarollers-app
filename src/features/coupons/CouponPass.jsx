import {useEffect,useState} from 'react'
import {prettyDate,qrImage} from './couponClient'
import './coupon.css'
const states={active:'ACTIVA',pending:'PENDIENTE DE PAGO',used:'COMPLETA',expired:'VENCIDA',disabled:'PAUSADA'}
export default function CouponPass({card,preview=false}) {
 const [qr,setQR]=useState(null),[qrError,setQRError]=useState(false)
 useEffect(()=>{let alive=true;setQR(null);setQRError(false);if(card.qr)qrImage(card).then(v=>alive&&setQR(v)).catch(()=>alive&&setQRError(true));return()=>{alive=false}},[card.id,card.qr])
 const active=card.status==='active',stamps=card.stamps||[]
 return <article className="coupon-pass" aria-label="Cuponera digital">
 <div className="coupon-pass-top"><div><p className="coupon-eyebrow">PUNTA ROLLERS <span> / </span> 2027</p><h2>PR<span> FLEX</span><br/><small>Cuponera digital</small></h2></div><img className="coupon-seal-logo" src="/pr-app-icons-2027/icon-192.png" alt="PR" /></div>
 <div className="coupon-holder">{card.photo?<img src={card.photo} alt="Foto del titular"/>:<div className="coupon-avatar">{card.name?.split(' ').slice(0,2).map(s=>s[0]).join('')}</div>}<div><div className="coupon-eyebrow">TITULAR</div><strong>{card.name}</strong><span className={'coupon-status '+(active?'is-active':'')}>{preview?'VISTA DE EJEMPLO':states[card.status]||'—'}</span></div></div>
 <div className="coupon-count"><div><span>CLASES DISPONIBLES</span><strong>{String(card.remaining).padStart(2,'0')}<small> / {String(card.total||4).padStart(2,'0')}</small></strong></div><div><span>VIGENCIA HASTA</span><b>{prettyDate(card.expires_on)}</b></div></div>
 <div className="coupon-stamp-strip" aria-label="Sellos por asistencia">{Array.from({length:card.total||4},(_,i)=>{const stamp=stamps[i];return <div className={'coupon-stamp '+(stamp?'stamped':'')} key={i}><div className="coupon-stamp-round">{stamp?<><span className="stamp-pr">PR</span><span className="stamp-ok">✓</span></>:<span>{String(i+1).padStart(2,'0')}</span>}</div><span className="coupon-stamp-caption">{stamp?prettyDate(stamp.date):'PENDIENTE'}</span></div>})}</div>
 <div className="coupon-qr-area">{qr&&card.status!=='pending'&&card.status!=='disabled'?<><img src={qr} alt="QR estático personal de la cuponera"/><div><strong>Mostrá este QR en clase</strong><p>Tu código es fijo. Cuando el equipo lo escanee, verás el sello y el saldo actualizado.</p><a href={qr} download="Mi-Cuponera-PR-QR.png">Guardar QR</a></div></>:preview?<><div className="coupon-qr-placeholder"><span>PR</span><small>QR<br/>DE MUESTRA</small></div><div><strong>Tu pase, en tu bolsillo</strong><p>El QR real se activa con el pago. Esta vista no registra asistencias.</p></div></>:<div><strong>{qrError?'No se pudo cargar el QR':card.status==='pending'?'Estamos esperando tu pago':'Código no disponible'}</strong><p>{card.status==='pending'?'Tesorería activará tu cuponera al confirmar el pago.':'Consultá con Punta Rollers si necesitás ayuda.'}</p></div>}</div>
 {stamps.length>0&&<div className="coupon-records"><span className="coupon-eyebrow">TU RECORRIDO</span>{stamps.map((s,i)=><div key={s.id}><span><b>#{String(i+1).padStart(2,'0')}</b> {s.title}</span><time>{prettyDate(s.date)}</time></div>)}</div>}
 </article>
}
