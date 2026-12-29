import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Link} from 'react-router-dom'
import {RClipsBrandBanner} from './RollerClipsPreview'
import {isRollerClipsPhone} from '../lib/rollerClipsDevice'
import {supabase} from '../lib/supabase'
import {combineSkatingSources,readPrGoActivities} from '../lib/prSkatingSources'
import {usePrGoLaunchOwner} from '../lib/prGoLaunchOwner'
import {PilotFrame,useProfilePilot,GO_MARK} from './profile/ProfileSummer2027Extras'
import {PR_MASCOT} from '../lib/prMascotBrand'
import PRWeather from './PRWeather'
import VerifiedBadge from './VerifiedBadge'
import {useOwnerFamily} from '../lib/useOwnerFamily'
import {useCardsAccess} from '../lib/cartas'
import './owner-quick-profile-2027.css'

const networkRoots={instagram:'https://www.instagram.com/',tiktok:'https://www.tiktok.com/@',facebook:'https://www.facebook.com/'}
function socialLink(network,value){
 const raw=String(value||'').trim()
 if(!raw)return null
 try{
  const url=new URL(/^https?:\/\//i.test(raw)?raw:networkRoots[network]+raw.replace(/^@/,''))
  const host=url.hostname.replace(/^www\./,'')
  return url.protocol==='https:' && [network+'.com','m.'+network+'.com'].includes(host)?url.href:null
 }catch{return null}
}
function Icon({d}){return <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d}/></svg>}
const glyphs={
 qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v3M17 21h4v-3',
 mypr:'m12 3 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9Z',
 activity:'M3 14h5l3-8 3 13 3-6h4',
 messages:'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
 admin:'M3 5h18v14H3zM7 9h3m4 0h3M7 14h3m4 0h3',
 arrow:'M6 18 18 6M8 6h10v10'
}
const links=[['Mi actividad','Mis registros sobre ruedas','/app/entrenamiento',glyphs.activity],['Mensajes','Conversaciones privadas','/app/mensajes',glyphs.messages],['PR Control','Gestión de la escuela','/admin',glyphs.admin]]


export default function OwnerQuickProfile({user,onClose}){
 const panel=useRef(null),closeButton=useRef(null),lastFocus=useRef(document.activeElement),touch=useRef(null)
 const [details,setDetails]=useState({status:'loading'}),[badImage,setBadImage]=useState(false)
 const ownerPilot=usePrGoLaunchOwner(user,true)
 const pilot=useProfilePilot(ownerPilot?user?.authUserId:null)
 const family=useOwnerFamily(user)
 const cardsAllowed=useCardsAccess(user)
 useEffect(()=>{
   let alive=true
   async function load(){
    try{
      const {data,error}=await supabase.auth.getSession()
      const session=data?.session
      if(error||session?.user?.id!==user?.authUserId||!session.access_token)throw Error('session')
      const [profile,activities,strava,prgo]=await Promise.all([
        supabase.from('profiles').select('nombre,apellido,foto,verificado,instagram,tiktok,facebook').eq('id',user.id).maybeSingle(),
        supabase.from('pr_inline_skate_activities').select('id,alumno_id,distancia_metros,fecha_inicio,fuente,tiempo_movimiento_segundos,tiempo_total_segundos').eq('alumno_id',user.id).in('fuente',['strava','prgo']).eq('eliminada',false).order('fecha_inicio',{ascending:false}).limit(1000),
        supabase.from('pr_strava_connections').select('conectado').eq('alumno_id',user.id).maybeSingle(),
        ownerPilot?readPrGoActivities(session.access_token):Promise.resolve([])
      ])
      if(!alive)return
      const rows=activities.error?null:combineSkatingSources([...(activities.data||[]),...prgo.filter(row=>String(row.alumno_id)===String(user.id))])
      setDetails({status:'ok',profile:profile.error?null:profile.data,km:rows?rows.reduce((sum,row)=>sum+(Number(row.distancia_metros)||0)/1000,0):null,strava:strava.error?null:Boolean(strava.data?.conectado),limited:activities.data?.length>=1000})
    }catch{if(alive)setDetails({status:'error'})}
   }
   load();return()=>{alive=false}
 },[user?.id,user?.authUserId,ownerPilot])
 useEffect(()=>{
   const previous=document.body.style.overflow
   document.body.style.overflow='hidden'
   const frame=requestAnimationFrame(()=>closeButton.current?.focus({preventScroll:true}))
   function key(e){
     if(e.key==='Escape'){e.preventDefault();onClose();return}
     if(e.key!=='Tab')return
     const nodes=[...panel.current?.querySelectorAll('a[href],button:not(:disabled),[tabindex="0"]')||[]].filter(node=>node.getClientRects().length)
     if(!nodes.length)return
     const first=nodes[0],last=nodes.at(-1)
     if(e.shiftKey&&(document.activeElement===first||!panel.current?.contains(document.activeElement))){e.preventDefault();last.focus()}
     else if(!e.shiftKey&&(document.activeElement===last||!panel.current?.contains(document.activeElement))){e.preventDefault();first.focus()}
   }
   document.addEventListener('keydown',key)
   return()=>{document.body.style.overflow=previous;cancelAnimationFrame(frame);document.removeEventListener('keydown',key);lastFocus.current?.focus?.({preventScroll:true})}
 },[onClose])
 function touchStart(e){if(e.touches.length===1)touch.current={x:e.touches[0].clientX,y:e.touches[0].clientY}}
 function touchEnd(e){const start=touch.current;touch.current=null;if(!start)return;const point=e.changedTouches[0];if(point.clientX-start.x<-50&&Math.abs(point.clientY-start.y)<Math.abs(point.clientX-start.x)*.65)onClose()}
 const profile={...user,...details.profile},name=[profile.nombre,profile.apellido].filter(Boolean).join(' '),initials=name.split(' ').map(x=>x[0]).slice(0,2).join('')||'PR'
 const team=pilot.state.team,km=details.km==null?'—':Number(details.km).toLocaleString('es-UY',{maximumFractionDigits:1})
 return createPortal(<div className="pr27-profile-drawer pr27-command-drawer" onTouchStart={touchStart} onTouchEnd={touchEnd}>
   <button type="button" className="pr27-drawer-dismiss" tabIndex={-1} aria-label="Cerrar perfil rápido" onClick={onClose}/>
   <aside id="pr27-quick-profile" ref={panel} role="dialog" aria-modal="true" aria-labelledby="pr27-profile-heading">
     <header className="pr27-drawer-top prcmd-top"><div className="prcmd-brand"><img src="/logo.png" alt=""/><div><strong>PUNTA <em>ROLLERS</em></strong><small>MENÚ / 2027</small></div></div><button type="button" ref={closeButton} aria-label="Cerrar perfil rápido" onClick={onClose}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
     <div className="prcmd-main">
      <Link to="/app/perfil" className="prcmd-identity" onClick={onClose}>
       <div className="prcmd-identity-art" aria-hidden="true"><span>27</span><i/><i/></div>
       <div className="prcmd-identity-label"><span><i/> IDENTIDAD ROLLER</span><b>2027</b></div>
       <div className="pr27-drawer-identity"><div className="pr27-drawer-avatar">{profile.foto&&!badImage?<img src={profile.foto} alt="" onError={()=>setBadImage(true)}/>:initials}</div><div className="prcmd-name"><h2 id="pr27-profile-heading">{name||'Mi perfil'} {profile.verificado&&<VerifiedBadge size={18}/>}</h2><small>Ver mi perfil <Icon d={glyphs.arrow}/></small></div></div>
      </Link>
      <nav className="prcmd-shortcuts" aria-label="Mis accesos principales">
       <Link to="/app/qr-id" onClick={onClose} className="prcmd-qr"><span><Icon d={glyphs.qr}/><b>↗</b></span><strong>QR de clase</strong><small>Tu asistencia</small></Link>
       <Link to="/app/mi-pr" onClick={onClose} className="prcmd-mi"><span><Icon d={glyphs.mypr}/><b>↗</b></span><strong>Mi PR</strong><small>Tu mundo PR</small></Link>
      </nav>
      <Link to={PR_MASCOT.path} className="prcmd-rolli" onClick={onClose}><img src={PR_MASCOT.image} alt=""/><div><small>NUEVO · TU GUÍA PR</small><strong>¿Qué buscás? Preguntale a {PR_MASCOT.name}</strong></div><b aria-hidden="true">↗</b></Link>
      <div className="prcmd-section-head"><span>EN MOVIMIENTO</span><i/></div>
      <div className="pr27-drawer-metrics prcmd-metrics">
       <Link to="/app/pr-go?vista=lanzamiento" onClick={onClose} style={team?{'--prcmd-team':team.color}:undefined}><div className="prcmd-metric-top"><span className="prcmd-go-brand"><img src={GO_MARK} alt=""/><b>PR GO</b></span><span aria-hidden="true">↗</span></div><strong className="prcmd-gym" style={{color:team?.color}}>{team?'Gym '+team.name:pilot.state.status==='ok'?'Sin gimnasio':pilot.state.status==='loading'?'Consultando…':'No verificado'}</strong><small>Tu gimnasio</small></Link>
       <Link to="/app/entrenamiento" onClick={onClose}><div className="prcmd-metric-top"><Icon d={glyphs.activity}/><span aria-hidden="true">↗</span></div><strong className="prcmd-km">{km}<small> km</small></strong><small>{details.status==='loading'?'Consultando…':details.status==='error'?'Sin verificar':details.limited?'Últimas 1.000 salidas':'Registrados'}</small></Link>
      </div>
      <PilotFrame authId={ownerPilot?user?.authUserId:null} setFrame={pilot.setFrame}/>
      {isRollerClipsPhone()&&<RClipsBrandBanner compact to="/app/actividad?rclips=1" onOpen={onClose}/>}
      {cardsAllowed&&<Link to="/app/cartas" className="prcmd-collectibles" aria-label="Abrir mi álbum PR Collectibles" onClick={onClose}>
       <div className="prcmd-collect-art" aria-hidden="true"><div className="prcmd-collect-rings"/><img src="/pr-collectibles/PR-BACK.png" alt="" decoding="async" loading="lazy" draggable="false"/></div>
       <div className="prcmd-collect-copy"><p>COLECCIÓN 001</p><h3>PR<br/><em>COLLECTIBLES</em></h3><span>Tu historia, carta a carta</span><b>Abrir mi álbum <Icon d={glyphs.arrow}/></b></div>
      </Link>}
      {family&&<Link to="/kids" className="pr27-drawer-family prcmd-family" onClick={onClose} aria-label="Mis hijos · PR Kids"><span className="pr27-drawer-family-icon"><svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="11" cy="8" r="4"/><circle cx="23" cy="12" r="3"/><path d="M3 27v-4a8 8 0 0 1 16 0v4M19 20a6 6 0 0 1 10 4v3"/></svg></span><span><small>ESPACIO FAMILIAR</small><strong>Mis hijos</strong><small>PR Kids · Acceder</small></span><b aria-hidden="true">↗</b></Link>}
      <div className="prcmd-section-head"><span>MÁS PARA VOS</span><i/></div>
      <nav aria-label="Atajos del perfil rápido" className="pr27-drawer-links prcmd-links">{links.filter(([, ,to])=>to!=='/admin'||['admin','profesor'].includes(user?.role)).map(([label,description,to,d])=><Link key={to} to={to} onClick={onClose}><span className="prcmd-link-icon"><Icon d={d}/></span><span><strong>{label}</strong><small>{description}</small></span><b aria-hidden="true">›</b></Link>)}</nav>
      <div className="prcmd-section-head"><span>CONEXIONES Y REDES</span><i/></div>
      <div className="pr27-drawer-connections prcmd-connections"><Link to="/app/perfil" onClick={onClose}><span className="pr27-drawer-strava prcmd-strava"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="currentColor"><path d="M11 2 4 14h4.2l2.8-5 2.8 5H18L11 2zM18 14l-3.5 6-3.5-6h-3l6.5 10L21 14z"/></svg></span><span><strong>Strava</strong><small>{details.strava===true?'Conectado':details.strava===false?'Sin conectar':'Sin verificar'}</small></span><b className={details.strava===true?'prcmd-connected':''} aria-hidden="true">{details.strava===true?'✓':'›'}</b></Link><Link to="/app/perfil" onClick={onClose}><img src="/prgo-art/pr-move-official.webp" alt="" /><span><strong>PR MOVE</strong><small>En desarrollo</small></span><b aria-hidden="true">›</b></Link></div>
      {Object.keys(networkRoots).some(network=>socialLink(network,profile[network]))&&<div className="pr27-drawer-social prcmd-social">{Object.keys(networkRoots).map(network=>{const href=socialLink(network,profile[network]);return href?<a key={network} href={href} target="_blank" rel="noopener noreferrer" aria-label={network}>{network==='instagram'?'Instagram':network==='tiktok'?'TikTok':'Facebook'} <span aria-hidden="true">↗</span></a>:null})}</div>}
      <div className="pr27-drawer-climate prcmd-weather"><p><i/> PUNTA DEL ESTE · CLIMA</p><PRWeather placement="header"/></div>
      <footer className="prcmd-footer"><span>PUNTA <b>ROLLERS</b></span><small>RODAR ES AVANZAR / 2027</small></footer>
     </div>
   </aside>
 </div>, document.body)
}
