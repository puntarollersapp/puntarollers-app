import {useEffect,useState} from 'react'
import {Link,useLocation,useNavigate} from 'react-router-dom'
import DecemberCampaignDialog from './DecemberCampaignDialog'
import {useAuth} from '../lib/auth'
import {supabase} from '../lib/supabase'
import {isSantaAudience,campaignSeason,useCampaignSeason} from '../lib/prDecemberNavigation'
import useWrappedAccess from '../lib/useWrappedAccess'
const gap=6*60*60*1000
const visited=new Set()
// A real logout starts a new visit; route changes do not.
supabase.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')visited.clear()})
const seenAt=new Map()
const get=k=>{try{return Math.max(seenAt.get(k)||0,Number(localStorage.getItem(k)||0)||0)}catch{return seenAt.get(k)||0}}
const put=(k,v)=>{seenAt.set(k,v);try{localStorage.setItem(k,String(v))}catch{}}
export default function SeasonCampaignNotice(){
 const {user}=useAuth(),uid=user?.id,location=useLocation(),{pathname}=location,navigate=useNavigate(),wrapped=useWrappedAccess(uid),season=useCampaignSeason(),[notice,setNotice]=useState(null)
 const requestedPreview=new URLSearchParams(location.search).get('pr-popup')
 const owner=uid==='admin-claudio'&&user?.role==='admin'
 const previewKind=owner&&pathname==='/app/perfil'&&['invite','wrapped','reveal'].includes(requestedPreview)?requestedPreview:null
 function closePreview(){const params=new URLSearchParams(location.search);params.delete('pr-popup');navigate({pathname,search:params.toString()?'?'+params.toString():'',hash:location.hash},{replace:true})}
 useEffect(()=>{setNotice(null)},[uid,season,previewKind,pathname])
 useEffect(()=>{
  if(previewKind||!uid||!pathname.startsWith('/app/')||['/app/voice','/app/secret-santa','/app/wrapped'].includes(pathname))return
  let live=true,running=false
  async function check(){
   if(!live||running||document.visibilityState==='hidden'||document.querySelector('[role="dialog"][aria-modal="true"]'))return
   const now=Date.now()
   if(!season||campaignSeason(now)!==season)return
   if(owner&&season==='november'){
    if(pathname!=='/app/perfil')return
    const prefix='pr-owner-popup-review-2026-v1:'+uid+':'
    const kind=['invite','wrapped'].find(k=>!get(prefix+k))
    if(kind&&live){put(prefix+kind,Date.now());setNotice({kind,uid,season,preview:true})}
    return
   }
   if(season==='november'&&visited.has(uid+':'+season))return
   running=true
   try{
    let next=null
    if(season==='november'){
     const{data,error}=await supabase.rpc('pr_november_reminder_status')
     if(!error&&data&&(data.feedback_pending||data.nomination_open))next={kind:'november',...data}
    }else{
     const onboarding=await supabase.rpc('pr_new_student_state');if(onboarding.error||!onboarding.data)return;const newStudent=onboarding.data.new_student===true
     const key='pr-december-notice-v2:'+uid+':',last=get(key+'last')
     const replay=uid==='alumno-48942597'&&!get(key+'invite-replay-20261201')
     if(!replay&&now-last<gap)return
     if(isSantaAudience(user)){
      const{data,error}=await supabase.rpc('pr_santa_state')
      if(error&&error.code!=='42501')return
      if(data?.event?.visible&&data.event.status==='drawn'&&data.mine?.participating===true&&!data.mine.revealed&&!get(key+'reveal'))next={kind:'reveal'}
      else if(!newStudent&&data?.event?.visible&&data.event.status==='open'&&data.mine?.participating==null&&(replay||!get(key+'invite')))next={kind:'invite'}
     }
     if(!next&&!newStudent&&wrapped?.open&&!get(key+'wrapped')&&now-last>=gap)next={kind:'wrapped'}
     if(next){const forced=replay&&next.kind==='invite';if(!live||campaignSeason()!==season||(!forced&&(get(key+next.kind)||Date.now()-get(key+'last')<gap))||document.querySelector('[role="dialog"][aria-modal="true"]'))return;if(forced)put(key+'invite-replay-20261201',Date.now());put(key+'last',Date.now());put(key+next.kind,Date.now())}
    }
    if(next&&live&&campaignSeason()===season&&!document.querySelector('[role="dialog"][aria-modal="true"]')){if(season==='november')visited.add(uid+':'+season);setNotice({...next,uid,season})}
   }catch{/* Retry on a later visible check. */}finally{running=false}
  }
  const first=setTimeout(check,1800),timer=setInterval(check,30000)
  window.addEventListener('focus',check);document.addEventListener('visibilitychange',check)
  return()=>{live=false;clearTimeout(first);clearInterval(timer);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check)}
 },[uid,pathname,season,wrapped?.open,previewKind,owner])
 if(previewKind)return <DecemberCampaignDialog key={'preview-'+previewKind} kind={previewKind} preview onClose={closePreview}/>
 if(!notice||notice.uid!==uid||notice.season!==season||campaignSeason()!==season)return null
 const close=()=>setNotice(null),kind=notice.kind,isNov=kind==='november',isWrapped=kind==='wrapped'
 if(!isNov)return <DecemberCampaignDialog key={kind} kind={kind} preview={notice.preview===true} onClose={close}/>
 return <div role="dialog" aria-modal="true" aria-label={isNov?'Novedades Punta Rollers':isWrapped?'PR Wrapped 2026':'PR Secret Santa'} className="fixed inset-0 z-[150] grid place-items-center bg-black/85 p-4"><section className={'max-h-[85vh] w-full max-w-sm space-y-4 overflow-y-auto rounded-[30px] border p-6 text-center text-white shadow-2xl '+(isNov?'border-violet-400/40 bg-[#191A20]':isWrapped?'border-fuchsia-300/35 bg-gradient-to-br from-[#291249] to-[#171326]':'border-amber-200/30 bg-gradient-to-br from-[#153b2b] to-[#2c141a]')}>
 {isNov?<><p className="text-xs font-black tracking-widest text-violet-300">NOVEDADES · PUNTA ROLLERS</p>{notice.feedback_pending&&<><h2 className="text-2xl font-black">¡Tu opinión nos importa!</h2><p className="text-sm text-white/75">Completá Feedback y contanos cómo podemos mejorar tu experiencia.</p><Link to="/app/voice" onClick={close} className="block rounded-xl bg-violet-600 p-3 font-bold">Dar mi opinión</Link></>}{notice.nomination_open&&<><h3 className="text-xl font-black text-amber-300">🏆 ¡Últimos días para nominar!</h3><p className="text-sm text-white/75">Elegí a tus candidatos de PR Awards antes del 1 de diciembre.</p><Link to="/pr-awards" onClick={close} className="block rounded-xl bg-amber-300 p-3 font-black text-black">Participar en PR Awards</Link></>}</>:<><div className="text-6xl" aria-hidden="true">{isWrapped?'✨':kind==='reveal'?'🎁':'💌'}</div><p className="text-xs font-black tracking-widest text-amber-200">{isWrapped?'PR WRAPPED 2026':'PR SECRET SANTA · NAVIDAD 2026'}</p><h2 className="text-3xl font-black">{isWrapped?'Tu año sobre ruedas.':kind==='reveal'?'¡Descubrí a tu amigo invisible!':'Escribile tu carta a Santa'}</h2><p className="text-sm leading-relaxed text-white/80">{isWrapped?'Descubrí tus logros, tus momentos y todo lo que viviste en Punta Rollers durante 2026.':kind==='reveal'?'Ya podés ver a quién te toca regalarle y leer su carta.':'Sumate al amigo invisible. Contá tus gustos en una carta para que la persona que te regale sepa qué elegir.'}</p><Link to={isWrapped?'/app/wrapped':'/app/secret-santa'} onClick={close} className={'block rounded-xl p-4 font-black '+(isWrapped?'bg-fuchsia-600':'bg-[#b72b3c]')}>{isWrapped?'Ver mi Wrapped':kind==='reveal'?'Abrir mi regalo':'Escribir mi carta'}</Link></>}
 <button type="button" onClick={close} className="w-full p-2 text-sm text-white/70">Ahora no</button></section></div>
}
