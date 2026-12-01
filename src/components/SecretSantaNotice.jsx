import {useEffect,useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {useAuth} from '../lib/auth'
import {supabase} from '../lib/supabase'
import {useDecemberNavigation,isSantaAudience} from '../lib/prDecemberNavigation'
import './secretSantaBanner.css'

const santaBannerArt='/premios/pr-secret-santa-banner-2026.png'
function SantaBanner({title,invite,reveal,participating,drawn}){
 const [artReady,setArtReady]=useState(false)
 const cta=reveal?'Abrí tu regalo':participating?'Ver mi carta':invite?'Completá tu carta':'Ver PR Secret Santa'
 return <div className="pr-page pr-santa-banner-shell"><Link to="/app/secret-santa" className={"pr-santa-banner"+(invite&&artReady?" pr-santa-banner-has-art":"")} aria-label={title+' · PR Secret Santa · '+cta}>
 <div className="pr-santa-banner-content"><p className="pr-santa-banner-kicker">PR SECRET SANTA · 2026 ✦</p><h2>{title}</h2><p className="pr-santa-banner-description">{invite?'Participá del amigo invisible de Punta Rollers':reveal?'Descubrí a quién te toca sorprender':participating?'Tu participación está confirmada':drawn?'El sorteo ya se realizó':'Una Navidad sobre ruedas'}</p><span className="pr-santa-banner-cta">{cta} <span aria-hidden="true">→</span></span><p className="pr-santa-banner-date">16 de diciembre · 19:30 h</p></div>
 <svg className="pr-santa-banner-illustration" viewBox="0 0 220 190" aria-hidden="true"><defs><linearGradient id="santa-banner-paper" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff2d8"/><stop offset="1" stopColor="#c68e78"/></linearGradient><linearGradient id="santa-banner-wax"><stop stopColor="#e05762"/><stop offset=".55" stopColor="#8d112e"/><stop offset="1" stopColor="#490a1e"/></linearGradient></defs><g fill="#f3c278"><path d="M25 30l3 9 9 3-9 3-3 9-3-9-9-3 9-3zM185 18l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><circle cx="193" cy="138" r="3"/><circle cx="39" cy="157" r="2"/></g><g transform="rotate(-13 111 97)"><rect x="24" y="49" width="174" height="111" rx="7" fill="#27101d" opacity=".6" transform="translate(4 7)"/><rect x="24" y="49" width="174" height="111" rx="7" fill="url(#santa-banner-paper)" stroke="#f5c9a6"/><path d="M25 156l63-57m109 57-63-57" fill="none" stroke="#aa655a" strokeWidth="1.5"/><path d="M25 51l86 69 86-69" fill="#f8d7b8" stroke="#d29e84" strokeWidth="1.5"/><circle cx="111" cy="118" r="23" fill="url(#santa-banner-wax)" stroke="#f8a577" strokeWidth="1.4"/><circle cx="111" cy="118" r="17" fill="none" stroke="#edbb77" strokeWidth=".8"/><text x="111" y="124" textAnchor="middle" fill="#f7d095" fontFamily="Georgia,serif" fontSize="19" fontWeight="bold">PR</text></g><path d="M-5 181C56 126 90 210 142 170s62-52 89-32" stroke="#a90b37" strokeWidth="15" fill="none" opacity=".85"/></svg>
 {invite&&<img src={santaBannerArt} width="2172" height="724" onLoad={()=>setArtReady(true)} onError={()=>setArtReady(false)} className={'pr-santa-banner-art'+(artReady?' is-ready':'')} alt="" aria-hidden="true"/>}
 </Link></div>
}

export default function SecretSantaNotice({showPopup=true}={}){
 const {user}=useAuth(),{pathname}=useLocation(),season=useDecemberNavigation(),[state,setState]=useState(null),[modal,setModal]=useState(false)
 const key='pr-santa-2026-'+user?.id
 useEffect(()=>{let live=true;setState(null);setModal(false);if(!season||!isSantaAudience(user))return;async function refresh(){try{const {data,error}=await supabase.rpc('pr_santa_state');if(!live||error)return;setState(data);const e=data?.event,m=data?.mine;const notice=e?.status==='drawn'&&m?.participating===true&&!m?.revealed?'reveal':e?.status==='open'&&m?.participating==null?'invite':null;if(notice&&pathname.startsWith('/app/')&&pathname!='/app/secret-santa'&&!sessionStorage.getItem(key+'-'+notice)){setModal(notice)}else setModal(false)}catch{}}refresh();const timer=setInterval(refresh,15000);window.addEventListener('focus',refresh);return()=>{live=false;clearInterval(timer);window.removeEventListener('focus',refresh)}},[season,user?.id,pathname,key])
 function close(){try{sessionStorage.setItem(key+'-'+modal,'1')}catch{}setModal(false)}
 if(!season||!state?.event?.visible||pathname==='/app/secret-santa')return null
 const e=state.event,m=state.mine||{},reveal=e.status==='drawn'&&m.participating===true
 const title=reveal?(m.revealed?'Tu amigo invisible':'¡Tu regalo misterioso está listo!'):m.participating===true?'¡Carta enviada!':e.status==='open'?'Escribile a Santa':'PR Secret Santa 2026'
 return <>{['/app/perfil','/app/perfil-clasico','/app/dashboard'].includes(pathname)&&<SantaBanner title={title} invite={e.status==='open'&&m.participating!==true} reveal={reveal} participating={m.participating===true} drawn={e.status==='drawn'}/>}
 {showPopup&&modal&&<div className="fixed inset-0 z-[145] grid place-items-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label={title}><section className="w-full max-w-sm space-y-4 rounded-[30px] border border-amber-200/30 bg-gradient-to-br from-[#153b2b] to-[#2c141a] p-6 text-center text-white shadow-2xl"><div className="text-6xl" aria-hidden="true">{modal==='reveal'?'🎁':'💌'}</div><p className="text-xs font-black tracking-widest text-amber-200">PR SECRET SANTA</p><h2 className="text-2xl font-black">{title}</h2><p className="text-sm text-white/75">{modal==='reveal'?'Santa ya hizo el sorteo. Abrí tu regalo para descubrir a quién te toca sorprender.':'La Navidad llega sobre ruedas. Sumate al amigo invisible de Punta Rollers y escribí tu carta.'}</p><Link to="/app/secret-santa" onClick={close} className="block rounded-xl bg-[#b72b3c] p-3 font-black">{modal==='reveal'?'Abrir mi regalo':'Escribir mi carta'}</Link><button onClick={close} className="w-full p-2 text-sm text-white/70">Ahora no</button></section></div>}</>
}
