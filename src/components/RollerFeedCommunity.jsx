import { SANTA_POST } from './HolidaySnowGlobe'
import ProfileAvatar from './ProfileAvatar'
import CommunityPhoto,{CommunityFullPhoto} from './community/CommunityPhoto'
import {FeedFormatBanner,AnimatedReactions,formatStyle,FORMATS,SOCIAL_REACTIONS} from './community/SocialVisual'
import {SocialVideo} from './community/SocialVideo'
import SocialCommentInput from './community/SocialCommentInput'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import {SocialComposer,SocialTags} from './community/SocialComposer'
import {SocialPostTools,SocialReply,SocialPoll,useSocialPolls,useSocialStatus,useSocialSaved} from './community/PRSocial2'

const SANTA_PHOTO_PREFIX='/storage/v1/object/public/community-media/'
function santaPhotoPath(src){
  let url
  try{url=new URL(src)}catch{return null}
  if(url.origin!=='https://ycgxnzeaihuwlwfwalom.supabase.co'||!url.pathname.startsWith(SANTA_PHOTO_PREFIX))return null
  try{
    const path=decodeURIComponent(url.pathname.slice(SANTA_PHOTO_PREFIX.length))
    return /^(?:[^/]+\/)+[^/]+\.jpe?g$/i.test(path)&&!path.split('/').some(part=>part==='.'||part==='..')&&!path.includes('\\')?path:null
  }catch{return null}
}

function SantaPhotoDownload({src,index}){
  const [status,setStatus]=useState('idle')
  const downloading=useRef(false)
  const path=santaPhotoPath(src)
  if(!path)return null
  async function download(){
    if(downloading.current)return
    downloading.current=true
    setStatus('loading')
    let objectUrl
    try{
      const {data,error}=await supabase.storage.from('community-media').download(path)
      if(error||!data?.size)throw new Error('El archivo no está disponible')
      objectUrl=URL.createObjectURL(data)
      const link=document.createElement('a')
      link.href=objectUrl
      link.download='Punta-Rollers-Navidad-2026-'+String(index+1).padStart(2,'0')+'.jpg'
      document.body.appendChild(link)
      try{link.click()}finally{link.remove()}
      setStatus('idle')
    }catch{
      setStatus('error')
    }finally{
      if(objectUrl)setTimeout(()=>URL.revokeObjectURL(objectUrl),30000)
      downloading.current=false
    }
  }
  return <div className="flex flex-col items-end gap-1">
    <button type="button" onClick={download} disabled={status==='loading'} className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#ead096]/50 bg-[#ead096] px-3 py-2 text-xs font-bold text-[#17283e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-60">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
      <span>{status==='loading'?'Descargando…':'Descargar foto'}</span>
    </button>
    {status==='error'&&<p role="status" className="max-w-40 text-right text-[11px] text-amber-100">No se pudo descargar. Probá de nuevo.</p>}
  </div>
}

function OfficialHeader({post,gold=false}){return <div className="flex items-center gap-3"><div className={"grid h-11 w-11 shrink-0 place-items-center rounded-full border p-1.5 "+(gold?"border-[#D4B477]/50 bg-[#3a2b16]":"border-cyan-300/40 bg-[#0b202b]")}><img src="/logo.png" alt="" className="h-full w-full object-contain"/></div><div className="min-w-0"><div className={"flex items-center gap-1.5 "+(gold?"text-[#E7C88C]":"text-[#67E8F9]")}><span className="text-[15px] font-black">Punta Rollers</span><svg role="img" aria-label="Cuenta oficial" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="m12 1 3 2.4 3.8.1 1.1 3.6 2.9 2.5-1.2 3.6.2 3.8-3.6 1.3-2.4 3-3.8-.9-3.8.9-2.4-3-3.6-1.3.2-3.8L1.2 9.6l2.9-2.5 1.1-3.6L9 3.4Z"/><path d="m7.6 12 3 3 5.8-6" fill="none" stroke="#09202b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></div><p className="text-[10px] text-white/45">Publicación oficial · {new Date(post.created_at).toLocaleString('es-UY')}</p></div></div>}
function OfficialRecognition({official}){const people=official.participants||[];return <div className="mt-4 rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-[#142631] to-[#10151d] p-3.5"><div className="flex items-center gap-3">{official.badge_image&&<img src={official.badge_image} alt="Insignia de la rodada solidaria" className="h-[70px] w-[70px] shrink-0 object-contain"/>}<div className="min-w-0"><p className="text-[9px] font-black tracking-[.18em] text-cyan-200">RECONOCIMIENTO PR</p><p className="mt-1 text-sm font-black text-white">{official.badge_title}</p><p className="mt-1 text-xs text-white/60">{official.count} integrantes reconocidos</p></div></div>{people.length>0&&<div className="mt-3 flex flex-wrap gap-1.5" aria-label="Participantes reconocidos">{people.map(p=>{const name=[p.nombre,p.apellido].filter(Boolean).join(' ');return <Link key={p.id} to={'/app/comunidad/perfil/'+p.id} aria-label={name} title={name} className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border border-cyan-300/35 bg-[#18313c] text-[10px] font-black text-cyan-100">{p.foto?<img src={p.foto} alt={name} loading="lazy" className="h-full w-full object-cover" onError={e=>{e.currentTarget.style.display='none';e.currentTarget.parentElement.dataset.fallback='true'}}/>:name.split(' ').map(x=>x[0]).slice(0,2).join('')}</Link>})}</div>}{people.length<official.count&&<p className="mt-2 text-[10px] text-white/45">Se muestran los perfiles según sus permisos de privacidad.</p>}</div>}

const OPTIONS = [['heart','❤️'],['fire','🔥'],['skate','🛼'],['clap','👏']]

export function ConversometroBanner(){
  return <Link to="/app/conversometro" state={{fromRollerFeed:true}} className="rf-cm-banner" aria-label="Abrir el Conversómetro PR">
    <div className="rf-cm-art" aria-hidden="true">
      <span className="rf-cm-bubble rf-cm-bubble-a">💬</span>
      <span className="rf-cm-bubble rf-cm-bubble-b">…</span>
      <span className="rf-cm-bubble rf-cm-bubble-c">JA!</span>
      <div className="rf-cm-meter"><i/><i/><i/><i/><i/></div>
    </div>
    <div className="rf-cm-copy">
      <p className="rf-cm-kicker">PR · EL LABORATORIO DEL BLA BLA BLA</p>
      <h3>Conversómetro<span>.</span></h3>
      <p className="rf-cm-desc">¿Quién patina más… y quién habla más? 😂</p>
      <span className="rf-cm-cta">Ver el ranking de conversadores <span aria-hidden="true">→</span></span>
    </div>
  </Link>
}
const DECEMBER_ANNOUNCEMENT='b8ac2026-1201-4a11-9c01-5f6d073bd301'
const DECEMBER_ARCHIVED=new Set(['f1dcc6fb-596b-4a35-bf85-e6718ba8dabc','5dab45cb-6b3e-45ce-b6d3-100ec0ec4953','6fc7e455-8856-4f25-a5e4-e114ea81bf36'])
const DECEMBER_GOLD_CARD='rf-season-motion rf-gold-announcement relative isolate overflow-hidden rounded-[26px] border border-[#D4B477]/50 shadow-xl'
const DECEMBER_RESULTS=[
  {icon:'🎄',title:'Rolleada navideña',place:'Skatepark de Piriápolis',detail:'Frente a la Terminal de Ómnibus · Miércoles 23 de diciembre · 19:30 h',description:'Punta Rollers × Piria Rollers. ¡Nos encontramos para celebrar la Navidad sobre ruedas!',christmas:true},
  {icon:'✨',title:'Rolleada de Año Nuevo',place:'A confirmar',description:'Próximamente anunciaremos fecha, horario y lugar.'},
  {icon:'🥂',title:'Fiesta de fin de año',place:'Enero 2027',detail:'En salón · Sin vestimenta de gala',description:'Tal como eligió la mayoría.'},
]
function RollerFeedParticipantAvatar({person}) {
  const name=[person.nombre,person.apellido].filter(Boolean).join(' ').trim()||'Asistente PR'
  const photo=typeof person.foto==='string'?person.foto:''
  const [failed,setFailed]=useState(false)
  useEffect(()=>setFailed(false),[photo])
  const initials=name.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()
  return <span role="img" aria-label={name} title={name} className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-emerald-300/45 bg-[#23483f] text-xs font-black text-emerald-100">{photo&&!failed?<img src={photo} alt="" loading="lazy" onError={()=>setFailed(true)} className="h-full w-full object-cover"/>:initials}</span>
}
function ChristmasRSVP({preview=false,compact=false}){
  const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const generation=useRef(0),saving=useRef(false)
  async function load(answer=null,showAvatar=null){
    if(preview||saving.current)return
    const current=++generation.current
    if(answer!==null||showAvatar!==null){saving.current=true;setBusy(true)}
    setError('')
    try{
      const result=await supabase.rpc('pr_christmas_2026_rsvp_event',{p_attending:answer,p_show_avatar:showAvatar})
      if(result.error)throw result.error
      if(current===generation.current)setData(result.data)
    }catch{if(current===generation.current)setError('No pudimos actualizar las confirmaciones. Intentá nuevamente.')}
    finally{if(answer!==null||showAvatar!==null){saving.current=false;setBusy(false)}}
  }
  useEffect(()=>{
    if(preview)return
    load()
    const refresh=()=>{if(document.visibilityState==='visible')load()}
    const timer=window.setInterval(refresh,30000)
    window.addEventListener('focus',refresh)
    document.addEventListener('visibilitychange',refresh)
    return()=>{generation.current++;window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
  },[preview])
  const people=data?.people||[],count=data?.count,anonymousCount=Math.max(0,Number(count||0)-people.length)
  if(compact)return <div className="mt-3 border-t border-emerald-200/15 pt-3"><div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0 flex-1"><div className="flex items-center -space-x-2" aria-label="Asistentes confirmados">{people.slice(0,6).map(p=><Link key={p.id} to={'/app/comunidad/perfil/'+encodeURIComponent(p.id)} className="relative rounded-full focus-visible:outline focus-visible:outline-emerald-200"><RollerFeedParticipantAvatar person={p}/></Link>)}{Number(count)>Math.min(6,people.length)&&<span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-[#15352b] bg-emerald-900 text-[10px] font-black text-emerald-100">+{Number(count)-Math.min(6,people.length)}</span>}</div><p aria-live="polite" className="mt-1.5 text-[10px] font-bold text-emerald-100/75">{data?count+' '+(Number(count)===1?'confirmado':'confirmados'):'Cargando confirmaciones…'}</p></div><button type="button" aria-pressed={Boolean(data?.attending)} disabled={!data?.open||busy||Boolean(error)} onClick={()=>data.attending?load(false):load(true,data.can_share_avatar?true:null)} className={'min-h-11 shrink-0 rounded-xl border px-4 py-2.5 text-xs font-black disabled:opacity-50 '+(data?.attending?'border-emerald-300/45 bg-emerald-300/10 text-emerald-100':'border-emerald-300 bg-emerald-300 text-[#08231d]')}>{busy?'Guardando…':data?.attending?'✓ Asistiré · Cancelar':data&&!data.open?'Cerrado':'Asistir'}</button></div>{data?.open&&data?.can_share_avatar&&!data.attending&&<p className="mt-1 text-[10px] text-white/50">Al confirmar, tu foto se suma al evento.</p>}{error&&<p role="alert" className="mt-2 text-xs text-amber-200">{error} <button onClick={()=>load()} className="underline">Reintentar</button></p>}</div>
  return <div className="mt-4 w-full rounded-2xl border border-emerald-300/20 bg-[#08231d]/80 p-3 text-center sm:p-4">
    <p className="text-[10px] font-black uppercase tracking-[.16em] text-emerald-200">¿Te sumás?</p>
    {preview?<p className="mt-2 text-xs text-white/60">Las confirmaciones se habilitan el 1 de diciembre.</p>:<>
      {data&&<p aria-live="polite" className="mt-2 text-sm font-bold text-white">{count===0?'Sé el primero en sumarte':count+' '+(count===1?'persona confirmó':'personas confirmaron')+' que asistirán'}</p>}
      {Number(count)>0&&<div className="mt-3 flex flex-wrap items-start justify-center gap-x-2 gap-y-3" aria-label="Asistentes confirmados">{people.map(p=><Link key={p.id} to={'/app/comunidad/perfil/'+encodeURIComponent(p.id)} className="flex w-[76px] min-w-0 flex-col items-center gap-1.5 rounded-lg px-0.5 py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-200" aria-label={'Ver perfil de '+([p.nombre,p.apellido].filter(Boolean).join(' ')||'Asistente PR')}><RollerFeedParticipantAvatar person={p}/><span data-rf-attendee-name className="w-full break-words text-center text-[11px] font-bold leading-[1.25] text-emerald-50">{[p.nombre,p.apellido].filter(Boolean).join(' ')||'Asistente PR'}</span></Link>)}{Array.from({length:anonymousCount},(_,i)=><span key={'guest-'+i} role="img" aria-label="Asistente confirmado" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-emerald-300/35 bg-[#23483f] text-emerald-100/80"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/></svg></span>)}</div>}
      {data?.open&&data?.can_share_avatar&&!data.attending&&<p className="mt-2 text-[11px] leading-4 text-white/60">Al confirmar, tu foto se suma a los asistentes en RollerFeed.</p>}
      <button type="button" aria-pressed={Boolean(data?.attending)} disabled={!data?.open||busy||Boolean(error)} onClick={()=>data.attending?load(false):load(true,data.can_share_avatar?true:null)} className={'mt-4 w-full rounded-xl border px-3 py-3 text-sm font-black transition active:scale-[.98] disabled:opacity-50 '+(data?.attending?'border-emerald-300/50 bg-emerald-300/10 text-emerald-200':'border-emerald-300 bg-emerald-300 text-[#08231d]')}>{busy?'Guardando…':data?.attending?'✓ Asistiré · Cancelar':data&&!data.open?'Confirmaciones cerradas':'Asistir'}</button>
      {!data&&!error&&<p role="status" className="mt-2 text-[11px] text-white/50">Cargando confirmaciones…</p>}
      {error&&<div role="alert" className="mt-2 text-xs text-amber-200">{error} <button type="button" onClick={()=>load()} className="font-bold underline">Reintentar</button></div>}

    </>}
  </div>
}
export function PiriapolisChristmasEvent(){
  return <section aria-label="Rolleada navideña en Piriápolis" className="rounded-[22px] border border-emerald-300/25 bg-gradient-to-br from-[#14392e] to-[#171d1b] p-3.5 sm:p-4"><div className="flex items-center gap-3"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-emerald-200/20 bg-emerald-300/10 text-2xl" aria-hidden="true">🎄</div><div className="min-w-0"><p className="text-[9px] font-black tracking-[.16em] text-emerald-200">PUNTA ROLLERS × PIRIA ROLLERS</p><h2 className="mt-1 text-lg font-black leading-tight text-white">Rolleada navideña</h2><p className="mt-1 text-xs font-semibold text-emerald-50/80">Miércoles 23/12 · 19:30 h</p><p className="mt-0.5 text-[11px] text-white/65">Skatepark de Piriápolis · frente a la Terminal</p></div></div><ChristmasRSVP compact/></section>
}
function DecemberResultsEditorial({post,preview=false}){
  return <div className="rf-results-editorial">
    <div className="rf-results-kicker"><span aria-hidden="true">✦</span> Punta Rollers · Comunicado oficial <span aria-hidden="true">✦</span></div>
    <div className="rf-results-account"><OfficialHeader post={post} gold/></div>
    <header className="rf-results-heading">
      <h2 className="font-display"><span>Resultados de</span><span>las votaciones</span></h2>
      <p>¡Gracias por ser parte de las decisiones de Punta Rollers!</p>
      <p>En base a sus votos, confirmamos lo siguiente:</p>
    </header>
    <div className="rf-results-grid">
      {DECEMBER_RESULTS.map((item,index)=><section key={item.title} className="rf-results-event" style={item.christmas?{gridColumn:"1 / -1",background:"linear-gradient(150deg,#17382c,#171b15 65%,#38241b)",padding:"18px",borderColor:"rgba(167,243,208,.28)"}:undefined}>
        <span className="rf-results-index" aria-hidden="true">0{index+1}</span>
        <span className="rf-results-icon" aria-hidden="true">{item.icon}</span>
        {item.christmas&&<p className="mb-2 text-[10px] font-black uppercase tracking-[.16em] text-emerald-200">Evento confirmado</p>}
        <h3 className="font-display">{item.title}</h3>
        <p className="rf-results-place font-display">{item.place}</p>
        {item.detail&&<p className="rf-results-detail">{item.detail}</p>}
        <p className="rf-results-description">{item.description}</p>
        {item.christmas&&<ChristmasRSVP preview={preview}/>}
      </section>)}
    </div>
    <footer className="rf-results-footer">
      <p>Próximamente anunciaremos los detalles pendientes de los demás encuentros.</p>
      <strong>¡Nos esperan muchos momentos juntos sobre ruedas!</strong>
    </footer>
    {preview&&<p className="rf-results-preview">Vista privada · Publicación programada para el 1 de diciembre.</p>}
  </div>
}
function PostPhotoRail({media,onOpen}){
  const rail=useRef(null),[at,setAt]=useState(0)
  const multiple=media.length>1
  function select(index){
    const node=rail.current
    if(!node)return
    const next=Math.max(0,Math.min(media.length-1,index))
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    node.scrollTo({left:node.clientWidth*next,behavior:reduced?'auto':'smooth'})
    setAt(next)
  }
  return <div className="rf27-photo-rail" role={multiple?'region':undefined} aria-label={multiple?'Carrusel de fotos de la publicación':undefined}>
    <div className="rf27-photo-slides" ref={rail} onScroll={e=>{const n=e.currentTarget;if(n.clientWidth)setAt(Math.min(media.length-1,Math.round(n.scrollLeft/n.clientWidth)))}}>
      {media.map((item,index)=><button key={item.id||item.url||index} type="button" className="rf27-photo-thumb" aria-label={'Ampliar foto '+(index+1)+' de '+media.length} onClick={()=>onOpen(index)}><CommunityPhoto src={item.url}/></button>)}
    </div>
    {multiple&&<div className="rf27-photo-controls"><button type="button" aria-label="Foto anterior" disabled={at===0} onClick={()=>select(at-1)}>‹</button><span role="status">{at+1}/{media.length}</span><button type="button" aria-label="Foto siguiente" disabled={at===media.length-1} onClick={()=>select(at+1)}>›</button></div>}
    {!multiple&&<span className="rf27-photo-open" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7"/></svg></span>}
  </div>
}
function PostReactors({reactions,profiles}){
 if(!reactions.length)return null
 const ids=[...new Set(reactions.map(r=>r.profile_id).filter(Boolean))]
 const groups=[...new Set(reactions.map(r=>r.reaction))].map(key=>[key,reactions.filter(r=>r.reaction===key)])
 return <details className="rf27-reactors">
  <summary aria-label="Ver quiénes reaccionaron"><span className="rf27-reactors-faces">{ids.slice(0,3).map(id=><RollerFeedParticipantAvatar key={id} person={profiles[id]||{}}/>)}</span><span>{reactions.length} {reactions.length===1?'reacción':'reacciones'}</span><span aria-hidden="true">⌄</span></summary>
  <div className="rf27-reactors-groups">{groups.map(([key,people])=>{const icon=SOCIAL_REACTIONS.find(row=>row[0]===key);return <section key={key} aria-label={icon?.[2]||'Reacción'}><p>{icon?.[1]||'✦'} {icon?.[2]||'Reacción'} <span>· {people.length}</span></p><ul>{people.map((person,i)=>{const profile=profiles[person.profile_id]||{};return <li key={person.profile_id||i}><RollerFeedParticipantAvatar person={profile}/><span>{[profile.nombre,profile.apellido].filter(Boolean).join(' ')||'Integrante PR'}</span></li>})}</ul></section>})}</div>
 </details>
}
export default function RollerFeedCommunity({ initialPosts = [], albums = [], showConversometro = false, cleanDecember=false, onlyAnnouncement=false, summer=false, summerInsert=null, summerSecondInsert=null, summerClipsAction=null }) {
  const location=useLocation()
  const targetId=useRef(new URLSearchParams(location.search).get('socialPost'))
  const [targetUnavailable,setTargetUnavailable]=useState(false)
  const socialStatus=useSocialStatus(),saved=useSocialSaved(socialStatus),polls=useSocialPolls(socialStatus)
  const [onlySaved,setOnlySaved]=useState(false)
  const [onlyOfficial,setOnlyOfficial]=useState(false)
  const [formatFilter,setFormatFilter]=useState('all')
  const [posts,setPosts] = useState(initialPosts)
  // RollerFeed displays the existing member-facing identity, not the private Comunidad profile.
  const [interactionProfiles,setInteractionProfiles]=useState({})
  const interactionIdsKey=JSON.stringify([...new Set(posts.flatMap(p=>[...(Array.isArray(p.reactions)?p.reactions:[]),...(Array.isArray(p.comments)?p.comments:[])].map(r=>r.profile_id).filter(Boolean)))].sort())
  useEffect(()=>{let active=true;const ids=JSON.parse(interactionIdsKey);async function loadInteractionProfiles(){if(!ids.length){if(active)setInteractionProfiles({});return}const batches=[];for(let i=0;i<ids.length;i+=100)batches.push(supabase.from('profiles_feed').select('id,nombre,apellido,foto').in('id',ids.slice(i,i+100)));try{const results=await Promise.all(batches);if(results.some(r=>r.error))throw Error('No se pudieron cargar los avatares');if(active)setInteractionProfiles(Object.fromEntries(results.flatMap(r=>r.data||[]).map(p=>[p.id,p])))}catch{if(active)setInteractionProfiles({})}}loadInteractionProfiles();return()=>{active=false}},[interactionIdsKey])
  const [loaded,setLoaded]=useState(initialPosts.length>0)
  const [drafts,setDrafts] = useState({})
  const [busy,setBusy] = useState('')
  const [error,setError] = useState('')
  const [expanded,setExpanded] = useState(null)
  const [openAlbums,setOpenAlbums] = useState([])
  const [viewer,setViewer] = useState(null)
  const viewerOpen=Boolean(viewer)
  const viewerClose=useRef(null)
  useEffect(()=>{
    if(!summer||!viewerOpen)return
    const previous=document.activeElement,overflow=document.body.style.overflow
    document.body.style.overflow='hidden'
    viewerClose.current?.focus()
    function keydown(event){
      if(event.key==='Escape'){event.preventDefault();setViewer(null)}
      if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
        event.preventDefault()
        const direction=event.key==='ArrowLeft'?-1:1
        setViewer(value=>value?{...value,index:Math.max(0,Math.min(value.album.photos.length-1,value.index+direction))}:value)
      }
    }
    document.addEventListener('keydown',keydown)
    return()=>{document.removeEventListener('keydown',keydown);document.body.style.overflow=overflow;previous?.focus?.({preventScroll:true})}
  },[summer,viewerOpen])
  const [visibleCount,setVisibleCount] = useState(()=>new URLSearchParams(window.location.search).has('socialPost')?100:12)
  const refreshAgain = useRef(false)
  const refreshing = useRef(null)
  function refresh() {
    if(refreshing.current){refreshAgain.current=true;return refreshing.current}
    const task=async()=>{
      do {
        refreshAgain.current=false
        try{
          const {data,error:loadError}=await supabase.rpc('pr_rclips_rollerfeed')
          if(loadError)setError(previous=>previous||'No se pudieron actualizar las publicaciones. Intentá de nuevo.')
          else{const next=Array.isArray(data)?data:[];const id=onlyAnnouncement?DECEMBER_ANNOUNCEMENT:targetId.current;if(id&&!next.some(p=>p.id===id)){const {data:target,error:targetError}=await supabase.rpc('community_social_post',{p_post_id:id});if(targetError)throw targetError;if(onlyAnnouncement||targetId.current===id){if(Array.isArray(target)&&target.length)next.push(target[0]);setTargetUnavailable(!target?.length)}}else setTargetUnavailable(false);setPosts(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);setError('')}
        }catch{setError('No se pudieron actualizar las publicaciones. Intentá de nuevo.')}
        setLoaded(true)
      }while(refreshAgain.current)
    }
    refreshing.current=task().finally(()=>{refreshing.current=null})
    return refreshing.current
  }
  useEffect(()=>{refresh();const timer=setInterval(()=>{if(document.visibilityState==='visible')refresh()},60000);const onFocus=()=>refresh();const onVisibility=()=>{if(document.visibilityState==='visible')refresh()};window.addEventListener('focus',onFocus);window.addEventListener('pr-social-published',onFocus);document.addEventListener('visibilitychange',onVisibility);return()=>{clearInterval(timer);window.removeEventListener('focus',onFocus);window.removeEventListener('pr-social-published',onFocus);document.removeEventListener('visibilitychange',onVisibility)}},[])
  useEffect(()=>{if(socialStatus?.enabled)refresh()},[socialStatus?.enabled,socialStatus?.preview])
  async function react(post,key) {
    if(busy)throw Error('Ya hay una reacción en proceso.')
    setBusy(post.id);setError('')
    try{
      const {error:actionError}=socialStatus?.enabled&&!socialStatus.preview?await supabase.rpc("pr_social_react",{p_post:post.id,p_reaction:key}):await supabase.rpc("community_toggle_reaction",{p_post_id:post.id,p_reaction:key})
      if(actionError)throw actionError
      await refresh()
    }catch(e){setError('No se pudo guardar tu reacción: '+(e.message||'Revisá tu conexión.'));throw e}
    finally{setBusy('')}
  }
  async function comment(post) {
    const body=(drafts[post.id]||'').trim()
    if(!body||busy)return
    setBusy(post.id);setError('')
    const {error:actionError}=await supabase.rpc('community_add_comment',{p_post_id:post.id,p_body:body})
    if(actionError)setError('No se pudo publicar tu comentario: '+actionError.message)
    else {setDrafts(old=>({...old,[post.id]:''}));await refresh()}
    setBusy('')
  }
  const [scrollPost,setScrollPost]=useState(()=>new URLSearchParams(window.location.search).get('socialPost'))
  useEffect(()=>{const open=e=>{targetId.current=e.detail;setOnlyOfficial(false);setOnlySaved(false);setFormatFilter('all');setVisibleCount(100);setScrollPost(e.detail);refresh()};window.addEventListener('pr-social2-scroll-post',open);return()=>window.removeEventListener('pr-social2-scroll-post',open)},[])
  useEffect(()=>{const id=new URLSearchParams(location.search).get('socialPost');if(id){targetId.current=id;setOnlyOfficial(false);setOnlySaved(false);setFormatFilter('all');setVisibleCount(100);setScrollPost(id);refresh()}},[location.search])
  useEffect(()=>{if(!scrollPost)return;const el=document.getElementById('social-post-'+scrollPost);if(el){el.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});setScrollPost(null);const url=new URL(window.location.href);if(url.searchParams.has('socialPost')){url.searchParams.delete('socialPost');window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash)}}},[scrollPost,visibleCount,posts,onlySaved,formatFilter])
  const previewAnnouncement=onlyAnnouncement&&socialStatus?.admin===true&&socialStatus?.preview===true&&!posts.some(p=>p.id===DECEMBER_ANNOUNCEMENT)
  const filteredPosts=posts.filter(p=>p?.id&&(onlyAnnouncement?p.id===DECEMBER_ANNOUNCEMENT:(!cleanDecember||(p.id!==DECEMBER_ANNOUNCEMENT&&(!DECEMBER_ARCHIVED.has(p.id)||p.id===scrollPost||p.id===targetId.current))))&&(!summer||!onlyOfficial||Boolean(p.official)||p.id===DECEMBER_ANNOUNCEMENT)&&(!onlySaved||!socialStatus?.enabled||saved.includes(p.id)))
  const allEntries=[...filteredPosts.map(p=>({kind:'post',created_at:p.created_at,item:p})),...albums.filter(a=>!onlyAnnouncement&&(!summer||!onlyOfficial)&&a?.id&&(!onlySaved||!socialStatus?.enabled)).map(a=>({kind:'album',created_at:a.created_at,item:a}))].sort((a,b)=>Date.parse(b.created_at||0)-Date.parse(a.created_at||0))
  const latest=allEntries.filter(e=>!socialStatus?.enabled||formatFilter==='all'||(e.kind==='album'?'album':e.item.social_kind||'post')===formatFilter)
  function selectFilter(key){setFormatFilter(key);setVisibleCount(12)}
  const inlineSummerExtras=summer&&!onlyOfficial&&!onlySaved&&formatFilter==='all'
  const shownCount=Math.min(latest.length,visibleCount)
  return <section id={onlyAnnouncement?"rollerfeed-votaciones":"rollerfeed-comunidad"} className={"scroll-mt-36 space-y-3"+(summer?" rf27-stream":"")}>
    {previewAnnouncement&&<article className={DECEMBER_GOLD_CARD}><DecemberResultsEditorial post={{created_at:"2026-12-01T03:00:00Z"}} preview/><div className="rf-results-interactions"><AnimatedReactions post={{id:DECEMBER_ANNOUNCEMENT,reactions:[],my_reaction:null}} preview onReact={()=>{}}/></div></article>}
    {summer&&<div className="rf27-filter" role="group" aria-label="Vista de publicaciones"><button type="button" aria-pressed={!onlyOfficial&&!onlySaved} onClick={()=>{setOnlyOfficial(false);setOnlySaved(false);selectFilter('all')}}>Todo</button>{summerClipsAction}<button type="button" aria-pressed={onlyOfficial} onClick={()=>{setOnlyOfficial(true);setOnlySaved(false);selectFilter('all')}}>Oficial</button>{socialStatus?.enabled&&<button type="button" aria-pressed={onlySaved} onClick={()=>{setOnlyOfficial(false);setOnlySaved(true);selectFilter('all')}}>Guardadas</button>}<button type="button" className="rf27-refresh" aria-label="Actualizar publicaciones" onClick={()=>refresh()}>↻</button></div>}
    {!onlyAnnouncement&&!summer&&<>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-[10px] font-black uppercase tracking-[.2em] text-[#FF6694]">ROLLERFEED · PR SOCIAL</p><h2 className="mt-1 font-display text-[30px] text-white">Publicaciones<span className="text-[#FF0055]">.</span></h2><p className="mt-1 text-xs text-white/45">{socialStatus?.enabled?"Lo último de tu gente.":"Compartí, reaccioná y comentá sin salir del feed."}</p></div>{socialStatus?.enabled&&<button type="button" aria-label="Actualizar publicaciones" title="Actualizar publicaciones" onClick={()=>refresh()} className="self-end rounded-full border border-white/10 bg-white/5 p-2.5 text-white/70"><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 11a8 8 0 0 0-14-5L3 9m0-5v5h5M4 13a8 8 0 0 0 14 5l3-3m0 5v-5h-5"/></svg></button>}</div>
    {!socialStatus?.enabled&&<SocialComposer compact onPublished={refresh}/>}{socialStatus?.enabled&&<div className="flex gap-2"><button type="button" onClick={()=>setOnlySaved(false)} className={'rounded-xl px-3 py-2 text-xs font-bold '+(!onlySaved?'bg-rose-500 text-white':'bg-white/5 text-white/65')}>Todas</button><button type="button" onClick={()=>setOnlySaved(true)} className={'rounded-xl px-3 py-2 text-xs font-bold '+(onlySaved?'bg-rose-500 text-white':'bg-white/5 text-white/65')}>Guardadas · {saved.length}</button></div>}
    {socialStatus?.enabled&&<div className="flex gap-2 overflow-x-auto pb-2" aria-label="Filtrar publicaciones">{['all','post','daily','class','poll','video','album'].map(key=><button key={key} type="button" aria-pressed={formatFilter===key} onClick={()=>selectFilter(key)} style={{color:formatFilter===key?(FORMATS[key]?.color||'#ff719e'):undefined}} className={'shrink-0 rounded-full border px-3 py-2 text-xs font-bold '+(formatFilter===key?'border-current bg-white/10':'border-white/10 text-white/65')}>{key==='all'?'Todo':FORMATS[key].icon+' '+FORMATS[key].label}</button>)}</div>}
    </>}
    {!onlyAnnouncement&&targetUnavailable&&<p role="status" className="rounded-xl border border-white/15 p-3 text-xs text-white/65">Esta publicación ya no está disponible o no tenés permiso para verla.</p>}
    {error&&<div role="alert" className="flex items-center justify-between gap-2 rounded-xl border border-red-400/30 p-3 text-xs text-red-200"><span>{error}</span><button type="button" onClick={()=>refresh()} className="shrink-0 rounded-lg border border-red-300/25 px-2 py-2 font-bold">Reintentar</button></div>}
    {!previewAnnouncement&&!loaded&&!latest.length&&!error&&<div role="status" aria-label="Cargando publicaciones" className="rounded-[20px] border border-white/10 bg-white/[.03] p-4"><div className="flex items-center gap-3"><div className="h-10 w-10 rounded-full bg-white/10 motion-safe:animate-pulse"/><div className="flex-1 space-y-2"><div className="h-3 w-28 rounded bg-white/10 motion-safe:animate-pulse"/><div className="h-2 w-16 rounded bg-white/5"/></div></div><div className="mt-4 aspect-[16/7] rounded-xl bg-white/5 motion-safe:animate-pulse"/></div>}
    {!onlyAnnouncement&&loaded&&!latest.length&&!error&&<p className="rounded-2xl border border-white/10 p-5 text-center text-xs text-white/50">{onlySaved?'Todavía no tenés publicaciones guardadas de este formato.':formatFilter!=='all'?'Todavía no hay publicaciones de este formato.':'Todavía no hay publicaciones para mostrar.'}{socialStatus?.enabled&&formatFilter!=='all'&&<button type="button" className="mx-auto mt-3 block text-rose-200 font-bold" onClick={()=>selectFilter('all')}>Ver todos los formatos</button>}</p>}
    {!previewAnnouncement&&latest.slice(0,visibleCount).map((entry,index)=>{
      if(entry.kind==='album') { const album=entry.item; const photos=album.photos||[]; const opened=openAlbums.includes(album.id); return <article key={'album-'+album.id} className={summer?"rf27-album overflow-hidden rounded-[26px] border shadow-lg":"overflow-hidden rounded-[26px] border border-orange-400/30 bg-[#161017] shadow-lg"}><div className="p-4"><p className="text-[10px] font-black uppercase tracking-widest text-orange-300">🛼 Álbum · {album.owner_name||'Punta Rollers'}</p><h3 className="mt-1 text-lg font-black text-white">{album.title}</h3><p className="mt-1 text-xs text-white/60">{photos.length} fotos · {album.created_at?new Date(album.created_at).toLocaleString('es-UY'):''}</p></div><div className="grid grid-cols-3 gap-1">{(opened?photos:photos.slice(0,3)).map((photo,index)=><button key={photo.id} type="button" onClick={()=>setViewer({album,index})} className="aspect-square overflow-hidden bg-black/30"><CommunityPhoto src={photo.url}/></button>)}</div>{photos.length>3&&<button type="button" onClick={()=>setOpenAlbums(ids=>opened?ids.filter(id=>id!==album.id):[...ids,album.id])} className="w-full border-t border-white/10 px-4 py-3 text-center text-sm font-bold text-orange-200">{opened?'Mostrar menos fotos ↑':'Ver las '+photos.length+' fotos acá ↓'}</button>}</article> }
      const post=entry.item;
      const gold=post.id===DECEMBER_ANNOUNCEMENT,official=Boolean(post.official)||gold;
      const name=[post.author?.nombre,post.author?.apellido].filter(Boolean).join(' ')||'Integrante PR'
      const reactions=Array.isArray(post.reactions)?post.reactions:[]
      const comments=Array.isArray(post.comments)?post.comments:[]
      const media=Array.isArray(post.media)?post.media:[]
      const author=gold?null:official?<OfficialHeader post={post}/>:<Link to={(post.author?.id||post.author_id)?'/app/comunidad/perfil/'+(post.author?.id||post.author_id):'/app/comunidad'} className={summer?"rf27-post-author flex items-center gap-3":"flex items-center gap-3"}><ProfileAvatar profile={{...post.author,id:post.author?.id||post.author_id}} className={summer?"rf27-author-photo h-12 w-12":"h-10 w-10"} badge={false}/><div className="min-w-0"><p className="text-sm font-black text-white">{name}</p><p className="text-[10px] text-white/40">{post.created_at?(summer?new Date(post.created_at).toLocaleDateString('es-UY',{day:'numeric',month:'short',year:'numeric',timeZone:'America/Montevideo'}):new Date(post.created_at).toLocaleString('es-UY')):''}</p></div></Link>
      const caption=<>{!gold&&post.body&&<p className={summer?"rf27-post-body whitespace-pre-wrap break-words":"mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-white/80"}>{post.body}</p>}{post.official&&<OfficialRecognition official={post.official}/>}<SocialTags post={post} onChange={refresh}/><SocialPoll poll={polls.find(p=>p.post_id===post.id)} status={socialStatus}/></>
      const tools=<SocialPostTools post={post} status={socialStatus} saved={saved.includes(post.id)} onChange={refresh} compact={summer}/>
      const reactionControls=socialStatus?.enabled?<AnimatedReactions post={post} preview={socialStatus.preview} disabled={Boolean(busy)} onReact={key=>react(post,key)}/>: <div className="flex flex-wrap gap-2">{OPTIONS.map(([key,emoji])=><button key={key} type="button" disabled={Boolean(busy)} onClick={()=>react(post,key).catch(()=>{})} aria-pressed={post.my_reaction===key} aria-label={summer?(({heart:"Me encanta",fire:"Fuego",skate:"Sobre ruedas",clap:"Aplausos"}[key])+", "+reactions.filter(r=>r.reaction===key).length):undefined} className={(summer?"rf27-reaction ":"")+"rounded-full border px-3 py-2 text-xs text-white disabled:opacity-40 "+(post.my_reaction===key?"border-[#FF6694] bg-[#FF0055]/30":"border-[#FF0055]/25 bg-[#FF0055]/[.06]")}>{emoji} {reactions.filter(r=>r.reaction===key).length||0}</button>)}</div>
      const commentsThread=<>        {comments.length>0&&<div className={summer?"rf27-comment-thread space-y-2":"space-y-2"}>{(expanded===post.id?comments:comments.slice(-2)).map(c=><div key={c.id} className={(summer?"rf27-comment-item ":"")+"rounded-xl bg-white/[.035] px-3 py-2 text-[11px] text-white/65 "+(c.parent_comment_id?"ml-5 border-l border-rose-300/20":"")}><div className="flex items-start gap-2"><RollerFeedParticipantAvatar person={interactionProfiles[c.profile_id]||{nombre:c.nombre||c.name||c.author_name}}/><div className="min-w-0 flex-1 break-words"><strong className="text-white/85">{[interactionProfiles[c.profile_id]?.nombre,interactionProfiles[c.profile_id]?.apellido].filter(Boolean).join(' ')||c.nombre||c.name||c.author_name||'Alumno'}: </strong>{c.body}</div></div><SocialReply post={post} comment={c} status={post.official&&socialStatus?.preview?null:socialStatus} onChange={refresh}/></div>)}{comments.length>2&&<button onClick={()=>setExpanded(expanded===post.id?null:post.id)} className="text-[10px] font-bold text-[#FF91B2]">{expanded===post.id?'Mostrar menos':'Ver todos los '+comments.length+' comentarios'}</button>}</div>}
        {socialStatus?.enabled&&!(post.official&&socialStatus.preview)?<SocialCommentInput post={post} status={socialStatus} onChange={refresh} disabled={Boolean(busy)}/>:<form onSubmit={e=>{e.preventDefault();comment(post)}} className="flex gap-2"><input aria-label="Escribí un comentario" maxLength={1000} value={drafts[post.id]||''} onChange={e=>setDrafts(old=>({...old,[post.id]:e.target.value}))} placeholder="Comentá esta publicación…" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-xs text-white outline-none"/><button disabled={Boolean(busy)||!(drafts[post.id]||'').trim()} className={(summer?"rf27-comment-send ":"")+"rounded-xl bg-[#FF0055] px-4 text-sm font-bold text-white disabled:opacity-40"} aria-label="Publicar comentario">↑</button></form>}</>
      if(summer&&!gold)return <article key={post.id} id={"social-post-"+post.id} className="rf27-postCard rf27-post-compact" data-official={official} data-format={post.social_kind||"post"} data-lead={index===0?true:undefined}>
        {official?<div className="rf27-official-mark">PUNTA ROLLERS OFICIAL <span aria-hidden="true">✦</span></div>:socialStatus?.enabled&&post.social_kind&&post.social_kind!=="post"?<FeedFormatBanner post={post}/>:null}
        <div className="rf27-post-top"><div className="rf27-post-byline">{author}{tools}</div></div>
        <div className="rf27-post-with-rail">
          <div className="rf27-post-story">
            {socialStatus?.enabled&&post.video_path&&<SocialVideo path={post.video_path}/>}
            {media.length>0&&<PostPhotoRail media={media} onOpen={index=>setViewer({album:{title:'Fotos de '+name,photos:media},index})}/>}
            <div className="rf27-post-caption">{caption}</div>
          </div>
          <aside className="rf27-side-reactions" aria-label="Reaccionar a la publicación">{socialStatus?.enabled?reactionControls:<AnimatedReactions post={post} basic disabled={Boolean(busy)} onReact={key=>react(post,key)}/>}</aside>
        </div>
        <div className="rf27-post-footer">
          <PostReactors reactions={reactions} profiles={interactionProfiles}/>
          <details className="rf27-post-comments"><summary><span aria-hidden="true">⌁</span>{comments.length?(comments.length+(comments.length===1?' comentario':' comentarios')):'Comentar'}<span aria-hidden="true">⌄</span></summary><div className="rf27-conversation">{commentsThread}</div></details>
        </div>
      </article>
      return <article key={post.id} id={"social-post-"+post.id} data-official={summer?official:undefined} data-format={summer?(post.social_kind||"post"):undefined} data-lead={summer&&index===0?true:undefined} style={!official&&socialStatus?.enabled?formatStyle(post.social_kind):undefined} className={summer?"rf27-postCard relative isolate overflow-hidden rounded-[24px] border "+(socialStatus?.enabled&&!official?"pr-social-card":""):gold?DECEMBER_GOLD_CARD:post.official?"relative isolate overflow-hidden rounded-[26px] border border-cyan-300/35 bg-gradient-to-br from-[#10242d] via-[#111921] to-[#0d0d13] shadow-[0_0_24px_rgba(34,211,238,.10)]":"relative isolate overflow-hidden rounded-[26px] border border-[#FF0055]/35 bg-[linear-gradient(140deg,#1c0b16,#0d0d13_60%)] shadow-[0_0_25px_rgba(255,0,85,.10)] "+(socialStatus?.enabled?"pr-social-card":"")}>
        {gold?null:official?<div className="flex items-center justify-between border-b border-cyan-300/15 bg-cyan-300/[.07] px-4 py-2 text-[10px] font-black tracking-[.19em] text-cyan-200"><span>PR · COMUNICADO OFICIAL</span><span>✦</span></div>:socialStatus?.enabled?<FeedFormatBanner post={post}/>:<div className={summer?"rf27-post-accent":"h-[2px] bg-gradient-to-r from-[#FF0055] via-[#FF7AAB] to-transparent"}/> }
        {gold&&<DecemberResultsEditorial post={post}/>}
        <div className={gold?"px-4":summer?"rf27-post-top":"p-4"}>{summer?<div className="rf27-post-byline">{author}{tools}</div>:<>{author}{caption}{tools}</>}</div>
        {socialStatus?.enabled&&post.video_path&&<SocialVideo path={post.video_path}/>}
        {media.length>0&&<div className={summer?"rf27-post-media "+(media.length===1?"rf27-media-single":"rf27-media-grid"):(post.id===SANTA_POST?'pr-santa-photo-frame':media.length===1?'grid grid-cols-1 gap-1 bg-black/25':'grid grid-cols-2 gap-1 bg-black/25')}>{media.slice(0,4).map((photo,index)=><button key={photo.id||photo.url} type="button" aria-label={summer||post.id===SANTA_POST?"Ampliar foto "+(index+1)+" de "+media.length:undefined} onClick={()=>setViewer({album:{title:'Fotos de '+name,photos:media},index,canDownload:post.id===SANTA_POST})} className={summer?"rf27-photo-button":"relative block aspect-[4/3] min-h-0 overflow-hidden bg-black/30"}><CommunityPhoto src={photo.url}/>{index===3&&media.length>4&&<span className="absolute inset-0 grid place-items-center bg-black/65 text-3xl font-black text-white">+{media.length-4}</span>}</button>)}</div>}
        {summer&&<div className="rf27-post-caption">{caption}</div>}
        <div className={gold?"rf-results-interactions space-y-3":summer?"rf27-interactions space-y-3":"space-y-3 p-4"}>{summer?<div className="rf27-social-row">{reactionControls}<span className="rf27-comment-count">{comments.length} {comments.length===1?"comentario":"comentarios"}</span></div>:reactionControls}
        {reactions.length>0&&<details className={summer?"rf27-reaction-people":"rounded-xl bg-white/[.035] p-2"}><summary className="flex cursor-pointer list-none flex-wrap items-center gap-1.5" aria-label="Ver nombres de quienes reaccionaron">{[...new Set(reactions.map(r=>r.profile_id).filter(Boolean))].map(id=><RollerFeedParticipantAvatar key={id} person={interactionProfiles[id]||{}}/>)}<span className="ml-1 text-xs text-white/65">{summer?"Quiénes reaccionaron":"Ver personas"}</span></summary><div className="mt-2 space-y-2">{reactions.map((reaction,index)=>{const p=interactionProfiles[reaction.profile_id]||{};return <div key={reaction.profile_id||index} className="flex items-center gap-2"><RollerFeedParticipantAvatar person={p}/><span className="min-w-0 flex-1 break-words text-xs text-white/85">{[p.nombre,p.apellido].filter(Boolean).join(' ')||'Integrante PR'}</span><span className="text-xs text-white/60">{OPTIONS.find(([key])=>key===reaction.reaction)?.[1]||reaction.reaction}</span></div>})}</div></details>}
        {commentsThread}</div>
      </article>
    }).flatMap((card,index)=>{
      if(inlineSummerExtras)return [card,index===0?summerInsert:null,index===Math.min(2,shownCount)-1?summerSecondInsert:null]
      return showConversometro&&!onlySaved&&formatFilter==='all'&&index===Math.min(2,shownCount)-1?[card,<ConversometroBanner key="rf-conversometro"/>]:[card]
    })}
    {summer&&(!inlineSummerExtras||shownCount===0)&&(loaded||error)&&<>{summerInsert}{summerSecondInsert}</>}
    {showConversometro&&!onlySaved&&formatFilter==='all'&&latest.length===0&&<ConversometroBanner/>}
    {!onlyAnnouncement&&latest.length>visibleCount&&<button type="button" onClick={()=>setVisibleCount(n=>n+12)} className="w-full rounded-xl border border-rose-300/30 p-3 text-sm font-bold text-rose-200">Ver más publicaciones ↓</button>}
    {viewer&&<div className="fixed inset-0 z-[250] flex flex-col bg-black/95" role="dialog" aria-modal="true" aria-label="Galería de fotos"><div className="flex items-center justify-between gap-3 px-4 py-4 text-white"><div><p className="text-sm font-bold">{viewer.album.title}</p><p className="text-xs text-white/60">{viewer.index+1} de {viewer.album.photos.length}</p></div><div className={viewer.canDownload?"flex flex-wrap items-start justify-end gap-2":undefined}>{viewer.canDownload&&<SantaPhotoDownload key={viewer.index} index={viewer.index} src={viewer.album.photos[viewer.index]?.url}/>}<button ref={summer?viewerClose:undefined} type="button" onClick={()=>setViewer(null)} className="rounded-full bg-white/15 px-4 py-2 text-sm font-bold">Cerrar ✕</button></div></div><div className="flex min-h-0 flex-1 items-center justify-between gap-1 px-2"><button type="button" disabled={viewer.index===0} onClick={()=>setViewer(v=>({...v,index:v.index-1}))} className="rounded-full bg-white/15 px-3 py-3 text-xl text-white disabled:opacity-20">‹</button><div className="min-w-0 flex-1"><CommunityFullPhoto src={viewer.album.photos[viewer.index]?.url}/></div><button type="button" disabled={viewer.index===viewer.album.photos.length-1} onClick={()=>setViewer(v=>({...v,index:v.index+1}))} className="rounded-full bg-white/15 px-3 py-3 text-xl text-white disabled:opacity-20">›</button></div></div>}
  </section>
}
