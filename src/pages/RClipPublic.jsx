import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabaseUrl,supabaseAnonKey } from '../lib/supabase'
import { publicClipLink,shareClipLink } from '../components/RClipShareButton'
import '../components/roller-clips-preview.css'
import '../components/rclip-public-share.css'

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const reactions=[['heart','❤️','Me encanta'],['fire','🔥','Fuego'],['skate','🛼','Sobre ruedas'],['clap','👏','Aplausos']]
function visitor(){
 let id=crypto.randomUUID()
 try{const key='pr:rclip-guest:v1',saved=localStorage.getItem(key);if(saved&&uuid.test(saved))id=saved;else localStorage.setItem(key,id)}catch{}
 return id
}
async function request(token,guest,action='load',reaction=null,signal){
 if(!uuid.test(token||''))throw Error('Enlace no disponible')
 const result=await fetch(supabaseUrl+'/functions/v1/pr-rclip-public',{method:'POST',headers:{'Content-Type':'application/json','apikey':supabaseAnonKey,'Authorization':'Bearer '+supabaseAnonKey},body:JSON.stringify({token,guest,action,reaction}),signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
 const data=await result.json()
 if(!result.ok||data?.error)throw Error(result.status===404?'Este clip ya no está disponible.':result.status===429?'Esperá unos segundos y volvé a intentar.':'No pudimos abrir el clip. Probá nuevamente.')
 return data
}
const validMedia=url=>{try{return new URL(url).origin===new URL(supabaseUrl).origin&&new URL(url).pathname.startsWith('/storage/v1/object/sign/pr-social-videos/')}catch{return false}}
export default function RClipPublic(){
 const {token}=useParams()
 const [guest]=useState(visitor),[clip,setClip]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[retry,setRetry]=useState(0)
 const view=useRef(false),player=useRef(null),lock=useRef(false),urlGeneration=useRef(0),reloaded=useRef(false),resumeAt=useRef(0),viewLock=useRef(false),nextViewTry=useRef(0)
 useEffect(()=>{reloaded.current=false;resumeAt.current=0},[token])
 useEffect(()=>{
  const controller=new AbortController();let live=true
  urlGeneration.current++;view.current=false;viewLock.current=false;nextViewTry.current=0;setClip(null);setMessage('');setError('');setBusy(false);lock.current=false
  request(token,guest,'load',null,controller.signal).then(data=>{if(!live)return;if(!validMedia(data.video_url))throw Error('Video no disponible');setClip(data)}).catch(e=>{if(live&&e.name!=='AbortError')setError(e.message||'No pudimos abrir el clip.')})
  return()=>{live=false;controller.abort()}
 },[token,guest,retry])
 useEffect(()=>{const original=document.title;document.title='RClips · Punta Rollers';return()=>{document.title=original}},[])
 const merge=data=>setClip(old=>old?{...old,...data,video_url:old.video_url}:old)
 async function countView(event){
  if(view.current||viewLock.current||Date.now()<nextViewTry.current)return
  const node=event.currentTarget,played=node.played;let seconds=0
  for(let i=0;i<played.length;i++)seconds+=played.end(i)-played.start(i)
  if(seconds<Math.min(3,node.duration*.72||3))return
  viewLock.current=true;const version=urlGeneration.current
  try{const data=await request(token,guest,'view');if(version===urlGeneration.current){merge(data);view.current=true}}
  catch{if(version===urlGeneration.current){nextViewTry.current=Date.now()+10000;setMessage('No se pudo registrar tu vista. El video sigue disponible.')}}
  finally{if(version===urlGeneration.current)viewLock.current=false}
 }
 async function react(key){
  if(lock.current||!clip)return
  const version=urlGeneration.current;lock.current=true;setBusy(true);setMessage('')
  try{const data=await request(token,guest,'react',clip.reaction===key?null:key);if(version!==urlGeneration.current)return;merge(data);if(data.limited)setMessage('Esperá un momento antes de volver a reaccionar.');else setMessage(clip.reaction===key?'Reacción retirada':'¡Gracias por tu reacción!')}
  catch(e){if(version===urlGeneration.current)setMessage(e.message)}
  finally{if(version===urlGeneration.current){lock.current=false;setBusy(false)}}
 }
 function reload(auto=false){if(auto){if(reloaded.current){setMessage('No se pudo reproducir. Tocá «Volver a cargar video».');return}reloaded.current=true}resumeAt.current=player.current?.currentTime||0;setRetry(n=>n+1)}
 async function share(){const result=await shareClipLink(publicClipLink(token),clip?.caption||'RClips · Punta Rollers');if(result==='copied')setMessage('Enlace copiado');if(result==='manual')setMessage('Copiá el enlace de la barra del navegador.')}
 return <main className="rc-public">
  <header className="rc-public-head"><img src="/rclips/rclip-seal.webp" alt="RClips" width="60" height="60"/><div><small>PUNTA ROLLERS · 2027</small><h1>RCLIP<span>.</span></h1></div><span className="rc-public-guest">INVITADOS</span></header>
  {error?<section className="rc-public-empty" role="alert"><h2>{error}</h2><p>Los enlaces públicos pueden ser desactivados por su autor.</p><button type="button" onClick={()=>setRetry(n=>n+1)}>Volver a intentar</button></section>:!clip?<div className="rc-public-empty" role="status">Cargando RClip…</div>:<>
   <div className="rc-public-player">
    <video ref={player} src={clip.video_url} controls playsInline preload="metadata" onTimeUpdate={countView} onLoadedMetadata={event=>{if(resumeAt.current>0){try{event.currentTarget.currentTime=Math.min(resumeAt.current,event.currentTarget.duration||resumeAt.current)}catch{}resumeAt.current=0}}} onError={()=>reload(true)}/>
    {clip.overlay_text&&<div className="rc-overlay-text" data-font={clip.overlay_font} data-location={clip.overlay_location} data-color={clip.overlay_color}>{clip.overlay_text}</div>}
   </div>
   <section className="rc-public-copy">
    <p className="rc-public-author">{clip.brand==='punta_rollers'&&<img src="/logo.png" alt="" />}{clip.author_name}</p>
    <h2>{clip.caption||'Un momento de Punta Rollers'}</h2>
    <p className="rc-public-stat">{clip.views||0} vistas de invitados</p>
    <div className="rc-public-reactions" aria-label="Reaccionar al video">{reactions.map(([key,emoji,label])=><button key={key} type="button" aria-label={label} aria-pressed={clip.reaction===key} disabled={busy} onClick={()=>react(key)}><span aria-hidden="true">{emoji}</span><b>{clip.counts?.[key]||0}</b></button>)}</div>
    <p className="rc-public-note">Reacciones de invitados · no hace falta tener una cuenta.</p>
    <button className="rc-share-primary" type="button" onClick={share}>Compartir enlace ↗</button>
    <div className="rc-public-links"><button type="button" onClick={()=>reload(false)}>Volver a cargar video</button><a href={'https://wa.me/?text='+encodeURIComponent(publicClipLink(token))} target="_blank" rel="noopener noreferrer">WhatsApp ↗</a></div>
   </section></>}
  {message&&<p role="status" className="rc-public-message">{message}</p>}
  <footer>UN CLIP DE NUESTRA COMUNIDAD · PUNTA ROLLERS</footer>
 </main>
}
