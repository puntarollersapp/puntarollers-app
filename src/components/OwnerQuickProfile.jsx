import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import {combineSkatingSources,readPrGoActivities} from '../lib/prSkatingSources'
import {PilotFrame,useProfilePilot,GO_MARK} from './profile/ProfileSummer2027Extras'
import PRWeather from './PRWeather'
import VerifiedBadge from './VerifiedBadge'
import {useOwnerFamily} from '../lib/useOwnerFamily'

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
const links=[['Mi perfil','/app/perfil','M4 20v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2M12 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z'],['QR de clase','/app/qr-id','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v3M17 21h4v-3'],['Mi actividad','/app/entrenamiento','M3 14h5l3-8 3 13 3-6h4'],['Mensajes','/app/mensajes','M4 5h16v11H9l-5 4z'],['Mi álbum','/app/cartas','M6 3h12v18H6zM9 8h6M9 12h6'],['PR Control','/admin','M3 5h18v14H3zM7 9h3m4 0h3M7 14h3m4 0h3']]

export default function OwnerQuickProfile({user,onClose}){
 const panel=useRef(null),closeButton=useRef(null),lastFocus=useRef(document.activeElement),touch=useRef(null)
 const [details,setDetails]=useState({status:'loading'}),[badImage,setBadImage]=useState(false)
 const pilot=useProfilePilot(user?.authUserId)
 const family=useOwnerFamily(user)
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
        readPrGoActivities(session.access_token)
      ])
      if(!alive)return
      const rows=activities.error?null:combineSkatingSources([...(activities.data||[]),...prgo.filter(row=>String(row.alumno_id)===String(user.id))])
      setDetails({status:'ok',profile:profile.error?null:profile.data,km:rows?rows.reduce((sum,row)=>sum+(Number(row.distancia_metros)||0)/1000,0):null,strava:strava.error?null:Boolean(strava.data?.conectado),limited:activities.data?.length>=1000})
    }catch{if(alive)setDetails({status:'error'})}
   }
   load();return()=>{alive=false}
 },[user?.id,user?.authUserId])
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
 return createPortal(<div className="pr27-profile-drawer" onTouchStart={touchStart} onTouchEnd={touchEnd}>
   <button type="button" className="pr27-drawer-dismiss" tabIndex={-1} aria-label="Cerrar perfil rápido" onClick={onClose}/>
   <aside id="pr27-quick-profile" ref={panel} role="dialog" aria-modal="true" aria-labelledby="pr27-profile-heading">
     <div className="pr27-drawer-top"><img src="/logo.png" alt="" /><span>PUNTA ROLLERS</span><button type="button" ref={closeButton} aria-label="Cerrar perfil rápido" onClick={onClose}>×</button></div>
     <Link to="/app/perfil" className="pr27-drawer-identity" onClick={onClose}><div className="pr27-drawer-avatar">{profile.foto&&!badImage?<img src={profile.foto} alt="" onError={()=>setBadImage(true)}/>:initials}</div><div><p>MI PERFIL</p><h2 id="pr27-profile-heading">{name||'Mi perfil'} {profile.verificado&&<VerifiedBadge size={16}/>}</h2><small>Ver perfil completo ↗</small></div></Link>
     <div className="pr27-drawer-metrics">
      <Link to="/app/pr-go?vista=lanzamiento" onClick={onClose}><img src={GO_MARK} alt="PR GO"/><strong style={{color:team?.color}}>{team?'Gym '+team.name:pilot.state.status==='ok'?'Sin gimnasio':'No verificado'}</strong><small>PR GO</small></Link>
      <Link to="/app/entrenamiento" onClick={onClose}><strong>{km}<small> km</small></strong><small>{details.status==='loading'?'Consultando…':details.limited?'Últimas 1.000 salidas':'Registrados'}</small></Link>
     </div>
     <PilotFrame authId={user?.authUserId} setFrame={pilot.setFrame}/>
     {Object.keys(networkRoots).some(network=>socialLink(network,profile[network]))&&<div className="pr27-drawer-social">{Object.keys(networkRoots).map(network=>{const href=socialLink(network,profile[network]);return href?<a key={network} href={href} target="_blank" rel="noopener noreferrer" aria-label={network}>{network==='instagram'?'IG':network==='tiktok'?'TikTok':'FB'} ↗</a>:null})}</div>}
     <div className="pr27-drawer-connections"><Link to="/app/perfil" onClick={onClose}><span className="pr27-drawer-strava">S</span><span><strong>Strava</strong><small>{details.strava===true?'Conectado':details.strava===false?'Sin conectar':'Sin verificar'}</small></span><b aria-hidden="true">{details.strava===true?'✓':'·'}</b></Link><Link to="/app/perfil" onClick={onClose}><img src="/prgo-art/pr-move-official.webp" alt="" /><span><strong>PR MOVE</strong><small>En desarrollo</small></span><b aria-hidden="true">↗</b></Link></div>
     {family&&<Link to="/kids" className="pr27-drawer-family" onClick={onClose} aria-label="Mis hijos · PR Kids"><span className="pr27-drawer-family-icon"><svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="11" cy="8" r="4"/><circle cx="23" cy="12" r="3"/><path d="M3 27v-4a8 8 0 0 1 16 0v4M19 20a6 6 0 0 1 10 4v3"/></svg></span><span><small>ESPACIO FAMILIAR</small><strong>Mis hijos</strong><small>PR Kids · Acceder</small></span><b aria-hidden="true">↗</b></Link>}
     <nav aria-label="Atajos del perfil rápido" className="pr27-drawer-links">{links.map(([label,to,d])=><Link key={to} to={to} onClick={onClose}><Icon d={d}/><span>{label}</span><b aria-hidden="true">›</b></Link>)}</nav>
     <div className="pr27-drawer-climate"><p>PUNTA DEL ESTE · CLIMA</p><PRWeather placement="header"/></div>
     <small className="pr27-drawer-footer">TEMPORADA 2027 · RODAR ES AVANZAR</small>
   </aside>
 </div>, document.body)
}
