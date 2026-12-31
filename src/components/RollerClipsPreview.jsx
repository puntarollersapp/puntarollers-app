import {memo,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import RClipShareButton from './RClipShareButton'
import {Link,useSearchParams} from 'react-router-dom'
import {supabase,supabaseUrl,supabaseAnonKey} from '../lib/supabase'
import './roller-clips-preview.css'
import {orderRollerClips} from '../lib/rollerClipsOrder'
import {mergeClipPages,clipWarmRole,clipViewportIndex,RCLIP_PAGE_SIZE,titleFromFilename,clipUuidFromDigest} from '../lib/rclipDiscovery'
import {isRollerClipsPhone} from '../lib/rollerClipsDevice'
import {useAuth} from '../lib/auth'
import {usePrGoLaunchOwner} from '../lib/prGoLaunchOwner'
import VerifiedBadge from './VerifiedBadge'
import {needsRClipPreparation,prepareRClip,RCLIP_SOURCE_MAX,RClipPreparationError} from '../lib/prepareRClip'

const BUCKET='pr-roller-clips-preview'
const SOCIAL_BUCKET='pr-social-videos'
const CLIPS='pr_roller_clips_preview'
const COMMENTS='pr_roller_clips_preview_comments'
const FIELDS='id,caption,media_path,reaction,created_at,author_brand,overlay_text,overlay_font,overlay_location,overlay_color,saved_at,seen_at,clip_url'
const choices=[['heart','❤️','Me encanta'],['fire','🔥','Fuego'],['skate','🛼','Sobre ruedas'],['clap','👏','Aplausos']]
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches
function Spark({type='play'}){
 const paths={play:'M8 5l12 7L8 19z',pause:'M8 5v14m8-14v14',bookmark:'M6 4h12v16l-6-4-6 4V4Z',mute:'M3 9v6h4l5 4V5L7 9H3m12 1 6 5m0-5-6 5',sound:'M3 9v6h4l5 4V5L7 9H3m12 0a5 5 0 0 1 0 6m3-8a8 8 0 0 1 0 10',fit:'M8 4H4v4m12-4h4v4M8 20H4v-4m12 4h4v-4',comment:'M21 11.5a8 8 0 0 1-8 8H4l1.6-4.1A8 8 0 1 1 21 11.5Z',up:'m6 14 6-6 6 6',down:'m6 9 6 6 6-6',plus:'M12 5v14M5 12h14',close:'m6 6 12 12M18 6 6 18'}
 return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[type]||paths.play}/></svg>
}
function ClipArtwork(){
 return <svg viewBox="0 0 180 260" fill="none" aria-hidden="true" className="rc-art"><path d="M-12 217C22 148 149 181 186 62M-12 232C22 163 154 197 194 70" stroke="currentColor" strokeWidth="1.2" strokeOpacity=".4"/><rect x="39" y="53" width="101" height="146" rx="23" transform="rotate(-13 90 126)" stroke="currentColor" strokeWidth="2" fill="#19364a"/><path d="M77 103v51l41-26z" fill="currentColor" fillOpacity=".86"/><path d="M144 47v19m-9-9h18M29 193v14m-7-7h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
}
const fontChoices=[['impact','Impacto'],['editorial','Editorial'],['sport','Deportiva'],['mono','Digital']]
const overlayLocations=[['top','Arriba'],['center','Centro'],['bottom','Abajo']]
const overlayColors=[['white','Blanco'],['mint','Aguamarina'],['gold','Dorado']]
function AuthorMark({brand,profile,photo,verified=false}){
 const [failed,setFailed]=useState(null)
 const official=brand==='punta_rollers'
 const name=official?'Punta Rollers':profile||'Patinador'
 const src=official?'/logo.png':photo
 const initials=name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase()
 return <span className="rc-author-mark">
  <span className="rc-author-photo" aria-hidden="true">{src&&failed!==src?<img src={src} alt="" decoding="async" onError={()=>setFailed(src)}/>:initials}</span>
  <span className="rc-author-name">{name}</span>
  {(verified||official)&&<VerifiedBadge size={17}/>}
 </span>
}
function StudioFontPicker({value,onChange,sample,disabled}){
 return <fieldset className="rc-font-picker"><legend>Tipografía</legend>
  <div>{fontChoices.map(([key,label])=><label className="rc-font-card" data-selected={value===key} key={key}>
   <input type="radio" name="rc-font-choice" value={key} checked={value===key} onChange={()=>onChange(key)} disabled={disabled} aria-label={label}/>
   <span className="rc-font-sample" data-font={key} aria-hidden="true">{sample||'A rodar'}</span>
   <span className="rc-font-label">{label}</span>
  </label>)}</div>
 </fieldset>
}
function ClipOverlay({text,font,location,color}){
 return text?<div className="rc-overlay-text" data-font={font} data-location={location} data-color={color}>{text}</div>:null
}
function clipLink(value){
 const raw=value?.trim()
 if(!raw||raw.length>500||/[\\\s\u0000-\u001f]/.test(raw)||!/^https:\/\//i.test(raw))return null
 try{
  const url=new URL(raw)
  return url.protocol==='https:'&&!url.username&&!url.password&&/^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(url.hostname)&&url.href.length<=500?url:null
 }catch{return null}
}
function sendClipBytes(bucket,path,file,token,onProgress){
 return new Promise((resolve,reject)=>{
  const xhr=new XMLHttpRequest()
  xhr.open('POST',supabaseUrl+'/storage/v1/object/'+bucket+'/'+path.split('/').map(encodeURIComponent).join('/'))
  xhr.setRequestHeader('apikey',supabaseAnonKey)
  xhr.setRequestHeader('Authorization','Bearer '+token)
  xhr.setRequestHeader('Content-Type',file.type)
  xhr.setRequestHeader('Cache-Control','max-age=0')
  xhr.setRequestHeader('x-upsert','false')
  xhr.timeout=180000
  xhr.upload.onprogress=e=>{if(e.lengthComputable&&e.total>0)onProgress(Math.min(100,Math.floor(e.loaded/e.total*100)))}
  xhr.onload=()=>{
   if(xhr.status>=200&&xhr.status<300){resolve();return}
   let data
   try{data=JSON.parse(xhr.responseText)}catch{}
   if([400,409].includes(xhr.status)&&String(data?.statusCode)==='409'&&/already exists|duplicate/i.test(data?.message||data?.error||'')){resolve();return}
   reject(Error('Storage rejected upload'))
  }
  xhr.onerror=xhr.ontimeout=xhr.onabort=()=>reject(Error('Upload interrupted'))
  xhr.send(file)
 })
}
// Owner-only bank uploader. Stable file-derived IDs make a restarted batch safe.
function BatchClipUpload({onClose,busy,setBusy}){
 const [rows,setRows]=useState([]),[consent,setConsent]=useState(false)
 const lock=useRef(false)
 function choose(e){
  const files=Array.from(e.target.files||[]);e.target.value=''
  const next=files.filter(f=>/\.(mp4|webm|mov)$/i.test(f.name)&&f.size>0&&f.size<=RCLIP_SOURCE_MAX)
  setRows(old=>[...old,...next.filter(f=>!old.some(r=>r.file.name===f.name&&r.file.size===f.size&&r.file.lastModified===f.lastModified)).map(f=>({key:crypto.randomUUID(),file:f,title:titleFromFilename(f.name),state:'pending',progress:0}))])
 }
 function patch(key,delta){setRows(old=>old.map(r=>r.key===key?{...r,...delta}:r))}
 async function run(){
  if(lock.current||!consent)return
  lock.current=true;setBusy(true)
  try{
   const who=await supabase.rpc('pr_current_profile_id')
   if(who.error||who.data!=='admin-claudio')throw Error('Esta carga está reservada al director.')
   const pending=rows.filter(r=>r.state!=='done')
   for(const row of pending){
    patch(row.key,{state:'preparing',error:'',progress:0})
    try{
     const digest=await crypto.subtle.digest('SHA-256',await row.file.arrayBuffer())
     const id=clipUuidFromDigest(digest)
     const previous=await supabase.rpc('pr_rclips_list',{p_one:id})
     if(previous.error)throw previous.error
     if(previous.data?.[0]){patch(row.key,{state:'done',progress:100});continue}
     let payload=row.file
     if(needsRClipPreparation(payload))payload=await prepareRClip(payload,{onProgress:n=>patch(row.key,{progress:n}),onAttempt:()=>patch(row.key,{state:'preparing'})})
     const path=who.data+'/'+id+(payload.type==='video/mp4'?'.mp4':'.webm')
     const {data:auth,error:sessionError}=await supabase.auth.getSession()
     if(sessionError||!auth?.session?.access_token)throw Error('Sesión vencida')
     const current=await supabase.rpc('pr_current_profile_id')
     if(current.error||current.data!==who.data)throw Error('Cambió la cuenta')
     patch(row.key,{state:'uploading',progress:0})
     await sendClipBytes(SOCIAL_BUCKET,path,payload,auth.session.access_token,n=>patch(row.key,{progress:n}))
     patch(row.key,{state:'publishing',progress:100})
     const {data,error}=await supabase.rpc('pr_rclips_publish',{p_request:id,p_caption:row.title,p_object:path,p_brand:'punta_rollers',p_overlay:'',p_font:'impact',p_location:'center',p_color:'white',p_url:null})
     if(error||!data)throw error||Error('No se confirmó la publicación')
     patch(row.key,{state:'done',progress:100})
     window.dispatchEvent(new Event('pr-rclip-published'))
    }catch(error){patch(row.key,{state:'error',error:error instanceof RClipPreparationError?error.message:'No se confirmó. Volvé a intentar este video.'})}
   }
  }catch(error){setRows(old=>old.map(r=>r.state==='done'?r:{...r,state:'error',error:'No se verificó la sesión del director.'}))}
  finally{lock.current=false;setBusy(false)}
 }
 const done=rows.filter(r=>r.state==='done').length
 const labels={pending:'En espera',preparing:'Preparando',uploading:'Subiendo',publishing:'Confirmando',done:'Publicado',error:'Reintentar'}
 return <section className="rc-upload rc-studio rc-batch">
  <header className="rc-studio-hero"><div><p className="rc-kicker">ESTUDIO · PUNTA ROLLERS OFICIAL</p><h2>Banco de RClips<span>.</span></h2><p>Cargá varios videos juntos. Cada archivo conserva su título.</p></div><AuthorMark brand="punta_rollers"/></header>
  <label className="rc-file"><input type="file" multiple accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" onChange={choose} disabled={busy}/><Spark type="plus"/><span>Elegir videos<small>MP4, MOV o WebM · hasta 200 MB por original</small></span></label>
  <p>Los MP4 compatibles de hasta 25 MB se conservan sin recomprimir. Los demás se optimizan para la reproducción. Mantené esta pestaña abierta.</p>
  <div className="rc-batch-summary"><strong>{done}/{rows.length} publicados</strong><span>Firmados como Punta Rollers</span></div>
  <div className="rc-batch-list">{rows.map(r=><article key={r.key}><div><label>Título<input value={r.title} disabled={busy||r.state==='done'} maxLength={180} onChange={e=>patch(r.key,{title:e.target.value})}/></label><small>{(r.file.size/1048576).toFixed(1)} MB · {labels[r.state]}</small>{r.error&&<p role="alert">{r.error}</p>}</div>{r.state==='done'?<strong>✓</strong>:busy?<progress max="100" value={r.progress||0} aria-label={labels[r.state]}/>:<button type="button" aria-label={'Quitar '+r.title} onClick={()=>setRows(old=>old.filter(x=>x.key!==r.key))}>×</button>}</article>)}</div>
  <label className="rc-consent"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/> Confirmo que estos videos están autorizados para compartirse con la comunidad de Punta Rollers.</label>
  <button className="rc-primary" type="button" disabled={busy||!consent||done===rows.length||rows.some(r=>!r.title.trim())} onClick={run}>{busy?'Procesando lote…':rows.some(r=>r.state==='error')?'Reintentar pendientes':'Publicar lote'}</button>
  <button className="rc-link" type="button" disabled={busy} onClick={onClose}>Cerrar</button>
 </section>
}
function ClipUpload({onStored,onCancel,busy,setBusy,shared=false,official=false,author}){
 const [file,setFile]=useState(null),[caption,setCaption]=useState(''),[preview,setPreview]=useState(''),[status,setStatus]=useState(''),[error,setError]=useState('')
 const [brand,setBrand]=useState(shared?'profile':'claudio'),[consent,setConsent]=useState(false),[overlay,setOverlay]=useState(''),[font,setFont]=useState('impact'),[location,setLocation]=useState('center'),[color,setColor]=useState('white')
 const [url,setUrl]=useState(''),[progress,setProgress]=useState(null),[fileError,setFileError]=useState('')
 const request=useRef(null),prepared=useRef(null),previewPlayer=useRef(null),lock=useRef(false)
 useEffect(()=>{
  if(!file){setPreview('');return}
  const url=URL.createObjectURL(file);setPreview(url)
  return()=>URL.revokeObjectURL(url)
 },[file])
 function choose(event){
  const video=event.target.files?.[0];event.target.value=''
  if(!video)return
  request.current=null;prepared.current=null;setFile(null);setError('');setStatus('');setProgress(null);setFileError('')
  if((!['video/mp4','video/webm','video/quicktime'].includes(video.type)&&!(video.type===''&&/\.(mp4|mov|webm)$/i.test(video.name)))||video.size<1){setFileError('Elegí un video MP4, MOV o WebM.');return}
  if(video.size>RCLIP_SOURCE_MAX){setFileError('Elegí un original de hasta 200 MB.');return}
  setFile(video)
 }
 async function submit(event){
  event.preventDefault()
  if(!file||!caption.trim()||lock.current||(shared&&!consent))return
  const link=clipLink(url)
  if(url.trim()&&!link){setError('Pegá un enlace válido que empiece con https://.');return}
  previewPlayer.current?.pause()
  lock.current=true;setBusy(true);setError('');setProgress(null)
  try{
   let payload=prepared.current||file
   if(!prepared.current&&needsRClipPreparation(file)){
    setStatus('Preparando el video…')
    payload=await prepareRClip(file,{onProgress:setProgress,onAttempt:attempt=>{
     if(attempt>1)setStatus('Preparando una versión más liviana…')
    }})
    prepared.current=payload
   }
   const {data:auth,error:sessionError}=await supabase.auth.getSession()
   if(sessionError||!auth?.session?.user?.id||!auth.session.access_token)throw Error('No active session')
   const who=shared?await supabase.rpc('pr_current_profile_id'):{data:auth.session.user.id}
   const user=who.data
   if(who.error||!user)throw Error('No active profile')
   if(!request.current){
    const id=crypto.randomUUID()
    request.current={id,path:user+'/'+id+(payload.type==='video/mp4'?'.mp4':'.webm'),uploaded:false}
   }
   const item=request.current
   if(!item.path.startsWith(user+'/'))throw Error('Account changed')
   if(!item.uploaded){
    setStatus('Subiendo video…');setProgress(null)
    await sendClipBytes(shared?SOCIAL_BUCKET:BUCKET,item.path,payload,auth.session.access_token,setProgress)
    setProgress(100)
    item.uploaded=true
   }
   setStatus(shared?'Publicando en RClips…':'Guardando en tus videos…')
   if(shared){
    const {data,error}=await supabase.rpc('pr_rclips_publish',{p_request:item.id,p_caption:caption.trim(),p_object:item.path,p_brand:brand,p_overlay:overlay.trim(),p_font:font,p_location:location,p_color:color,p_url:link?.href??null})
    if(error||!data)throw error||Error('Clip not confirmed')
    onStored(data);return
   }
   let response=await supabase.from(CLIPS).insert({id:item.id,caption:caption.trim(),media_path:item.path,author_brand:brand,overlay_text:overlay.trim(),overlay_font:font,overlay_location:location,overlay_color:color,clip_url:link?.href??null}).select(FIELDS).single()
   if(response.error){const saved=await supabase.from(CLIPS).select(FIELDS).eq('id',item.id).maybeSingle();if(saved.data?.media_path===item.path)response=saved}
   if(response.error||!response.data)throw response.error||Error('Clip not confirmed')
   onStored(response.data)
  }catch(failure){setError(failure instanceof RClipPreparationError?failure.message:'No se pudo confirmar la carga. Revisá la conexión y volvé a intentar sin cambiar el archivo.');setStatus('')}
  finally{lock.current=false;setBusy(false)}
 }
 return <form className="rc-upload rc-studio" onSubmit={submit}>
  <header className="rc-studio-hero">
   <ClipArtwork/>
   <div><p className="rc-kicker">{shared?'ESTUDIO RCLIPS':'ESTUDIO PRIVADO'}</p><h2>Subí tu clip<span>.</span></h2><p>De la pista a tu perfil.</p></div>
   <div className="rc-studio-byline"><AuthorMark brand={brand} profile={author.name} photo={author.photo} verified={author.verified}/></div>
  </header>
  <section className="rc-studio-card">
   <div className="rc-studio-step"><b>01</b><h3>Ficha del clip</h3></div>
   <label className="rc-caption-field">Título del video<input value={caption} maxLength={180} onChange={e=>setCaption(e.target.value)} placeholder="Ej.: Travesía a La Barra" disabled={busy} required/><small>Es el nombre que se ve debajo del video.</small></label>
   <label className="rc-caption-field">Enlace del clip (opcional)<input type="url" inputMode="url" value={url} maxLength={500} onChange={e=>setUrl(e.target.value)} placeholder="https://…" disabled={busy}/><small>Si agregás un enlace, aparece el botón «Ir al enlace».</small></label>
   {(!shared||official)&&<label className="rc-caption-field">Firmar como<select value={brand} onChange={e=>setBrand(e.target.value)} disabled={busy}><option value={shared?'profile':'claudio'}>{author.name}</option><option value="punta_rollers">Punta Rollers</option></select></label>}
  </section>
  <section className="rc-studio-card">
   <div className="rc-studio-step"><b>02</b><h3>Tu video</h3></div>
   <label className="rc-file"><input type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" onChange={choose} disabled={busy}/><Spark type="plus"/><span>{file?file.name:'Elegí un video'}<small>{file?new Intl.NumberFormat('es-UY',{maximumFractionDigits:1}).format(file.size/1024/1024)+' MB · Tocá para cambiarlo':'MP4, MOV o WebM · original de hasta 200 MB'}</small></span><b aria-hidden="true">↗</b></label>
   {fileError&&<p className="rc-error" role="alert">{fileError}</p>}
   {file&&needsRClipPreparation(file)&&<p className="rc-size-note">Al publicar, primero lo optimizamos en tu celular. Mantené esta pantalla abierta; el original no se modifica.</p>}
   {preview&&<div className="rc-edit-preview"><video ref={previewPlayer} controls={!busy} playsInline preload="metadata" src={preview} className="rc-upload-preview"/><ClipOverlay text={overlay} font={font} location={location} color={color}/><span aria-hidden="true" className="rc-stage-label">VISTA PREVIA</span></div>}
  </section>
  <details className="rc-studio-card rc-studio-overlay-menu">
   <summary><span><strong>Agregar texto sobre el video</strong><small>{overlay.trim()?'Texto agregado':'Opcional · no cambia el título'}</small></span><Spark type="down"/></summary>
   <div className="rc-studio-overlay-fields">
    <label className="rc-caption-field">Texto sobre el video<input value={overlay} maxLength={110} placeholder="Ej.: Día de pista" onChange={e=>setOverlay(e.target.value)} disabled={busy}/></label>
    <StudioFontPicker value={font} onChange={setFont} sample={overlay.trim()} disabled={busy}/>
    <div className="rc-studio-options">
     <label className="rc-caption-field">Posición<select value={location} onChange={e=>setLocation(e.target.value)} disabled={busy}>{overlayLocations.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
     <label className="rc-caption-field">Color<select value={color} onChange={e=>setColor(e.target.value)} disabled={busy}>{overlayColors.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
    </div>
   </div>
  </details>
  <section className="rc-studio-card">
   <div className="rc-studio-step"><b>03</b><h3>Antes de publicar</h3></div>
   <p className="rc-studio-audience"><strong>{shared?'Comunidad Punta Rollers':'Solo vos'}</strong>{shared?'Lo ven las cuentas habilitadas, aunque no sean tus amigos.':'Este video queda privado y no se publica en RollerFeed.'}</p>
   {shared&&<label className="rc-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/>Tengo permiso para compartir este video con la comunidad.</label>}
  </section>
  <div className="rc-upload-dock">
  {status&&<div className="rc-upload-meter">
   <div role="status"><strong>{status}</strong><span>{/^(Subiendo|Preparando)/.test(status)&&progress!==null?progress+' %':'ROLLER CLIPS'}</span></div>
   <div className="rc-upload-track" role="progressbar" aria-label={status} aria-valuenow={/^(Subiendo|Preparando)/.test(status)?progress??undefined:undefined}><i data-wait={!/^(Subiendo|Preparando)/.test(status)||progress===null} style={{width:progress===null?'0%':progress+'%'}}/></div>
  </div>}
  <button className="rc-primary" type="submit" disabled={busy||!file||!caption.trim()||(shared&&!consent)}>{busy?'Guardando clip…':shared?'Publicar para Punta Rollers':'Guardar video privado'}</button>
  <button className="rc-link" type="button" onClick={onCancel} disabled={busy}>Volver a los clips</button>
  {error&&<p role="alert" className="rc-error">{error}</p>}
  </div>
 </form>
}
function ClipThread({clip,open,name,shared}){
 const [rows,setRows]=useState([]),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 useEffect(()=>{
  if(!open)return
  let alive=true
  const query=shared?supabase.rpc('pr_rclips_comments',{p_clip:clip.id}):supabase.from(COMMENTS).select('id,body,created_at').eq('clip_id',clip.id).order('created_at',{ascending:false}).limit(50)
  query.then(result=>{if(!alive)return;if(result.error)setError('No pudimos cargar los comentarios.');else{setRows(result.data||[]);setError('')}})
  return()=>{alive=false}
 },[clip.id,open,shared])
 async function send(event){
  event.preventDefault()
  if(!draft.trim()||busy)return
  setBusy(true);setError('')
  try{
   if(shared){
    const {error}=await supabase.rpc('pr_rclips_interact',{p_clip:clip.id,p_action:'comment',p_value:draft.trim()})
    if(error)throw error
    const result=await supabase.rpc('pr_rclips_comments',{p_clip:clip.id})
    setDraft('')
    if(result.error)throw result.error
    setRows(result.data||[]);return
   }
   const {data,error:failure}=await supabase.from(COMMENTS).insert({clip_id:clip.id,body:draft.trim()}).select('id,body,created_at').single()
   if(failure||!data)throw failure||Error()
   setRows(list=>[data,...list]);setDraft('')
  }catch{setError('No se pudo guardar el comentario.')}
  finally{setBusy(false)}
 }
 if(!open)return null
 return <div className="rc-thread">
   <div className="rc-thread-list">{rows.length?rows.map(row=><p key={row.id}><strong>{shared?row.nombre||'Patinador':name}</strong>{row.body}</p>):<p>Todavía no hay comentarios.</p>}</div>
   <form onSubmit={send}><input aria-label="Escribí tu comentario" placeholder="Escribí tu comentario…" value={draft} maxLength={800} onChange={e=>setDraft(e.target.value)} disabled={busy}/><button type="submit" disabled={busy||!draft.trim()}>Enviar</button></form>
   {error&&<p role="alert" className="rc-error">{error}</p>}
 </div>
}
function audioPreference(profileId){
 try{return localStorage.getItem('pr-rclips-audio:'+profileId)!=='off'}catch{return true}
}
const ClipSlide=memo(function ClipSlide({clip,role,author,onPatch,sound,setSound,shared}){
 const active=role==='active',warm=role!=='none'
 const activeRef=useRef(active),autoRetry=useRef(0)
 activeRef.current=active
 const [firstFrame,setFirstFrame]=useState(false)
 const [play,setPlay]=useState({src:null,error:false}),[retry,setRetry]=useState(0),[thread,setThread]=useState(false),[pulse,setPulse]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const animation=useRef(null),player=useRef(null),seenLock=useRef(false)
 const attachPlayer=useCallback(node=>{
  const prior=player.current
  if(prior&&prior!==node){prior.muted=true;prior.pause();prior.removeAttribute('src');prior.load()}
  player.current=node
 },[])
 const [audioBlocked,setAudioBlocked]=useState(false)
 const [playing,setPlaying]=useState(false),[cover,setCover]=useState(true),[saving,setSaving]=useState(false)
 useEffect(()=>()=>clearTimeout(animation.current),[])
 useEffect(()=>{
  if(!warm){
   autoRetry.current=0;setPlay(current=>current.src||current.error?{src:null,error:false}:current);setFirstFrame(false);return
  }
  let alive=true
  setPlay({src:null,error:false});setFirstFrame(false)
  supabase.storage.from(shared?SOCIAL_BUCKET:BUCKET).createSignedUrl(clip.media_path,180).then(({data,error})=>{if(alive)setPlay({src:data?.signedUrl||null,error:Boolean(error||!data?.signedUrl)})}).catch(()=>{if(alive)setPlay({src:null,error:true})})
  return()=>{alive=false}
 },[warm,clip.media_path,retry,shared])
 // Pause and mute the outgoing player before the next one starts.
 useLayoutEffect(()=>{if(!active){const node=player.current;if(node){node.muted=true;node.pause()}setThread(false);setPlaying(false);setAudioBlocked(false)}},[active])
 useEffect(()=>{
  if(active&&play.error&&autoRetry.current<1){autoRetry.current++;setRetry(n=>n+1)}
 },[active,play.error])
 async function react(key){
  if(busy)return
  setBusy(true);setError('')
  try{
   const next=clip.reaction===key?null:key
   const {data,error}=await (shared?supabase.rpc('pr_rclips_interact',{p_clip:clip.id,p_action:'react',p_value:key}):supabase.from(CLIPS).update({reaction:next}).eq('id',clip.id).select('id,reaction').single())
   if(error||!data)throw error||Error()
   onPatch(clip.id,shared?{reaction:data.reaction,counts:data.counts,like_count:data.like_count,featured_at:data.featured_at}:{reaction:data.reaction})
   if(next){setPulse(key);clearTimeout(animation.current);animation.current=setTimeout(()=>setPulse(null),650)}
  }catch{setError('No se pudo guardar la reacción.')}
  finally{setBusy(false)}
 }
 async function tryPlay(){
  const node=player.current;if(!node||!activeRef.current||document.hidden)return
  try{await node.play();if(!activeRef.current)node.pause()}catch(error){
   if(!activeRef.current||node!==player.current||!node.isConnected||error?.name==='AbortError')return
   setAudioBlocked(error?.name==='NotAllowedError'&&!node.muted)
   setPlaying(false)
  }
 }
 useEffect(()=>{if(active&&play.src)void tryPlay()},[active,play.src])
 useEffect(()=>{
  if(!active||!play.src)return
  let resume=false
  function onVisibility(){
   const node=player.current
   if(!node)return
   if(document.hidden){resume=!node.paused;node.pause()}
   else if(resume){resume=false;void tryPlay()}
  }
  document.addEventListener('visibilitychange',onVisibility)
  return()=>document.removeEventListener('visibilitychange',onVisibility)
 },[active,play.src])
 function togglePlay(){const node=player.current;if(!node)return;if(node.paused)void tryPlay();else node.pause()}
 function toggleSound(){
  const next=!sound
  if(player.current)player.current.muted=!next
  if(!next)setAudioBlocked(false)
  setSound(next)
  if(player.current?.paused)void tryPlay()
 }
 async function markSeen(event){
  if(!active||clip.seen_at||seenLock.current)return
  const video=event.currentTarget
  const threshold=Number.isFinite(video.duration)&&video.duration>0?Math.min(3,video.duration*.72):3
  let played=0
  for(let i=0;i<video.played.length;i++)played+=video.played.end(i)-video.played.start(i)
  if(played<threshold)return
  seenLock.current=true
  try{
   const {data,error}=await (shared?supabase.rpc('pr_rclips_interact',{p_clip:clip.id,p_action:'seen'}):supabase.from(CLIPS).update({seen_at:new Date().toISOString()}).eq('id',clip.id).select('id,seen_at').single())
   if(!error&&data)onPatch(clip.id,{seen_at:data.seen_at});else seenLock.current=false
  }catch{seenLock.current=false}
 }
 async function toggleSaved(){
  if(saving)return
  setSaving(true);setError('')
  try{
   const {data,error}=await (shared?supabase.rpc('pr_rclips_interact',{p_clip:clip.id,p_action:clip.saved_at?'unsave':'save'}):supabase.from(CLIPS).update({saved_at:clip.saved_at?null:new Date().toISOString()}).eq('id',clip.id).select('id,saved_at').single())
   if(error||!data)throw error||Error()
   onPatch(clip.id,{saved_at:data.saved_at})
  }catch{setError('No se pudo cambiar el guardado.')}
  finally{setSaving(false)}
 }
 return <article data-clip={clip.id} className="rc-slide" aria-label={clip.caption}>
  <div className="rc-frame">
   {warm&&play.src?<video ref={attachPlayer} className="rc-video rc-video-full" data-fit={cover?'fill':'original'} data-rc-warm={role} src={play.src} autoPlay={active} muted={!active||!sound} playsInline loop preload={role==='lookahead'||role==='previous'?'metadata':'auto'} onLoadedData={()=>{setFirstFrame(true);if(activeRef.current)void tryPlay()}} onPlay={event=>{if(!activeRef.current){event.currentTarget.pause();return}setPlaying(true);setAudioBlocked(false)}} onPause={()=>setPlaying(false)} onTimeUpdate={markSeen} onError={()=>{setFirstFrame(false);setPlay({src:null,error:true})}}/>:warm?<ClipArtwork/>:null}
   {active&&(!play.src||!firstFrame)&&<div className="rc-player-message">{play.error&&autoRetry.current>=1?<button type="button" className="rc-link" onClick={()=>{autoRetry.current=0;setRetry(n=>n+1)}}>Volver a cargar el video</button>:<span role="status">Cargando video…</span>}</div>}
   {active&&<>
    <ClipOverlay text={clip.overlay_text} font={clip.overlay_font} location={clip.overlay_location} color={clip.overlay_color}/>
    {play.src&&firstFrame&&!playing&&<button type="button" className="rc-manual-play" data-audio-blocked={audioBlocked} aria-label={audioBlocked?'Reproducir con sonido':'Reproducir video'} onClick={togglePlay}><Spark/>{audioBlocked&&<span>Reproducir con sonido</span>}</button>}
    <div className="rc-reactions" aria-label="Reaccionar al clip">
     {choices.map(([key,emoji,label])=>{
      const count=shared?Number(clip.counts?.[key]??0):Number(clip.reaction===key)
      return <button type="button" key={key} aria-label={label} aria-description={count+' reacciones'} aria-pressed={clip.reaction===key} disabled={busy} onClick={()=>react(key)}><span aria-hidden="true">{emoji}</span><small aria-hidden="true">{count}</small>{pulse===key&&<i aria-hidden="true">✦</i>}</button>
     })}
     <button type="button" aria-label={clip.saved_at?'Quitar de Guardados':'Guardar clip'} aria-pressed={Boolean(clip.saved_at)} disabled={saving} onClick={toggleSaved}><Spark type="bookmark"/></button>
     {shared&&<RClipShareButton clip={clip}/>}
     <span className="rc-count-status" role="status">{shared?Object.values(clip.counts||{}).reduce((count,n)=>count+Number(n||0),0)+' reacciones':clip.reaction?'1 reacción':'0 reacciones'}</span>
    </div>
    <div className="rc-video-caption"><AuthorMark brand={clip.author_brand} profile={shared?clip.author_name:author.name} photo={shared?clip.author_photo:author.photo} verified={shared?Boolean(clip.verified):author.verified}/><h3>{clip.caption}</h3>{shared&&clip.featured_at&&<span className="rc-featured" aria-label="Video destacado">✦ DESTACADO</span>}{clipLink(clip.clip_url)&&<a className="rc-exit-link" href={clipLink(clip.clip_url).href} target="_blank" rel="noopener noreferrer" title={clipLink(clip.clip_url).hostname}>Ir al enlace <span aria-hidden="true">↗</span></a>}{error&&<p role="alert" className="rc-error">{error}</p>}</div>
    {play.src&&<div className="rc-playbar"><button type="button" aria-label={playing?'Pausar':'Reproducir'} onClick={togglePlay}><Spark type={playing?'pause':'play'}/></button><button type="button" aria-label={sound?'Silenciar':'Activar audio'} onClick={toggleSound}><Spark type={sound?'sound':'mute'}/></button><button type="button" aria-label={cover?'Mostrar encuadre original':'Llenar pantalla sin deformar'} onClick={()=>setCover(v=>!v)}><Spark type="fit"/></button></div>}
    <button type="button" className="rc-comment-toggle" aria-expanded={thread} onClick={()=>setThread(v=>!v)}><Spark type="comment"/>{thread?'Cerrar comentarios':'Comentarios · Escribí el tuyo'}</button>
    <ClipThread clip={clip} open={thread} name={author.name} shared={shared}/>
   </>}
  </div>
 </article>
})

const RCLIP_SEAL='/rclips/rclip-seal.webp'
function RClipSeal({compact=false}){
 return <span className={'rc-brand-seal'+(compact?' rc-brand-seal--compact':'')} aria-hidden="true"><img src={RCLIP_SEAL} alt="" width="900" height="675" decoding="async"/></span>
}
export function RClipsBrandBanner({onOpen,personal=false,to,compact=false}){
 const Tag=to?Link:"button"
 return <Tag {...(to?{to}:{type:"button","aria-haspopup":"dialog"})} className={"rc-brand-banner"+(compact?" rc-brand-banner--compact":"")} onClick={onOpen}>
  <span className="rc-brand-copy"><small><i/> {personal?'TU PERFIL EN VIDEO':'NUEVO · PUNTA ROLLERS 2027'}</small><strong>RCLIP<span>.</span></strong><span className="rc-brand-description">{personal?'Tus momentos sobre ruedas.':'Tu próxima rodada, en video.'}</span><span className="rc-brand-cta">{personal?'Ver mis clips':'Explorá los clips'} <b aria-hidden="true">↗</b></span></span><RClipSeal/>
 </Tag>
}
export function RClipsFloatingEntry({profile=false}){
 const [params,setParams]=useSearchParams()
 const content=<><RClipSeal compact/><span className="rc-brand-float-label">RCLIP</span></>
 if(profile)return <Link className="rc-brand-float" to="/app/actividad?vista=verano-2027&rclips=1" aria-label="Explorar RClips">{content}</Link>
 if(params.has('clips')||params.has('rclips'))return null
 return <button type="button" className="rc-brand-float" aria-label="Explorar RClips" aria-haspopup="dialog" onClick={()=>{const next=new URLSearchParams(params);next.set('rclips','1');setParams(next,{replace:true,preventScrollReset:true})}}>{content}</button>
}
export function RollerClipsButton({upload=false,shared=false}){
 const [params,setParams]=useSearchParams()
 function open(){const next=new URLSearchParams(params);next.delete(shared?'clips':'rclips');next.set(shared?'rclips':'clips',upload?'upload':'1');setParams(next,{replace:true,preventScrollReset:true})}
 return <button type="button" className={upload?'rc-head-upload':'rc-tab-entry'} aria-haspopup="dialog" onClick={open}><Spark type={upload?'plus':'play'}/><span>{upload?(shared?'Publicá tu RClip':'Publicá tu Roller Clip'):shared?'RClips':'Roller Clips'}</span></button>
}
export default function RollerClipsPreview(props){
 const [params]=useSearchParams()
 const {user}=useAuth()
 const owner=usePrGoLaunchOwner(user,true)
 // A shared member viewer is not the director's private beta or brand studio.
 if(!props.shared&&!owner)return null
 const official=props.official===true&&owner
 return isRollerClipsPhone()||props.shared&&official&&params.get('rclips')==='batch'?<PhoneRollerClips {...props} official={official}/>:null
}
function PhoneRollerClips({surface='feed', name='Claudio',shared=false,target=null,official=false,canUpload=true}){
 const {user}=useAuth()
 const author=useMemo(()=>({name:user?.id==='admin-claudio'?'Claudinio':[user?.nombre,user?.apellido].filter(Boolean).join(' ')||(shared?'Patinador':name),photo:user?.foto,verified:user?.verificado===true}),[user?.id,user?.nombre,user?.apellido,user?.foto,user?.verificado,shared,name])
 const param=shared?'rclips':'clips'
 const [params,setParams]=useSearchParams()
 const open=surface==='feed'?['1','upload',...(shared&&official?['batch']:[])].includes(params.get(param))&&(shared||!params.has('rclips')):undefined
 const [profileOpen,setProfileOpen]=useState(false)
 const visible=surface==='feed'?open:profileOpen
 const [uploadLocal,setUpload]=useState(false),[busy,setBusy]=useState(false),[items,setItems]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const batch=shared&&official&&surface==='feed'&&params.get(param)==='batch'
 const upload=batch||uploadLocal||(surface==='feed'&&params.get(param)==='upload')
 const audioProfile=user?.id||'device'
 const [selected,setSelected]=useState(0),[savedOnly,setSavedOnly]=useState(false),[sound,setSoundState]=useState(()=>audioPreference(audioProfile))
 useEffect(()=>{if(visible)setSoundState(audioPreference(audioProfile))},[visible,audioProfile])
 const setSound=useCallback(value=>{
  setSoundState(value)
  try{localStorage.setItem('pr-rclips-audio:'+audioProfile,value?'on':'off')}catch{/* disabled storage */}
 },[audioProfile])
 const patchClip=useCallback((id,patch)=>setItems(list=>list.map(row=>row.id===id?{...row,...patch}:row)),[])
 const discovery=shared&&surface==='feed'
 const guideKey='pr-rclips-swipe-guide:'+audioProfile
 const [guideMoves,setGuideMoves]=useState(()=>{try{return Number(localStorage.getItem(guideKey)||0)}catch{return 0}})
 useEffect(()=>{try{setGuideMoves(Number(localStorage.getItem(guideKey)||0))}catch{setGuideMoves(0)}},[guideKey])
 const activeItems=savedOnly?items.filter(item=>item.saved_at):items
 const [hasMore,setHasMore]=useState(false),[pageBusy,setPageBusy]=useState(false),[pageError,setPageError]=useState('')
 const seed=useRef(''),generation=useRef(0),pageLock=useRef(false),resetPosition=useRef(true),scrollTimer=useRef(null)
 const deepClip=discovery&&/^[0-9a-f-]{36}$/i.test(params.get('clip')||'')?params.get('clip'):null
 const dialog=useRef(null),rail=useRef(null),closeButton=useRef(null),resume=useRef(0)
 const refresh=useCallback(async(signal)=>{
  setLoading(true);setError('');setPageError('');resetPosition.current=true
  const version=++generation.current;pageLock.current=false;setPageBusy(false);setHasMore(false);seed.current=crypto.randomUUID()
  try{
   let query=discovery?supabase.rpc('pr_rclips_discovery',{p_saved:savedOnly,p_exclude:[],p_seed:seed.current}):shared?supabase.rpc('pr_rclips_list',{p_target:target}):supabase.from(CLIPS).select(FIELDS).order('created_at',{ascending:false}).limit(60)
   if(signal)query=query.abortSignal(signal)
   const result=await query
   if(signal?.aborted||version!==generation.current)return
   if(result.error)throw result.error
   let rows=result.data||[]
   if(discovery&&deepClip&&!savedOnly){
    const direct=await supabase.rpc('pr_rclips_list',{p_one:deepClip})
    if(signal?.aborted||version!==generation.current)return
    if(!direct.error&&direct.data?.[0])rows=mergeClipPages([direct.data[0]],rows)
   }
   setItems(discovery?rows:surface==='feed'?orderRollerClips(rows,crypto.randomUUID()):rows)
   setHasMore(discovery&&(result.data||[]).length===RCLIP_PAGE_SIZE)
  }catch{if(!signal?.aborted&&version===generation.current)setError(shared?'No pudimos cargar RClips.':'No pudimos cargar los clips privados.')}
  finally{if(!signal?.aborted&&version===generation.current)setLoading(false)}
 },[surface,shared,target,discovery,savedOnly,deepClip])
 async function more(){
  if(!discovery||!hasMore||pageLock.current||loading)return
  const version=generation.current;pageLock.current=true;setPageBusy(true);setPageError('')
  try{
    const {data,error}=await supabase.rpc('pr_rclips_discovery',{p_saved:savedOnly,p_exclude:items.map(i=>i.id),p_seed:seed.current})
    if(version!==generation.current)return
    if(error||!Array.isArray(data))throw error||Error('Invalid page')
    setItems(list=>mergeClipPages(list,data));setHasMore(data.length===RCLIP_PAGE_SIZE)
  }catch{if(version===generation.current)setPageError('No pudimos cargar más videos.')}
  finally{if(version===generation.current){pageLock.current=false;setPageBusy(false)}}
 }
 useEffect(()=>{if(visible&&!upload&&activeItems.length&&selected>=activeItems.length-6&&!pageError)void more()},[visible,upload,activeItems.length,selected,hasMore,loading,pageError])
 useEffect(()=>()=>cancelAnimationFrame(scrollTimer.current),[])
 useEffect(()=>{
  if(!visible&&surface!=='profile')return
  const updated=()=>{if(surface==='profile')void refresh()}
  const controller=new AbortController()
  void refresh(controller.signal)
  if(shared)window.addEventListener('pr-rclip-published',updated)
  return()=>{controller.abort();if(shared)window.removeEventListener('pr-rclip-published',updated)}
 },[surface,visible,refresh,shared])
 function show(index=0){
  resume.current=index;resetPosition.current=true
  setSelected(index);setNotice('');setSavedOnly(false)
  if(surface==='feed'){const next=new URLSearchParams(params);next.set(param,'1');setParams(next,{replace:true,preventScrollReset:true})}
  else setProfileOpen(true)
 }
 function hide(){
  if(busy)return
  cancelAnimationFrame(scrollTimer.current);scrollTimer.current=null;generation.current++;resetPosition.current=true
  setUpload(false);setSavedOnly(false)
  if(surface==='feed'){resume.current=0;setSelected(0);const next=new URLSearchParams(params);next.delete(param);next.delete('clip');setParams(next,{replace:true,preventScrollReset:true})}
  else setProfileOpen(false)
 }
 useEffect(()=>{
  if(!visible||!dialog.current)return
  const current=dialog.current,previous=document.activeElement,overflow=document.body.style.overflow
  current.showModal();document.body.style.overflow='hidden';closeButton.current?.focus()
  return()=>{if(current.open)current.close();document.body.style.overflow=overflow;previous?.focus?.({preventScroll:true})}
 },[visible])
 useEffect(()=>{
  if(visible&&!upload&&!loading&&activeItems.length&&rail.current&&resetPosition.current){
   resetPosition.current=false;
   const el=rail.current
   const row=el.children[Math.min(resume.current,activeItems.length-1)]
   if(row){el.scrollTop=row.offsetTop-el.children[0].offsetTop;setSelected(Math.min(resume.current,activeItems.length-1))}
  }
 },[visible,upload,activeItems.length,savedOnly,loading])
 function openPrivateClips(){
  if(!shared||!official||surface!=='feed')return
  const next=new URLSearchParams(params);next.delete('rclips');next.set('clips','1')
  setParams(next,{replace:true,preventScrollReset:true})
 }
 function step(direction){
  const el=rail.current;if(!el)return
  const target=Math.max(0,Math.min(activeItems.length-1,selected+direction))
  const row=el.children[target]
  if(row)el.scrollTo({top:row.offsetTop-el.children[0].offsetTop,behavior:reduced()?'auto':'smooth'})
 }
 function syncPosition(event){
  const el=event.currentTarget
  if(scrollTimer.current!==null)return
  scrollTimer.current=requestAnimationFrame(()=>{
   scrollTimer.current=null
   if(!el.isConnected)return
   const index=clipViewportIndex(el.scrollTop,el.clientHeight,el.children.length)
   if(resume.current===index)return
   if(discovery)setGuideMoves(value=>{const next=Math.min(3,value+1);try{localStorage.setItem(guideKey,String(next))}catch{}return next})
   resume.current=index;setSelected(index)
  })
 }
 function closeUpload(){
  setUpload(false)
  if(surface==='feed'&&['upload','batch'].includes(params.get(param))){const next=new URLSearchParams(params);next.set(param,'1');setParams(next,{replace:true,preventScrollReset:true})}
 }
 function stored(item){
  resume.current=0;resetPosition.current=true;if(rail.current)rail.current.scrollTop=0
  setItems(list=>[item,...list.filter(row=>row.id!==item.id)])
  setSelected(0);setSavedOnly(false);closeUpload();setNotice(shared?'Tu RClip ya está publicado y aparece en tu perfil.':'Carga realizada. Tu video ya está guardado en Videos del perfil.');if(shared)window.dispatchEvent(new Event('pr-rclip-published'))
 }
 return <>
  {surface==='feed'?null:<section className={shared?"rc-gallery rc-gallery-shared":"rc-gallery"} aria-label={shared?"RClips del perfil":"Videos de tu perfil"}>
    {shared&&<RClipsBrandBanner personal onOpen={()=>show()}/>}
    <header><div><p className="rc-kicker">{shared?'LA COMUNIDAD EN VIDEO':'ROLLER CLIPS · PRIVADO'}</p><h2>{shared?'RClips':'Videos'}</h2></div>{items.length>0&&<button type="button" className="rc-primary" onClick={()=>show()}><Spark/> Abrir visor</button>}</header>
   {shared&&<p className="rc-gallery-copy">{canUpload?'Tus videos publicados en la comunidad también aparecen acá.':'Videos compartidos con la comunidad de Punta Rollers.'}</p>}
   {shared&&canUpload&&<button type="button" className="rc-primary rc-gallery-create" onClick={()=>{show();setUpload(true)}}><Spark type="plus"/> Publicá tu RClip</button>}
    {loading?<p role="status">Cargando tus videos…</p>:error?<p role="alert">{error} <button className="rc-link" onClick={()=>refresh()}>Reintentar</button></p>:items.length?<div className="rc-gallery-grid">{items.map((item,index)=><button type="button" key={item.id} aria-label={'Abrir clip: '+item.caption} onClick={()=>show(index)}><ClipArtwork/><Spark/><strong>{item.caption}</strong><AuthorMark brand={item.author_brand} profile={shared?item.author_name:author.name} photo={shared?item.author_photo:author.photo} verified={shared?Boolean(item.verified):author.verified}/></button>)}</div>:<p>{shared?"Todavía no hay RClips publicados.":"Todavía no guardaste videos. Los que subas en Roller Clips aparecen acá."}</p>}
  </section>}
  {visible&&<dialog ref={dialog} aria-label={shared?"RClips · Punta Rollers":"Roller Clips · Vista privada"} className={shared?"rc-dialog rc-dialog-branded":"rc-dialog"} onCancel={e=>{e.preventDefault();hide()}} onKeyDown={e=>{if(!upload&&!['INPUT','TEXTAREA','VIDEO'].includes(e.target.tagName)&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();step(e.key==='ArrowDown'?1:-1)}}}>
   <header className="rc-top"><button type="button" ref={closeButton} aria-label="Cerrar Roller Clips" onClick={hide} disabled={busy}><Spark type="close"/></button><div className="rc-top-identity">{shared&&<RClipSeal compact/>}<div><p className="rc-kicker">{shared?"COMUNIDAD PR":"VISTA PRIVADA"}</p><h2>{shared?"RClips":"Roller Clips"}<span>.</span></h2></div></div>{!upload&&<><button type="button" className="rc-top-saved" aria-label={savedOnly?'Ver todos los clips':'Ver Guardados'} aria-pressed={savedOnly} onClick={()=>{resume.current=0;setSelected(0);resetPosition.current=true;setSavedOnly(v=>!v)}}><Spark type="bookmark"/></button>{canUpload&&<button type="button" className="rc-top-upload" onClick={()=>setUpload(true)}><Spark type="plus"/> Subir</button>}</>}</header>
   {notice&&<p className="rc-notice" role="status">{notice}<button type="button" onClick={()=>setNotice('')} aria-label="Cerrar aviso"><Spark type="close"/></button></p>}
   {batch?<BatchClipUpload onClose={hide} busy={busy} setBusy={setBusy}/>:upload?<ClipUpload onStored={stored} onCancel={closeUpload} busy={busy} setBusy={setBusy} shared={shared} official={official} author={author}/>:loading?<div className="rc-empty" role="status">Buscando tus clips…</div>:error?<div className="rc-empty"><p role="alert">{error}</p><button className="rc-primary" type="button" onClick={()=>refresh()}>Reintentar</button></div>:activeItems.length?<>
    <div className="rc-viewer" ref={rail} tabIndex={0} aria-label="Carrusel vertical de videos" onScroll={syncPosition}>{activeItems.map((clip,index)=><ClipSlide key={clip.id} clip={clip} role={clipWarmRole(index,selected,navigator.connection)} author={author} sound={sound} setSound={setSound} shared={shared} onPatch={patchClip}/>)}</div>
    {discovery&&!savedOnly&&guideMoves<3&&activeItems.length>1&&<div className="rc-swipe-guide" role="note"><span aria-hidden="true"><Spark type="up"/><Spark type="up"/></span><strong>Deslizá hacia arriba</strong><small>Siguiente video</small></div>}
    {discovery&&pageError&&<button className="rc-page-retry" type="button" onClick={more}>Cargar más videos ↻</button>}{discovery&&pageBusy&&<span className="rc-page-retry" role="status">Cargando más…</span>}{activeItems.length>1&&<nav className="rc-pager" aria-label="Cambiar de video"><button type="button" aria-label="Clip anterior" onClick={()=>step(-1)} disabled={selected===0}><Spark type="up"/></button><span aria-live="polite" aria-label={discovery?"Video "+(selected+1):undefined}>{discovery?selected+1:(selected+1)+"/"+activeItems.length}</span><button type="button" aria-label="Clip siguiente" onClick={()=>step(1)} disabled={selected>=activeItems.length-1}><Spark type="down"/></button></nav>}
   </>:savedOnly?<div className="rc-empty"><Spark type="bookmark"/><h3>Todavía no guardaste clips.</h3><button type="button" className="rc-primary" onClick={()=>{resume.current=0;setSelected(0);setSavedOnly(false)}}>Ver todos</button></div>:<div className="rc-empty">{shared?<RClipSeal/>:<ClipArtwork/>}<h3>{shared?"El primer RClip empieza acá.":"Tu primer clip privado empieza acá."}</h3><p>{shared?"Los videos publicados para Punta Rollers aparecen acá.":"Probá un video propio. Queda guardado solo para vos."}</p>{canUpload&&<button type="button" className="rc-primary" onClick={()=>setUpload(true)}><Spark type="plus"/> Subí tu clip</button>}{shared&&official&&surface==='feed'&&<button type="button" className="rc-link rc-private-entry" onClick={openPrivateClips}>Ver mis clips de prueba · solo yo</button>}</div>}
  </dialog>}
 </>
}
