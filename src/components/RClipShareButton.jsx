import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../lib/supabase'
import './rclip-public-share.css'

const publicOrigin='https://www.puntarollers.com'
export const publicClipLink=token=>publicOrigin+'/rclip/'+encodeURIComponent(token)
export async function shareClipLink(url, title='RClips · Punta Rollers'){
 if(navigator.share){try{await navigator.share({title,url});return 'shared'}catch(error){if(error?.name==='AbortError')return 'cancelled'}}
 if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(url);return 'copied'}catch{}}
 return 'manual'
}
const ShareIcon=()=> <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.5 6.6-4m-6.6 7 6.6 4"/></svg>
export default function RClipShareButton({clip}){
 const [open,setOpen]=useState(false),[status,setStatus]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const [consent,setConsent]=useState(false)
 const dialog=useRef(null),linkField=useRef(null),trigger=useRef(null),op=useRef(0),lock=useRef(false)
 useEffect(()=>{if(!open)return;dialog.current?.showModal();return()=>{if(dialog.current?.open)dialog.current.close();trigger.current?.focus({preventScroll:true})}},[open])
 useEffect(()=>{return()=>{op.current++;lock.current=false}},[])
 async function manage(action,version=op.current){
  if(lock.current)return
  lock.current=true;setBusy(true);setMessage('')
  try{
   const {data,error}=await supabase.rpc('pr_rclips_share_manage',{p_clip:clip.id,p_action:action})
   if(version!==op.current)return
   if(error||!data)throw new Error('No pudimos confirmar el enlace.')
   setStatus(data)
   if(action==='enable')setMessage('Enlace activado. Ahora podés compartirlo.')
   if(action==='revoke'){setConsent(false);setMessage('Enlace desactivado. No se emitirán nuevas autorizaciones de reproducción.')}
  }catch(e){if(version===op.current)setMessage(e.message||'No se pudo gestionar este enlace.')}
  finally{if(version===op.current){lock.current=false;setBusy(false)}}
 }
 function launch(){setStatus(null);setConsent(false);setMessage('');setOpen(true);op.current++;lock.current=false;void manage('status',op.current)}
 function close(){if(busy)return;op.current++;lock.current=false;setOpen(false)}
 const url=status?.token?publicClipLink(status.token):''
 const memberUrl=publicOrigin+'/app/actividad?rclips=1&clip='+encodeURIComponent(clip.id)
 async function share(target){const result=await shareClipLink(target,clip.caption||'RClips · Punta Rollers');if(result==='copied')setMessage('Enlace copiado');if(result==='manual'){setMessage('Copiá el enlace que aparece abajo.');linkField.current?.focus();linkField.current?.select()}}
 return <>
  <button ref={trigger} type="button" aria-label="Compartir clip" onClick={launch}><ShareIcon/></button>
  {open&&createPortal(<dialog ref={dialog} className="rc-share-dialog" onCancel={event=>{event.preventDefault();event.stopPropagation();close()}} onClick={event=>{event.stopPropagation();if(event.target===dialog.current)close()}} onKeyDown={event=>event.stopPropagation()} aria-label="Compartir RClip">
   <div className="rc-share-card">
    <header><div><small>RCLIPS · PUNTA ROLLERS</small><h2>Compartir clip</h2></div><button type="button" className="rc-share-close" onClick={close} disabled={busy} aria-label="Cerrar compartir">×</button></header>
    <p className="rc-share-caption">{clip.caption}</p>
    {busy&&!status?<p role="status">Consultando el enlace…</p>:status&&url?<div className="rc-share-section">
     <b>Enlace público activo</b><p>Cualquier persona con este enlace puede ver este clip y reaccionar. Nunca verá tu perfil, los comentarios privados ni tus otros videos.</p>
     <input ref={linkField} aria-label="Enlace público" readOnly value={url} onFocus={e=>e.target.select()}/>
     <button type="button" className="rc-share-primary" onClick={()=>share(url)}>Compartir o copiar enlace <ShareIcon/></button>
     <a className="rc-share-secondary" href={'https://wa.me/?text='+encodeURIComponent((clip.caption||'Mirá este RClip')+' '+url)} target="_blank" rel="noopener noreferrer">WhatsApp ↗</a>
     <p className="rc-share-metrics">{status.guest_views||0} vistas de invitados · {status.guest_reactions||0} reacciones de invitados</p>
     {status.can_manage&&<><button type="button" className="rc-share-revoke" disabled={busy} onClick={()=>manage('revoke')}>Desactivar enlace público</button><small>Las autorizaciones de reproducción ya emitidas vencen en hasta 2 minutos.</small></>}
    </div>:status?<div className="rc-share-section">
     <b>Solo miembros por ahora</b>
     {status.can_enable?<><p>Activar un enlace público muestra este video, título y nombre de autor a quien lo reciba. Tu foto privada, comentarios y demás publicaciones seguirán protegidos.</p><label className="rc-share-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> Autorizo la difusión pública de este clip y confirmo contar con el permiso de las personas que aparecen.</label><button className="rc-share-primary" type="button" disabled={!consent||busy} onClick={()=>manage('enable')}>Activar enlace público</button></>:<p>{status.can_manage?'Tu perfil no está habilitado para difundir videos fuera de la comunidad.':'El autor todavía no habilitó un enlace para visitantes. Podés compartirlo con miembros de Punta Rollers.'}</p>}
     <input ref={linkField} aria-label="Enlace para miembros" readOnly value={memberUrl} onFocus={e=>e.target.select()}/><button className="rc-share-secondary" type="button" onClick={()=>share(memberUrl)}>Compartir con miembros</button>
    </div>:!busy&&<button type="button" className="rc-share-secondary" onClick={()=>manage('status')}>Reintentar</button>}
    {message&&<p className="rc-share-message" role="status">{message}</p>}
   </div></dialog>,document.body)}
 </>
}
