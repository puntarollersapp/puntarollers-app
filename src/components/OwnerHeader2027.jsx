import {useLayoutEffect,useRef} from 'react'
import {Link,useLocation,useNavigate} from 'react-router-dom'
import {useEdition2027} from '../lib/prGoLaunchOwner'
import {prBackHistory,prBackFallback,hasStandaloneOwnerBar} from '../lib/pr27Back'
import {PR_MASCOT} from '../lib/prMascotBrand'
import { RClipsFloatingEntry } from './RollerClipsPreview'
import { isRollerClipsPhone } from '../lib/rollerClipsDevice'
import workshopPhoto from '../assets/workshop/wheel-service-cover.webp'
import './owner-header-2027.css'

export function OwnerBackButton(){
 const {authId}=useEdition2027(), location=useLocation(), navigate=useNavigate()
 const back=()=>{
  const previous=prBackHistory.previous(authId,window.history.state?.idx)
  if(previous)navigate(-1)
  else navigate(prBackFallback(location.pathname),{replace:true})
 }
 return <button className="pr27-top-back" type="button" onClick={back} aria-label="Volver atrás" title="Volver atrás"><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m14 5-7 7 7 7M7 12h13"/></svg></button>
}

function useHeaderHeight(ref,variable){
 useLayoutEffect(()=>{
  const node=ref.current
  if(!node)return
  const root=document.documentElement
  const measure=()=>root.style.setProperty(variable,Math.ceil(node.getBoundingClientRect().height)+'px')
  measure()
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(measure):null
  observer?.observe(node)
  window.addEventListener('resize',measure)
  return()=>{observer?.disconnect();window.removeEventListener('resize',measure);root.style.removeProperty(variable)}
 },[ref,variable])
}

export default function OwnerHeader2027({user,title,onLogout}){
 const location=useLocation(),ref=useRef(null)
 useHeaderHeight(ref,'--pr27-header-height')
 const initials=user?.nombre?.split(' ').filter(Boolean).map(name=>name[0]).join('').slice(0,2)||'PR'
 const workshop=location.pathname==='/app/perfil'&&location.hash==='#pr-taller'
 return <header ref={ref} className="pr27-top-header" data-pr27-header="true">
   <div className="pr27-top-grid">
    <OwnerBackButton/>
    <Link to="/app/perfil" aria-label="Abrir mi perfil" aria-current={location.pathname==='/app/perfil'&&!workshop?'page':undefined} className="pr27-header-profile">{user?.foto?<img src={user.foto} alt=""/>:<span>{initials}</span>}</Link>
    <Link to="/app/perfil#pr-taller" replace={workshop} aria-label="Abrir Tu Taller" className="pr27-top-workshop">
      <span className="pr27-top-workshop-photo"><img src={workshopPhoto} alt="" /></span>
      <span className="pr27-top-workshop-label"><small>MANTENIMIENTO PR</small><strong>Tu Taller</strong></span>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17 17 7M7 7h10v10"/></svg>
    </Link>
    <Link to={PR_MASCOT.path} aria-label={'Buscar con '+PR_MASCOT.name} title={'Buscar con '+PR_MASCOT.name} className="pr27-top-mascot" aria-current={[PR_MASCOT.path,'/app/rolli'].includes(location.pathname)?'page':undefined}><img src={PR_MASCOT.image} alt=""/><span aria-hidden="true">⌕</span></Link>
    <button type="button" onClick={onLogout} aria-label="Cerrar sesión" title="Cerrar sesión" className="pr27-top-logout"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3M21 19V5a2 2 0 0 0-2-2h-6"/></svg></button>
   </div>
   {title&&<div className="pr27-top-title">{title}</div>}
 </header>
}

function StandaloneBar(){
 const ref=useRef(null)
 useHeaderHeight(ref,'--pr27-standalone-height')
 useLayoutEffect(()=>{
  const root=document.documentElement
  root.dataset.pr27StandaloneNav='true'
  return()=>{delete root.dataset.pr27StandaloneNav}
 },[])
 return <div ref={ref} className="pr27-standalone-nav"><OwnerBackButton/><span>Volver</span><Link to="/app/perfil#pr-taller" aria-label="Abrir Tu Taller">Tu Taller <span aria-hidden="true">↗</span></Link></div>
}

// Standalone PR pages do not get a second AppLayout or any access changes.
export function OwnerStandaloneNavigation(){
 const {status}=useEdition2027(),{pathname,search}=useLocation()
 return status==='allowed'&&new URLSearchParams(search).get('vista')!=='clasica'&&hasStandaloneOwnerBar(pathname)?<><StandaloneBar/>{isRollerClipsPhone()&&pathname!=='/app/qr-id'&&!pathname.startsWith('/admin')&&pathname!=='/tesoreria'&&<RClipsFloatingEntry profile/>}</>:null
}
