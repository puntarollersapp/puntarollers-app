import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {useAuth} from '../../lib/auth'
import {supabase} from '../../lib/supabase'
import {meetupLevelLabel,upcomingMeetups} from './meetupEdition2027'
import './meetup-edition-2027.css'

const dateFormat=new Intl.DateTimeFormat('es-UY',{timeZone:'America/Montevideo',weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
export default function MeetupFeed2027({ownerPreview=false,enabled=true}){
 const {user}=useAuth()
 // Data always comes from the existing authenticated, audience-checked server function.
 return enabled&&user?.id?<MeetupFeedSession key={user.id} ownerPreview={ownerPreview}/>:null
}
function MeetupFeedSession({ownerPreview}){
 const [snapshot,setSnapshot]=useState(null),[expanded,setExpanded]=useState(false)
 useEffect(()=>{let live=true,running=false
  const load=async()=>{if(running||document.visibilityState==='hidden')return;running=true;try{const {data,error}=await supabase.rpc('pr_meetup_list');if(live)setSnapshot(error?null:data)}catch{if(live)setSnapshot(null)}finally{running=false}}
  void load();const timer=window.setInterval(load,45000)
  window.addEventListener('focus',load);window.addEventListener('pr-meetup-changed',load);window.addEventListener('pr-notifications-changed',load);document.addEventListener('visibilitychange',load)
  return()=>{live=false;clearInterval(timer);window.removeEventListener('focus',load);window.removeEventListener('pr-meetup-changed',load);window.removeEventListener('pr-notifications-changed',load);document.removeEventListener('visibilitychange',load)}
 },[])
 if(snapshot?.eligible!==true)return null
 const items=upcomingMeetups(snapshot.items,Date.now(),ownerPreview)
 if(!ownerPreview&&!items.length)return null
 return <section className="prc27-feed-meetups" aria-label="Salidas de PR Meet Up">
  <header><div><span className="prc27-feed-meetup-kicker"><i/> PR MEET UP</span><h2>Nos vemos en la pista.</h2><p>Salidas organizadas por la comunidad</p></div><Link to="/app/comunidad?tab=meetup">Ver salidas ↗</Link></header>
  {items.length?<>
   {(expanded?items:items.slice(0,2)).map(m=><article key={m.id} className="prc27-feed-meetup-card">
    <div className="prc27-feed-meetup-stats"><span>{meetupLevelLabel(m.skill_level)}</span><span>{m.invited&&!m.joined?'TE INVITARON':m.audience==='friends'?'TU CÍRCULO':'COMUNIDAD'}</span></div>
    <div className="prc27-feed-meetup-date">{dateFormat.format(new Date(m.starts_at))}</div>
    <h3>{m.title}</h3><p>{m.meeting_point}</p>
    <div className="prc27-feed-meetup-bottom"><div>{m.organizer?.photo?<img src={m.organizer.photo} alt="" loading="lazy"/>:<span className="prc27-feed-meetup-initial">{m.organizer?.name?.[0]||'PR'}</span>}<span><b>{m.organizer?.name||'Integrante PR'}</b><small>{m.count}/{m.capacity} participantes{m.distance_km!=null?' · '+m.distance_km+' km':''}</small></span></div><Link to={'/app/comunidad?tab=meetup&meetup='+encodeURIComponent(m.id)}>{m.joined||m.mine?'Ver salida':'Ver e inscribirme'} ↗</Link></div>
   </article>)}
   {items.length>2&&<button type="button" aria-expanded={expanded} className="prc27-feed-meetup-more" onClick={()=>setExpanded(v=>!v)}>{expanded?'Mostrar menos':'Ver las '+items.length+' salidas'}</button>}
  </>:<p className="prc27-feed-meetup-empty">Todavía no hay próximas salidas para tu círculo.</p>}
  {ownerPreview&&<Link className="prc27-feed-meetup-create" to="/app/comunidad?tab=meetup&meetupCreate=1">＋ Crear una salida</Link>}
 </section>
}
