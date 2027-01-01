import {useEffect,useRef,useState} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import RollerFeedOnline from './RollerFeedOnline'
import RollerFeedNotifications from './RollerFeedNotifications'
import RollerClipsPreview,{RollerClipsButton} from './RollerClipsPreview'
import {isRollerClipsPhone} from '../lib/rollerClipsDevice'
import RollerFeedCommunity,{ConversometroBanner} from './RollerFeedCommunity'
import MeetupFeed2027 from './community/MeetupFeed2027'
import MembershipLaunch2027 from './MembershipLaunch2027'
import {SocialComposer} from './community/SocialComposer'
import {SocialDaily} from './community/PRSocial2'
import './rollerfeed-summer-2027.css'

const initial=name=>(name||'PR').trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('')
function Pulse({name='wave'}){
 const shapes={wave:'M1 21h15l5-10 8 20 9-24 7 14h22',chat:'M10 7h43a7 7 0 0 1 7 7v9a7 7 0 0 1-7 7H27l-11 7v-7h-6a7 7 0 0 1-7-7v-9a7 7 0 0 1 7-7ZM19 19h4m8 0h4m8 0h4',flag:'M15 36V6m0 3h35l-7 9 7 9H15'}
 return <svg viewBox="0 0 68 42" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={shapes[name]}/></svg>
}
function FeedArtwork(){
 return <svg className="rf27-editorial-art" viewBox="0 0 260 220" aria-hidden="true" fill="none">
  <g transform="translate(137 111)">
   <circle r="94" stroke="#f5f6f3" strokeOpacity=".13" strokeDasharray="1 7" strokeWidth="3"/>
   <circle r="72" stroke="#f5f6f3" strokeOpacity=".12"/>
   <circle r="91" stroke="#dfff00" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="85 490" transform="rotate(-111)"/>
   <circle r="48" fill="#dfff00"/>
   <path d="M0 23-29-6C-47-25-22-43-5-28L0-22 5-28C22-43 47-25 29-6Z" fill="#111411" transform="scale(.74)"/>
   <path d="M-38 3H-15l8-12 10 23 11-26 8 15h16" stroke="#dfff00" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
   <g className="rf27-art-path" stroke="#dfff00" strokeWidth="2">
    <path d="M0-106v7M106 0h-7M0 106v-7M-106 0h7"/>
   </g>
   <circle cx="68" cy="-64" r="3.2" fill="#dfff00"/>
   <circle cx="-73" cy="48" r="4.4" fill="#f5f6f3"/>
  </g>
  <path d="M15 187h51M15 194h30M203 29h42M225 36h20" stroke="#f5f6f3" strokeOpacity=".32" strokeWidth="1.2"/>
 </svg>
}
function useHorizontalRail(count){
 const rail=useRef(null),[position,setPosition]=useState(0)
 function step(direction){
  const el=rail.current
  if(!el||!el.children.length)return
  const next=Math.max(0,Math.min(count-1,position+direction))
  const offset=el.children[next].offsetLeft-el.children[0].offsetLeft
  el.scrollTo({left:offset,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
 }
 function onScroll(event){
  const el=event.currentTarget
  if(!el.children.length)return
  const origin=el.children[0].offsetLeft
  let closest=0,delta=Infinity
  Array.from(el.children).forEach((child,index)=>{
   const difference=Math.abs(child.offsetLeft-origin-el.scrollLeft)
   if(difference<delta){closest=index;delta=difference}
  })
  if(el.scrollLeft>0&&el.scrollLeft+el.clientWidth>=el.scrollWidth-2)closest=count-1
  setPosition(closest)
 }
 return {rail,position:Math.min(position,Math.max(0,count-1)),step,onScroll}
}
function BirthdayStage({birthdays,upcoming,renderBirthday}){
 const people=[...birthdays,...upcoming]
 const {rail,position,step,onScroll}=useHorizontalRail(people.length)
 return <>
 <section className="rf27-party rf27-birthday-tile" aria-labelledby="rf27-party-title">
  <header className="rf27-party-head"><div><span className="rf27-eyebrow">CELEBRACIONES PR</span><h2 id="rf27-party-title" className="font-display">Cumples<i>.</i></h2></div></header>
  {!people.length&&<p className="rf27-party-empty">No hay cumpleaños próximos.</p>}
  {people.length>0&&<div className="rf27-party-rail" ref={rail} onScroll={onScroll} tabIndex={people.length>1?0:undefined} aria-label="Cumpleaños de hoy y próximos">{people.map(person=><Link key={person.id} to={'/app/comunidad/perfil/'+encodeURIComponent(person.userId)} data-today={person.daysUntil===0}><span className="rf27-face" aria-hidden="true">{initial(person.userName)}{person.userPhoto&&<img src={person.userPhoto} alt="" loading="lazy" onError={e=>{e.currentTarget.hidden=true}}/>}</span><span className="rf27-party-name"><small>{person.daysUntil===0?'HOY':person.daysUntil===1?'MAÑANA':'EN '+person.daysUntil+' DÍAS'}</small><strong>{person.userName}</strong>{person.birthdayDate&&<span>{new Date(person.birthdayDate).toLocaleDateString('es-UY',{day:'numeric',month:'short',timeZone:'UTC'})}</span>}</span></Link>)}</div>}
  {people.length>1&&<div className="rf27-birthday-nav"><button type="button" aria-label="Cumpleaños anterior" disabled={position===0} onClick={()=>step(-1)}>‹</button><span aria-live="polite">{position+1}/{people.length}</span><button type="button" aria-label="Próximo cumpleaños" disabled={position===people.length-1} onClick={()=>step(1)}>›</button></div>}
 </section>
 {birthdays.length>0&&renderBirthday&&<details className="rf27-party-greetings"><summary>Dejar un saludo</summary>{birthdays.map(person=><div key={person.id}>{renderBirthday(person)}</div>)}</details>}
 </>
}
function TrackRail({entries,renderTrack}){
 const {rail,position,step,onScroll}=useHorizontalRail(entries.length)
 if(!entries.length||!renderTrack)return null
 return <section className="rf27-tracks rf27-tracks-compact rf27-tracks-horizontal" aria-label="Rodadas recientes">
   <div className="rf27-track-head"><div><span className="rf27-eyebrow">EN MOVIMIENTO</span><h2>Rodadas recientes</h2></div>{entries.length>1&&<div className="rf27-ride-nav"><button type="button" aria-label="Rodada anterior" disabled={position===0} onClick={()=>step(-1)}>‹</button><span aria-live="polite">{position+1}/{entries.length}</span><button type="button" aria-label="Rodada siguiente" disabled={position===entries.length-1} onClick={()=>step(1)}>›</button></div>}</div>
   <div className="rf27-track-stack" ref={rail} onScroll={onScroll} tabIndex={0} aria-label="Carrusel horizontal de rodadas">{entries.map(item=><div key={item.id}>{renderTrack(item)}</div>)}</div>
 </section>
}
function FeedProgress({feed}){
 const indicator=useRef(null)
 useEffect(()=>{
  let frame=0
  function measure(){
   frame=0
   const box=feed.current?.getBoundingClientRect()
   if(!box||!indicator.current)return
   const visible=Math.min(window.innerHeight,box.height)
   const progress=Math.min(1,Math.max(0,-box.top/Math.max(1,box.height-visible)))
   indicator.current.style.setProperty('--rf-scroll',String(progress))
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(measure)}
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(schedule):null
  if(feed.current)observer?.observe(feed.current)
  window.addEventListener('scroll',schedule,{capture:true,passive:true})
  window.addEventListener('resize',schedule)
  schedule()
  return()=>{observer?.disconnect();cancelAnimationFrame(frame);window.removeEventListener('scroll',schedule,true);window.removeEventListener('resize',schedule)}
 },[feed])
 return <div className="rf27-feed-progress" ref={indicator} aria-hidden="true"><i/></div>
}
const countFormat=new Intl.NumberFormat('es-UY',{maximumFractionDigits:0,useGrouping:'always'})
function numberDate(value){
 return /^\d{4}-\d{2}-\d{2}$/.test(value||'')?value.split('-').reverse().join('/'):''
}
function FeedTotals(){
 const [numbers,setNumbers]=useState(null)
 const [unavailable,setUnavailable]=useState(false)
 useEffect(()=>{
  const controller=new AbortController()
  async function load(){
   try{
    const {data}=await supabase.auth.getSession(),token=data.session?.access_token
    if(!token)throw new Error('No session')
    const response=await fetch('/api/rollerfeed-preview-totals',{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal})
    if(!response.ok)throw new Error('No totals')
    const row=await response.json()
    if(!Number.isFinite(row?.kilometers)||row.kilometers<0)throw new Error('Invalid totals')
    if(!controller.signal.aborted)setNumbers(row)
   }catch{if(!controller.signal.aborted)setUnavailable(true)}
  }
  void load()
  return ()=>controller.abort()
 },[])
 return <section className="rf27-board" aria-label="Punta Rollers en números">
  <p className="rf27-board-label"><span aria-hidden="true"/> PUNTA ROLLERS EN NÚMEROS</p>
  <dl>
   <div className="rf27-board-distance"><dt>Distancia acumulada</dt><dd className="font-display">{numbers?countFormat.format(Math.round(numbers.kilometers)):'—'}<em> km</em></dd><small>Desde el 25/09/2026 · Strava</small></div>
  </dl>
  {numbers&&<DistancePostcard km={numbers.kilometers}/>}
  {unavailable&&<p className="rf27-board-stamp">No pudimos cargar los kilómetros.</p>}
  {numbers&&!numbers.latest&&<p className="rf27-board-stamp">Última verificación: {numberDate(numbers.kilometersAsOf)}</p>}
 </section>
}
const cuscoKm=2931
function DistancePostcard({km}){
 const ratio=Math.min(100,Math.floor(100*km/cuscoKm))
 return <div className="rf27-postcard">
  <svg viewBox="0 0 110 74" aria-hidden="true" fill="none"><path d="m1 65 24-27 12 13L58 23l12 14 13-23 26 51Z" fill="#96d9c4" fillOpacity=".14" stroke="#b0f3dc" strokeWidth="1.4" strokeLinejoin="round"/><path d="M5 57Q40 12 87 8" stroke="#c6a4ff" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round"/><circle cx="5" cy="57" r="3" fill="#a7ffdf"/><circle cx="87" cy="8" r="3.5" fill="#efccfd"/></svg>
  <div><span>POSTAL EN KILÓMETROS</span><strong>{km>=cuscoKm?'¡Llegamos a Cusco!':ratio>=90?'Ya casi llegamos a Cusco':'Rumbo a Cusco, Perú'}</strong>
   <p>{ratio}% de Punta del Este a Cusco en línea recta · ≈ 2.931 km</p>
   <progress value={ratio} max="100" aria-label="Distancia simbólica recorrida hacia Cusco"/>
  </div>
 </div>
}
function CreateArt(){
 return <svg className="rf27-create-art" viewBox="0 0 200 126" aria-hidden="true" fill="none"><g transform="rotate(-17 110 60)" className="rf27-create-float"><rect x="92" y="22" width="78" height="78" rx="18" fill="#26305c" stroke="#b18afc" strokeWidth="2"/><rect x="55" y="17" width="86" height="79" rx="17" fill="#294d63" stroke="#b6ffec" strokeWidth="2"/><path d="M68 74l20-23 14 12 13-17 13 13v21H69Z" fill="#9fffe3" opacity=".68"/><circle cx="81" cy="42" r="6" fill="#ecfff7"/><path d="M147 63h8v8h8v8h-8v8h-8v-8h-8v-8h8z" fill="#ebd6ff"/></g><path d="M33 81v19m-9-10h18m128-79v15m-7-7h14m-18 84v15m-7-7h14" stroke="#bcffe8" strokeWidth="1.7" strokeLinecap="round"/></svg>
}
function LegacyCreate({onClose}){
 const ref=useRef(null)
 useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>{if(dialog?.open)dialog.close()}},[])
 function close(e){e?.preventDefault();if(ref.current?.querySelector('[data-social-uploading="true"]'))return;if(ref.current?.querySelector('textarea')?.value&&!window.confirm('¿Cerrar el editor? Se perderá el borrador.'))return;onClose()}
 return <dialog ref={ref} className="rf27-legacy rf27-studio" aria-label="Crear publicación" onCancel={close}>
   <header className="rf27-studio-intro"><div><span>ROLLERFEED · ESTUDIO</span><h2>Creá tu publicación.</h2></div><button type="button" aria-label="Cerrar editor" onClick={close}>×</button></header>
   <div className="rf27-legacy-inner"><SocialComposer visualKind="post" onPublished={onClose}/></div>
 </dialog>
}
export default function RollerFeedSummer2027({analyticsTrackStatus,socialEnabled,socialStatusReady, avatar, birthdays, upcoming, renderBirthday, posts, albums, tracks, renderTrack,officialClips=false,membershipOwnerPreview=false,membershipReleased=false}){
 const [legacy,setLegacy]=useState(false)
 const [quickParams,setQuickParams]=useSearchParams()
 const clipsOnPhone=isRollerClipsPhone()
 const feed=useRef(null)
 function publish(kind='choose'){
  if(socialEnabled)window.dispatchEvent(new CustomEvent('pr-social2-open',{detail:{kind,feedTheme:'summer'}}))
  else setLegacy(true)
 }
 // Shortcut requests the composer; it never submits a post or bypasses the
 // existing authenticated publishing flow. Wait briefly for the real feature status.
 useEffect(()=>{
  if(quickParams.get('publicar')!=='1')return
  const timer=window.setTimeout(()=>{
   if(socialEnabled)window.dispatchEvent(new CustomEvent('pr-social2-open',{detail:{kind:'choose',feedTheme:'summer'}}))
   else setLegacy(true)
   const next=new URLSearchParams(quickParams);next.delete('publicar');setQuickParams(next,{replace:true})
  },socialStatusReady?50:1200)
  return()=>window.clearTimeout(timer)
 },[quickParams,socialEnabled,socialStatusReady,setQuickParams])
 const afterFirst=<div key="rf-feature-create-and-distance" className="rf27-quick-pair"><section className="rf27-create" aria-label="Crear en RollerFeed">
   <CreateArt/>
   <div className="rf27-create-copy"><span className="rf27-eyebrow">EL FEED LO HACEMOS ENTRE TODOS</span><h2 className="font-display">Esto merece<br className="rf27-create-break"/> un post<i>.</i></h2><p>Una foto de la rodada, un logro o una invitación para salir a patinar.</p>
    <div className="rf27-create-actions"><button type="button" aria-haspopup="dialog" onClick={()=>publish()}><span>{avatar?<img src={avatar} alt=""/>:'＋'}</span> Crear publicación <b aria-hidden="true">↗</b></button>{socialEnabled&&<button type="button" aria-haspopup="dialog" onClick={()=>publish('poll')}>Hacer encuesta</button>}</div>
    <small>Al publicar, compartís en el RollerFeed de la escuela.</small>
   </div>
  </section><FeedTotals/></div>
 const afterSecond=<div key="rf-feature-cumples-y-rodadas" className="rf27-social-features">
  <div className="rf27-feature-pair"><BirthdayStage birthdays={birthdays} upcoming={upcoming} renderBirthday={renderBirthday}/><section className="rf27-converso-feature" aria-label="Conversómetro"><ConversometroBanner/></section></div>
 </div>
 return <div className="pr-page rf27 rf27-first-post rf27-editorial rf27-together" ref={feed}>
  <FeedProgress feed={feed}/>
  <div className="rf27-private"><span>TEMPORADA 2027</span><Link to="/app/actividad?vista=clasica">Versión anterior ↗</Link></div>
  <header className="rf27-hero"><div className="rf27-notify"><RollerFeedNotifications centerHref={(membershipOwnerPreview||membershipReleased)?'/app/perfil#pr-avisos':undefined}/></div><FeedArtwork/><div className="rf27-hero-copy"><span className="rf27-eyebrow rf27-heart"><span aria-hidden="true">♥</span> El corazón de Punta Rollers</span><h1 className="font-display">Roller<em>Feed.</em></h1><div className="rf27-hero-wave"><Pulse/></div><p>La pista sigue acá.</p></div><div className="rf27-edition" aria-hidden="true">PUNTA ROLLERS <span> / </span> EST. 2016</div></header>
  <RollerFeedOnline summer/>
  {analyticsTrackStatus&&<p role="status" className="rounded-xl border border-cyan-300/25 bg-cyan-300/10 p-3 text-sm text-cyan-100">{analyticsTrackStatus==='found'?'PR Analytics · La rodada seleccionada aparece primero.':analyticsTrackStatus==='loading'?'Buscando la rodada compartida…':'Esta rodada ya no se encuentra entre las publicaciones disponibles.'}</p>}
  <TrackRail entries={tracks} renderTrack={renderTrack}/>
  {clipsOnPhone&&officialClips&&<RollerClipsPreview/>}
  {clipsOnPhone&&<RollerClipsPreview shared official={officialClips}/>}
  {!clipsOnPhone&&officialClips&&quickParams.get('rclips')==='batch'&&<RollerClipsPreview shared official/>}
  <div className={clipsOnPhone?"rf27-feed-quick rf27-clips-quick":"rf27-feed-quick"}><p><span aria-hidden="true"/> Publicaciones</p><div className="rf27-clips-actions">{clipsOnPhone&&<RollerClipsButton shared upload/>}<button type="button" aria-haspopup="dialog" onClick={()=>publish()}><b aria-hidden="true">＋</b> Publicar</button></div></div>
  {(membershipOwnerPreview===true||membershipReleased===true)&&<MembershipLaunch2027 ownerPreview={membershipOwnerPreview} released={membershipReleased}/>}
  <MeetupFeed2027 ownerPreview={officialClips} enabled={Boolean(socialEnabled)}/>
  <RollerFeedCommunity summer initialPosts={posts} albums={albums} cleanDecember summerInsert={afterFirst} summerSecondInsert={afterSecond} summerClipsAction={clipsOnPhone?<RollerClipsButton shared/>:null}/>
  <SocialDaily featuredOnly/>
  {legacy&&<LegacyCreate onClose={()=>setLegacy(false)}/>}

 </div>
}
