import {useRef,useState} from 'react'
import PRModal from '../PRModal'
import CommunityPhoto,{CommunityFullPhoto} from './CommunityPhoto'
import ProfileAvatar from '../ProfileAvatar'
import VerifiedBadge from '../VerifiedBadge'
import PRMomentsRail from '../PRMomentsRail'
import './community-edition-2027.css'

const icons={
  orbit:<><circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-35 12 12)"/><circle cx="20" cy="7" r="1.7" fill="currentColor" stroke="none"/></>,
  search:<><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></>,
  chat:<><path d="M3 5h18v12H10l-6 4v-4H3z"/><path d="M7 9h10M7 13h7"/></>,
  plus:<path d="M12 4v16M4 12h16"/>,
  route:<><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/><path d="M7 19h8a4 4 0 0 0 0-8H9a3 3 0 0 1 0-6h8"/></>,
  groups:<><circle cx="8.5" cy="7" r="3"/><path d="M2 21v-3a6.5 6.5 0 0 1 13 0v3M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v3"/></>,
  photo:<><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="2"/><path d="m3 17 6-5 4 4 4-5 4 4"/></>,
  arrow:<path d="M5 12h14m-6-6 6 6-6 6"/>,
  refresh:<><path d="M20 11a8 8 0 1 0-2 6m2-13v7h-7"/></>,
}
export function CommunityIcon({name,size=22}){return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]||icons.arrow}</svg>}
const fullName=p=>[p?.nombre,p?.apellido].filter(Boolean).join(' ').trim()||'Integrante PR'
const positions=[[50,12],[83,31],[83,69],[50,88],[17,69],[17,31]]
function NetworkMap({friends,user,viewProfile,goView,loading}){
 const shown=friends.filter(f=>f.id).slice(0,6)
 return <section className="prc27-orbit" aria-label="Tu círculo de amigos">
  <div className="prc27-orbit-copy"><p className="prc27-kicker"><span className="prc27-dot"/> TU RED PRIVADA</p><strong>{loading?'…':friends.length}</strong><h2>{friends.length===1?'amistad':'amistades'}</h2><button type="button" onClick={()=>goView(friends.length?'amigos':'explorar')}>{friends.length?'Explorar mi círculo':'Encontrar amigos'} <CommunityIcon name="arrow" size={14}/></button></div>
  <div className="prc27-orbit-graphic">
   <svg viewBox="0 0 100 100" className="prc27-orbit-wires" aria-hidden="true">
    <defs><radialGradient id="prc27-orbit-fade"><stop stopColor="#DFFF00" stopOpacity=".25"/><stop offset="1" stopColor="#DFFF00" stopOpacity="0"/></radialGradient></defs>
    <circle cx="50" cy="50" r="49" fill="url(#prc27-orbit-fade)"/>
    {[17,29,43].map(r=><circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#B8C4A8" strokeOpacity=".23" strokeWidth=".35"/>)}
    <circle cx="50" cy="50" r="43" className="prc27-orbit-sweep" fill="none" stroke="#DFFF00" strokeWidth=".65" strokeDasharray="3 20"/>
    {shown.map((f,i)=><path key={f.id} d={`M50 50 L${positions[i][0]} ${positions[i][1]}`} className="prc27-connection" style={{animationDelay:`${i*.22}s`}}/>)}
   </svg>
   <div className="prc27-orbit-me" aria-label="Vos"><ProfileAvatar profile={user} badge={false} rounded="rounded-full" className="h-full w-full"/><small>VOS</small></div>
   {shown.map((f,i)=><button key={f.id} type="button" className="prc27-orbit-person" style={{left:positions[i][0]+'%',top:positions[i][1]+'%'}} onClick={()=>viewProfile(f.id)} aria-label={'Ver perfil de '+fullName(f)} title={fullName(f)}><ProfileAvatar profile={f} badge={false} rounded="rounded-full" className="h-full w-full"/></button>)}
   {!shown.length&&<div className="prc27-orbit-empty" aria-hidden="true"><CommunityIcon name="orbit" size={25}/></div>}
  </div>
 </section>
}
export function CommunityHero2027(){
 return <section className="prc27-social-banner" aria-label="Comunidad Punta Rollers">
  <div className="prc27-banner-art" aria-hidden="true"><div className="prc27-banner-stripe"/><div className="prc27-banner-orbit one"/><div className="prc27-banner-orbit two"/><div className="prc27-banner-orbit three"/><span>PR</span><i/></div>
  <div className="prc27-social-banner-copy"><span className="prc27-banner-edition">SOCIAL CLUB <b>2027</b></span><h2>CONEXIÓN<br/><em>EN PISTA.</em></h2><p>El lugar donde rueda tu gente</p></div>
 </section>
}
export function MeetupFeature2027({goView,openMeetupCreator}){
 return <section className="prc27-meetup-feature" aria-label="PR Meet Up">
  <svg className="prc27-meetup-track" viewBox="0 0 220 160" aria-hidden="true"><g fill="none" stroke="currentColor" strokeLinecap="round">{[0,1,2,3,4,5].map(i=><path key={i} d={`M${70+i*10} 165 C${0+i*11} 90 ${165+i*10} 115 ${113+i*11} 50 S${166+i*10} -12 ${260+i*9} 15`} strokeWidth="1.4"/>)}</g><path d="M110 162 C38 90 210 115 157 50 S208 -12 298 15" className="prc27-meetup-track-shine" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="8 35"/></svg>
  <div className="prc27-meetup-copy"><span className="prc27-meetup-label"><CommunityIcon name="route" size={17}/> PR MEET UP</span><h2>¿Quién sale<br/>a patinar?</h2><p>Armá una rolleada, invitá a tu gente y salgan juntos</p></div>
  <div className="prc27-meetup-actions"><button type="button" onClick={openMeetupCreator}><CommunityIcon name="plus" size={19}/> Crear salida</button><button type="button" onClick={()=>goView('meetup')}>Ver salidas <CommunityIcon name="arrow" size={17}/></button></div>
 </section>
}
export function Community2027Home({friends,requestCount,unreadMessages,user,viewProfile,goView,navigate,loading,refreshCommunity,manualRefreshing,openMeetupCreator}){
 return <>
  <CommunityHero2027/>
  <MeetupFeature2027 {...{goView,openMeetupCreator}}/>
  <NetworkMap {...{friends,user,viewProfile,goView,loading}}/>
  {requestCount>0&&<button type="button" className="prc27-request" onClick={()=>goView('solicitudes')}><CommunityIcon name="groups" size={20}/><span><b>{requestCount} {requestCount===1?'solicitud pendiente':'solicitudes pendientes'}</b><small>Alguien quiere sumarse a tu círculo</small></span><CommunityIcon name="arrow" size={18}/></button>}
  <div className="prc27-moments"><PRMomentsRail currentProfileId={user?.id}/></div>
  <button type="button" className="prc27-compose" onClick={()=>goView('compose')}><ProfileAvatar profile={user} badge={false} className="h-11 w-11" rounded="rounded-[13px]"/><span><b>Compartí algo con tu círculo</b><small>Foto, video, texto o álbum</small></span><i><CommunityIcon name="plus" size={24}/></i></button>
  <nav className="prc27-quicklinks" aria-label="Accesos sociales">
   <button type="button" onClick={()=>goView('albums')}><i><CommunityIcon name="photo"/></i><b>Álbumes</b><small>Recuerdos</small></button>
   <button type="button" onClick={()=>goView('groups')}><i><CommunityIcon name="groups"/></i><b>Groups</b><small>Grupos PR</small></button>
   <button type="button" onClick={()=>navigate('/app/mensajes')}><i><CommunityIcon name="chat"/>{unreadMessages>0&&<em>{unreadMessages>99?'99+':unreadMessages}</em>}</i><b>Mensajes</b><small>Tu chat</small></button>
   <button type="button" onClick={()=>goView('explorar')}><i><CommunityIcon name="search"/></i><b>Explorar</b><small>Conexiones</small></button>
  </nav>
  <div className="prc27-feedhead"><div><p className="prc27-kicker">ACTIVIDAD DE AMIGOS</p><h2>En tu círculo<span>.</span></h2><p>Publicaciones privadas y recuerdos compartidos</p></div><button type="button" disabled={manualRefreshing} aria-label="Actualizar Comunidad" className="pr-network-icon" onClick={refreshCommunity}><CommunityIcon name="refresh" size={21}/></button></div>
 </>
}
export function EditionProfileCard({profile,busy,onSendRequest,onCancelRequest,onAcceptRequest,onRejectRequest,onRemoveFriend,onMessageFriend,onViewProfile}){
 const r=profile.relationship_status||'none'
 const full=fullName(profile)
 return <article className="prc27-person-card">
  <div className="prc27-person-identity"><ProfileAvatar profile={profile} badge={false} rounded="rounded-[18px]" className="h-[68px] w-[68px]"/><div><h3>{full} {profile.verificado&&<VerifiedBadge size={17}/>}</h3><p>{profile.ciudad||'Punta Rollers'}{Number(profile.mutual_count)>0?' · '+profile.mutual_count+' en común':''}</p>{r==='friend'&&<span className="prc27-connected"><i/> En tu círculo</span>}{r==='incoming'&&<span className="prc27-connected"><i/> Solicitud recibida</span>}{r==='outgoing'&&<span className="prc27-connected"><i/> Solicitud enviada</span>}</div></div>
  {profile.sobre_mi&&<p className="prc27-person-bio">{profile.sobre_mi}</p>}
  <div className="prc27-person-actions">
   {r==='friend'?<><button type="button" className="prc27-person-primary" onClick={()=>onViewProfile(profile.id)}>Ver perfil <CommunityIcon name="arrow" size={16}/></button><button type="button" aria-label={'Enviar mensaje a '+full} onClick={()=>onMessageFriend(profile.id)}><CommunityIcon name="chat" size={20}/></button><button type="button" aria-label={'Eliminar amistad con '+full} disabled={busy} onClick={()=>onRemoveFriend(profile.id)}>···</button></>:r==='incoming'?<><button type="button" disabled={busy} onClick={()=>onRejectRequest(profile.request_id)}>Ahora no</button><button type="button" disabled={busy} className="prc27-person-primary" onClick={()=>onAcceptRequest(profile.request_id)}>Aceptar</button></>:r==='outgoing'?<button type="button" disabled={busy} className="prc27-person-wide" onClick={()=>onCancelRequest(profile.request_id)}>Cancelar solicitud</button>:<button type="button" disabled={busy} className="prc27-person-primary" onClick={()=>onSendRequest(profile.id)}><CommunityIcon name="plus" size={17}/> Sumar a mi círculo</button>}
  </div>
 </article>
}
export function CircleFeedFilters({value,onChange}){return <nav className="prc27-feedfilters" aria-label="Filtrar actividad">{[['all','Todo'],['post','Publicaciones'],['album','Álbumes']].map(([id,label])=><button type="button" key={id} aria-pressed={value===id} onClick={()=>onChange(id)}>{label}</button>)}</nav>}

export function CirclePostGallery({media}) {
 const [selected,setSelected]=useState(null),touch=useRef(null)
 const items=(media||[]).filter(m=>m?.url)
 if(!items.length)return null
 const move=delta=>setSelected(i=>i===null?null:Math.max(0,Math.min(items.length-1,i+delta)))
 return <><div className={'prc27-photo-grid '+(items.length===1?'prc27-photo-single':'')}>
 {items.map((m,i)=><div key={m.id||i} className="prc27-photo-tile"><CommunityPhoto src={m.url}/><button type="button" aria-label={'Ampliar foto '+(i+1)+' de '+items.length} onClick={()=>setSelected(i)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/></svg></button></div>)}
 </div>{selected!==null&&items[selected]&&<PRModal label="Fotos de la publicación" onDismiss={()=>setSelected(null)} closeOnBackdrop className="prc27-photo-dialog">
 <div className="prc27-photo-dialog-inner" onKeyDown={e=>{if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1)}} onTouchStart={e=>{touch.current=e.touches[0]?.clientX??null}} onTouchEnd={e=>{const start=touch.current;touch.current=null;if(start===null)return;const dx=e.changedTouches[0]?.clientX-start;if(Math.abs(dx)>45)move(dx<0?1:-1)}}>
 <div className="prc27-photo-bar"><strong>{selected+1} / {items.length}</strong><button type="button" autoFocus aria-label="Cerrar fotos" onClick={()=>setSelected(null)}>×</button></div>
 <CommunityFullPhoto key={items[selected].url} src={items[selected].url}/>
 {items.length>1&&<div className="prc27-photo-controls"><button type="button" disabled={selected===0} onClick={()=>move(-1)} aria-label="Foto anterior">←</button><span>{selected+1} de {items.length}</span><button type="button" disabled={selected===items.length-1} onClick={()=>move(1)} aria-label="Foto siguiente">→</button></div>}
 </div></PRModal>}</>
}
