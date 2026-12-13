import {useCallback,useEffect,useRef,useState} from 'react'
import {useSearchParams} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import './roller-clips-preview.css'

const BUCKET='pr-roller-clips-preview'
const CLIPS='pr_roller_clips_preview'
const COMMENTS='pr_roller_clips_preview_comments'
const MAX=25*1024*1024
const FIELDS='id,caption,media_path,reaction,created_at'
const choices=[['heart','❤️','Me encanta'],['fire','🔥','Fuego'],['skate','🛼','Sobre ruedas'],['clap','👏','Aplausos']]
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches
function Spark({type='play'}){
 const paths={play:'M8 5l12 7L8 19z',comment:'M21 11.5a8 8 0 0 1-8 8H4l1.6-4.1A8 8 0 1 1 21 11.5Z',up:'m6 14 6-6 6 6',down:'m6 9 6 6 6-6',plus:'M12 5v14M5 12h14',close:'m6 6 12 12M18 6 6 18'}
 return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[type]||paths.play}/></svg>
}
function ClipArtwork(){
 return <svg viewBox="0 0 180 260" fill="none" aria-hidden="true" className="rc-art"><path d="M-12 217C22 148 149 181 186 62M-12 232C22 163 154 197 194 70" stroke="currentColor" strokeWidth="1.2" strokeOpacity=".4"/><rect x="39" y="53" width="101" height="146" rx="23" transform="rotate(-13 90 126)" stroke="currentColor" strokeWidth="2" fill="#19364a"/><path d="M77 103v51l41-26z" fill="currentColor" fillOpacity=".86"/><path d="M144 47v19m-9-9h18M29 193v14m-7-7h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
}
function ClipUpload({onStored,onCancel,busy,setBusy}){
 const [file,setFile]=useState(null),[caption,setCaption]=useState(''),[preview,setPreview]=useState(''),[status,setStatus]=useState(''),[error,setError]=useState('')
 const request=useRef(null),lock=useRef(false)
 useEffect(()=>{
  if(!file){setPreview('');return}
  const url=URL.createObjectURL(file);setPreview(url)
  return()=>URL.revokeObjectURL(url)
 },[file])
 function choose(event){
  const video=event.target.files?.[0];event.target.value=''
  if(!video)return
  if(!['video/mp4','video/webm'].includes(video.type)||video.size<1||video.size>MAX){setError('Elegí un MP4 o WebM de hasta 25 MB.');return}
  request.current=null;setFile(video);setError('');setStatus('')
 }
 async function submit(event){
  event.preventDefault()
  if(!file||!caption.trim()||lock.current)return
  lock.current=true;setBusy(true);setError('')
  try{
   const {data:auth,error:sessionError}=await supabase.auth.getSession()
   const user=auth?.session?.user?.id
   if(sessionError||!user)throw Error('No active session')
   if(!request.current){
    const id=crypto.randomUUID()
    request.current={id,path:user+'/'+id+(file.type==='video/mp4'?'.mp4':'.webm'),uploaded:false}
   }
   const item=request.current
   if(!item.path.startsWith(user+'/'))throw Error('Account changed')
   if(!item.uploaded){
    setStatus('Subiendo video…')
    const {error:uploadError}=await supabase.storage.from(BUCKET).upload(item.path,file,{contentType:file.type,cacheControl:'0',upsert:false})
    if(uploadError&&!/already exists|duplicate/i.test(uploadError.message||''))throw uploadError
    item.uploaded=true
   }
   setStatus('Guardando en tus videos…')
   let response=await supabase.from(CLIPS).insert({id:item.id,caption:caption.trim(),media_path:item.path}).select(FIELDS).single()
   if(response.error){const saved=await supabase.from(CLIPS).select(FIELDS).eq('id',item.id).maybeSingle();if(saved.data?.media_path===item.path)response=saved}
   if(response.error||!response.data)throw response.error||Error('Clip not confirmed')
   onStored(response.data)
  }catch{setError('No se pudo confirmar la carga. Revisá la conexión y volvé a intentar sin cambiar el archivo.');setStatus('')}
  finally{lock.current=false;setBusy(false)}
 }
 return <form className="rc-upload" onSubmit={submit}>
  <div><p className="rc-kicker">ESTUDIO ROLLER CLIPS</p><h2>Subí tu clip.</h2><p>La carga solo queda en tu prueba privada. No se publica en RollerFeed.</p></div>
  <label className="rc-file"><input type="file" accept="video/mp4,video/webm" onChange={choose} disabled={busy}/><Spark type="plus"/><span>{file?file.name:'Elegir un video'}<small>MP4 o WebM · hasta 25 MB</small></span></label>
  {preview&&<video controls playsInline preload="metadata" src={preview} className="rc-upload-preview"/>}
  <label className="rc-caption-field">Título o descripción<input value={caption} maxLength={180} onChange={e=>setCaption(e.target.value)} placeholder="Ej.: Mi primer giro" disabled={busy} required/></label>
  <button className="rc-primary" type="submit" disabled={busy||!file||!caption.trim()}>{busy?'Guardando clip…':'Guardar video privado'}</button>
  <button className="rc-link" type="button" onClick={onCancel} disabled={busy}>Volver a los clips</button>
  {status&&<div role="status" className="rc-upload-status"><span aria-hidden="true"/>{status}</div>}
  {error&&<p role="alert" className="rc-error">{error}</p>}
 </form>
}
function ClipThread({clip,open,name}){
 const [rows,setRows]=useState([]),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 useEffect(()=>{
  if(!open)return
  let alive=true
  supabase.from(COMMENTS).select('id,body,created_at').eq('clip_id',clip.id).order('created_at',{ascending:false}).limit(50).then(result=>{if(!alive)return;if(result.error)setError('No pudimos cargar los comentarios.');else{setRows(result.data||[]);setError('')}})
  return()=>{alive=false}
 },[clip.id,open])
 async function send(event){
  event.preventDefault()
  if(!draft.trim()||busy)return
  setBusy(true);setError('')
  try{
   const {data,error:failure}=await supabase.from(COMMENTS).insert({clip_id:clip.id,body:draft.trim()}).select('id,body,created_at').single()
   if(failure||!data)throw failure||Error()
   setRows(list=>[data,...list]);setDraft('')
  }catch{setError('No se pudo guardar el comentario.')}
  finally{setBusy(false)}
 }
 if(!open)return null
 return <div className="rc-thread">
   <div className="rc-thread-list">{rows.length?rows.map(row=><p key={row.id}><strong>{name}</strong>{row.body}</p>):<p>Todavía no hay comentarios.</p>}</div>
   <form onSubmit={send}><input aria-label="Escribí tu comentario" placeholder="Escribí tu comentario…" value={draft} maxLength={800} onChange={e=>setDraft(e.target.value)} disabled={busy}/><button type="submit" disabled={busy||!draft.trim()}>Enviar</button></form>
   {error&&<p role="alert" className="rc-error">{error}</p>}
 </div>
}
function ClipSlide({clip,active,name,onReact}){
 const [play,setPlay]=useState({src:null,error:false}),[retry,setRetry]=useState(0),[thread,setThread]=useState(false),[pulse,setPulse]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const animation=useRef(null),player=useRef(null)
 useEffect(()=>()=>clearTimeout(animation.current),[])
 useEffect(()=>{
  if(!active){player.current?.pause();setThread(false);return}
  let alive=true
  setPlay({src:null,error:false})
  supabase.storage.from(BUCKET).createSignedUrl(clip.media_path,180).then(({data,error})=>{if(alive)setPlay({src:data?.signedUrl||null,error:Boolean(error||!data?.signedUrl)})}).catch(()=>{if(alive)setPlay({src:null,error:true})})
  return()=>{alive=false}
 },[active,clip.media_path,retry])
 async function react(key){
  if(busy)return
  setBusy(true);setError('')
  try{
   const next=clip.reaction===key?null:key
   const {data,error}=await supabase.from(CLIPS).update({reaction:next}).eq('id',clip.id).select('id,reaction').single()
   if(error||!data)throw error||Error()
   onReact(clip.id,data.reaction)
   if(next){setPulse(key);clearTimeout(animation.current);animation.current=setTimeout(()=>setPulse(null),650)}
  }catch{setError('No se pudo guardar la reacción.')}
  finally{setBusy(false)}
 }
 return <article data-clip={clip.id} className="rc-slide" aria-label={clip.caption}>
  <div className="rc-frame">
   {active&&play.src?<video ref={player} className="rc-video" src={play.src} controls playsInline preload="metadata" onError={()=>setPlay({src:null,error:true})}/>:<ClipArtwork/>}
   {active&&!play.src&&<div className="rc-player-message">{play.error?<button type="button" className="rc-link" onClick={()=>setRetry(n=>n+1)}>Volver a cargar el video</button>:<span role="status">Cargando video…</span>}</div>}
   {active&&<><div className="rc-reactions" aria-label="Reaccionar al clip">{choices.map(([key,emoji,label])=><button type="button" key={key} aria-label={label} aria-pressed={clip.reaction===key} disabled={busy} onClick={()=>react(key)}><span aria-hidden="true">{emoji}</span>{pulse===key&&<i aria-hidden="true">✦</i>}</button>)}</div>
    <div className="rc-video-caption"><span>{name}</span><h3>{clip.caption}</h3>{error&&<p role="alert" className="rc-error">{error}</p>}</div>
    <button type="button" className="rc-comment-toggle" aria-expanded={thread} onClick={()=>setThread(v=>!v)}><Spark type="comment"/>{thread?'Cerrar comentarios':'Comentarios · Escribí el tuyo'}</button>
    <ClipThread clip={clip} open={thread} name={name}/>
   </>}
  </div>
 </article>
}
export function RollerClipsButton({upload=false}){
 const [params,setParams]=useSearchParams()
 function open(){const next=new URLSearchParams(params);next.set('clips',upload?'upload':'1');setParams(next,{replace:true,preventScrollReset:true})}
 return <button type="button" className={upload?'rc-head-upload':'rc-tab-entry'} aria-haspopup="dialog" onClick={open}><Spark type={upload?'plus':'play'}/><span>{upload?'Publicá tu Roller Clip':'Roller Clips'}</span></button>
}
export default function RollerClipsPreview({surface='feed', name='Claudio'}){
 const [params,setParams]=useSearchParams()
 const open=surface==='feed'?['1','upload'].includes(params.get('clips')):undefined
 const [profileOpen,setProfileOpen]=useState(false)
 const visible=surface==='feed'?open:profileOpen
 const [uploadLocal,setUpload]=useState(false),[busy,setBusy]=useState(false),[items,setItems]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const upload=uploadLocal||(surface==='feed'&&params.get('clips')==='upload')
 const [selected,setSelected]=useState(0)
 const dialog=useRef(null),rail=useRef(null),closeButton=useRef(null),resume=useRef(0)
 const refresh=useCallback(async(signal)=>{
  setLoading(true);setError('')
  try{
   let query=supabase.from(CLIPS).select(FIELDS).order('created_at',{ascending:false}).limit(60)
   if(signal)query=query.abortSignal(signal)
   const result=await query
   if(signal?.aborted)return
   if(result.error)throw result.error
   setItems(result.data||[])
  }catch{if(!signal?.aborted)setError('No pudimos cargar los clips privados.')}
  finally{if(!signal?.aborted)setLoading(false)}
 },[])
 useEffect(()=>{
  if(!visible&&surface!=='profile')return
  const controller=new AbortController()
  void refresh(controller.signal)
  return()=>controller.abort()
 },[surface,visible,refresh])
 function show(index=0){
  resume.current=index
  setSelected(index);setNotice('')
  if(surface==='feed'){const next=new URLSearchParams(params);next.set('clips','1');setParams(next,{replace:true,preventScrollReset:true})}
  else setProfileOpen(true)
 }
 function hide(){
  if(busy)return
  setUpload(false)
  if(surface==='feed'){const next=new URLSearchParams(params);next.delete('clips');setParams(next,{replace:true,preventScrollReset:true})}
  else setProfileOpen(false)
 }
 useEffect(()=>{
  if(!visible||!dialog.current)return
  const current=dialog.current,previous=document.activeElement,overflow=document.body.style.overflow
  current.showModal();document.body.style.overflow='hidden';closeButton.current?.focus()
  return()=>{if(current.open)current.close();document.body.style.overflow=overflow;previous?.focus?.({preventScroll:true})}
 },[visible])
 useEffect(()=>{
  if(visible&&!upload&&items.length&&rail.current){
   const el=rail.current
   const row=el.children[Math.min(resume.current,items.length-1)]
   if(row){el.scrollTop=row.offsetTop-el.children[0].offsetTop;setSelected(Math.min(resume.current,items.length-1))}
  }
 },[visible,upload,items.length])
 function step(direction){
  const el=rail.current;if(!el)return
  const target=Math.max(0,Math.min(items.length-1,selected+direction))
  const row=el.children[target]
  if(row)el.scrollTo({top:row.offsetTop-el.children[0].offsetTop,behavior:reduced()?'auto':'smooth'})
 }
 function syncPosition(event){
  const el=event.currentTarget,origin=el.children[0]?.offsetTop||0
  let index=0,min=Infinity
  Array.from(el.children).forEach((row,i)=>{const delta=Math.abs(row.offsetTop-origin-el.scrollTop);if(delta<min){index=i;min=delta}})
  resume.current=index;setSelected(index)
 }
 function closeUpload(){
  setUpload(false)
  if(surface==='feed'&&params.get('clips')==='upload'){const next=new URLSearchParams(params);next.set('clips','1');setParams(next,{replace:true,preventScrollReset:true})}
 }
 function stored(item){
  resume.current=0;if(rail.current)rail.current.scrollTop=0
  setItems(list=>[item,...list.filter(row=>row.id!==item.id)])
  setSelected(0);closeUpload();setNotice('Carga realizada. Tu video ya está guardado en Videos del perfil.')
 }
 return <>
  {surface==='feed'?null:<section className="rc-gallery" aria-label="Videos de tu perfil">
    <header><div><p className="rc-kicker">ROLLER CLIPS · PRIVADO</p><h2>Videos</h2></div><button type="button" className="rc-primary" onClick={()=>show()}><Spark/> Abrir visor</button></header>
    {loading?<p role="status">Cargando tus videos…</p>:error?<p role="alert">{error} <button className="rc-link" onClick={()=>refresh()}>Reintentar</button></p>:items.length?<div className="rc-gallery-grid">{items.map((item,index)=><button type="button" key={item.id} aria-label={'Abrir clip: '+item.caption} onClick={()=>show(index)}><ClipArtwork/><Spark/><strong>{item.caption}</strong></button>)}</div>:<p>Todavía no guardaste videos. Los que subas en Roller Clips aparecen acá.</p>}
  </section>}
  {visible&&<dialog ref={dialog} aria-label="Roller Clips · Vista privada" className="rc-dialog" onCancel={e=>{e.preventDefault();hide()}} onKeyDown={e=>{if(!upload&&!['INPUT','TEXTAREA','VIDEO'].includes(e.target.tagName)&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();step(e.key==='ArrowDown'?1:-1)}}}>
   <header className="rc-top"><button type="button" ref={closeButton} aria-label="Cerrar Roller Clips" onClick={hide} disabled={busy}><Spark type="close"/></button><div><p className="rc-kicker">VISTA PRIVADA</p><h2>Roller Clips<span>.</span></h2></div>{!upload&&<button type="button" className="rc-top-upload" onClick={()=>setUpload(true)}><Spark type="plus"/> Subir</button>}</header>
   {notice&&<p className="rc-notice" role="status">{notice}<button type="button" onClick={()=>setNotice('')} aria-label="Cerrar aviso"><Spark type="close"/></button></p>}
   {upload?<ClipUpload onStored={stored} onCancel={closeUpload} busy={busy} setBusy={setBusy}/>:loading?<div className="rc-empty" role="status">Buscando tus clips…</div>:error?<div className="rc-empty"><p role="alert">{error}</p><button className="rc-primary" type="button" onClick={()=>refresh()}>Reintentar</button></div>:items.length?<>
    <div className="rc-viewer" ref={rail} tabIndex={0} aria-label="Carrusel vertical de videos" onScroll={syncPosition}>{items.map((clip,index)=><ClipSlide key={clip.id} clip={clip} active={index===selected} name={name} onReact={(id,reaction)=>setItems(list=>list.map(row=>row.id===id?{...row,reaction}:row))}/>)}</div>
    {items.length>1&&<nav className="rc-pager" aria-label="Cambiar de video"><button type="button" aria-label="Clip anterior" onClick={()=>step(-1)} disabled={selected===0}><Spark type="up"/></button><span aria-live="polite">{selected+1}/{items.length}</span><button type="button" aria-label="Clip siguiente" onClick={()=>step(1)} disabled={selected>=items.length-1}><Spark type="down"/></button></nav>}
   </>:<div className="rc-empty"><ClipArtwork/><h3>Tu primer clip empieza acá.</h3><p>Probá un video propio. Queda guardado solo para vos.</p><button type="button" className="rc-primary" onClick={()=>setUpload(true)}><Spark type="plus"/> Subí tu clip</button></div>}
  </dialog>}
 </>
}
