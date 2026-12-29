import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { bridgeOrigin, crestPaths, houses, readStandings } from '../../pages/PRGo'
import { supabase } from '../../lib/supabase'
import { noticeDate, rollerFeedTarget, useRollerFeedNotices } from '../../lib/prRollerFeedNotices'
import { usePRCardBenefits } from '../../lib/usePRCardBenefits'
import { useCard2027 } from '../prcard/Card2027'

const GO_PATH='/app/pr-go?vista=lanzamiento'
export const GO_MARK='/prgo-art/prgo-loader-logo.png'
const CARD_ART='/premios/pr-smart-pass-2027-front.png'

export function useProfilePilot(authId) {
  const [frame,setFrame]=useState(null)
  const [result,setResult]=useState(null)
  useEffect(()=>{
    if(!authId||!frame)return
    const controller=new AbortController()
    let pending=false
    async function refresh(){
      if(controller.signal.aborted||pending||document.hidden)return
      pending=true
      try{
        const {data,error}=await supabase.auth.getSession()
        const session=data?.session
        if(controller.signal.aborted)return
        if(error||session?.user?.id!==authId||!session.access_token){setResult({authId,status:'error'});return}
        const response=await readStandings(frame.contentWindow,session.access_token,controller.signal)
        if(!controller.signal.aborted){
          const team=houses.find(item=>item.id===String(response.me.teamId||'').toLowerCase())||null
          setResult({authId,status:'ok',team})
        }
      }catch{if(!controller.signal.aborted)setResult({authId,status:'error'})}
      finally{pending=false}
    }
    refresh()
    window.addEventListener('focus',refresh)
    const timer=window.setInterval(refresh,60000)
    const {data:authListener}=supabase.auth.onAuthStateChange((event,session)=>{
      if(event==='SIGNED_OUT'||(session?.user?.id&&session.user.id!==authId)){controller.abort();setResult(null)}
    })
    return()=>{controller.abort();window.clearInterval(timer);window.removeEventListener('focus',refresh);authListener?.subscription?.unsubscribe()}
  },[authId,frame])
  return {setFrame,state:result?.authId===authId&&result?result:{status:authId?'loading':'off'}}
}

export function PilotFrame({ authId, setFrame }) {
  return authId?<iframe ref={setFrame} hidden title="Conexión privada con PR GO" src={bridgeOrigin+'/?bridge=standings'} referrerPolicy="no-referrer"/>:null
}

function Crest({ team }) {
  if(!team)return null
  return <svg viewBox="0 0 200 200" aria-hidden="true" style={{color:team.color}}><g fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"><path d={'M100 13 169 52v84l-69 49-69-49V52Z '+crestPaths[team.id]}/>{team.id==='pink'&&[66,88,110,132].map(x=><circle key={x} cx={x} cy="144" r="7"/>)}</g></svg>
}

export function PilotCover({ state }) {
  return <Link to={GO_PATH} className="pr-summer27-pilotCover" aria-label={state.team?'PR GO · Gimnasio '+state.team.name:'Abrir PR GO'}><img src={GO_MARK} alt=""/><Crest team={state.team}/></Link>
}

export function PilotPanel({ state }) {
  const label=state.status==='ok'?'Conexión correcta':state.status==='loading'?'Comprobando conexión…':state.status==='error'?'Conexión no verificada' :'En preparación'
  return <article className="pr-summer27-clubCard pr-summer27-club--go"><div className="pr-summer27-pilotHero"><img src={GO_MARK} alt="Logo de PR GO"/><Crest team={state.team}/></div><h3>PR GO</h3><p className={'pr-summer27-connection pr-summer27-connection--'+state.status}><span aria-hidden="true">{state.status==='ok'?'✓':state.status==='error'?'×':'·'}</span>{label}</p>
    {state.team?<p><strong>Gimnasio {state.team.name}</strong></p>:state.status==='ok'?<p>Sin gimnasio asignado.</p>:<p>{state.status==='off'?'Disponible cuando finalice el piloto.':'Consultá tu acceso al piloto.'}</p>}
    <Link className="pr-summer27-outline" to={GO_PATH}>Abrir PR GO ↗</Link></article>
}

function activeBenefits(primary, existing) {
  const seen=new Set()
  return [...primary,...existing].filter(item=>{
    if(!item||item.active===false)return false
    const key=String(item.title||item.brand||item.commerce||'').toLowerCase().trim()
    if(!key||seen.has(key))return false
    seen.add(key)
    return true
  }).sort((a,b)=>{
    const priority=item=>/\bpowerly\b/i.test([item.title,item.brand,item.commerce].join(' '))?2:item.featured?1:0
    return priority(b)-priority(a)
  })
}

export function SummerCard({ profile }) {
  const card=useCard2027(Boolean(profile?.id))
  const legacy=usePRCardBenefits(Boolean(profile?.id))
  const benefits=activeBenefits(card.eligible&&Array.isArray(card.benefits)?card.benefits:[],legacy.eligible?legacy.benefits:[])
  const strip=useRef(null)
  const step=(direction)=>strip.current?.scrollBy({left:direction*strip.current.clientWidth*.86,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
  return <article className="pr-summer27-clubCard pr-summer27-club--card pr-summer27-member" aria-label="PR Card Member Privileges">
    <div className="pr-summer27-cardHero"><div><p className="pr-summer27-kicker">PR CARD · MEMBER PRIVILEGES</p><h3>Beneficios activos</h3><p>{benefits.length ? benefits.length+' '+(benefits.length===1?'beneficio disponible':'beneficios disponibles') : legacy.loading?'Consultando el catálogo…':'Abrí Mi PR para consultar tu tarjeta.'}</p></div><Link to="/app/prcard" className="pr-summer27-cardStage" aria-label="Abrir mi PR Card"><div className="pr-summer27-floatingCard"><span className="pr-summer27-cardEdge" aria-hidden="true"/><div className="pr-summer27-cardFace"><img src={CARD_ART} alt="Diseño oficial de PR Card 2027"/></div></div></Link></div>
    {benefits.length>0&&<><div className="pr-summer27-carouselTools"><span>Deslizá para ver más</span><button type="button" onClick={()=>step(-1)} aria-label="Beneficio anterior">‹</button><button type="button" onClick={()=>step(1)} aria-label="Beneficio siguiente">›</button></div><ul className="pr-summer27-benefits" ref={strip}>{benefits.map((item,index)=><li key={(item.id||item.title)+'-'+index}>
      {item.logo&&<img src={item.logo} alt=""/>}<div><small>{/\bpowerly\b/i.test([item.title,item.brand,item.commerce].join(' '))?'DESTACADO':item.commerce||'BENEFICIO PR'}</small><strong>{item.brand||item.commerce||item.title}</strong><p>{item.offer_primary||item.title}</p></div>
    </li>)}</ul></>}
    <Link className="pr-summer27-outline" to="/app/prcard">Ver condiciones y canjear ↗</Link>
  </article>
}

const HISTORY=[
  ['PR Pulse','Compará el ritmo y la constancia de tus semanas.','/app/entrenamiento#pulse','pulse'],
  ['Evolución deportiva','Cómo fue cambiando tu rendimiento sobre ruedas.','/app/entrenamiento#evolucion-deportiva','evolution'],
  ['Historial de actividad','Tus salidas, tiempos y distancias registradas.','/app/entrenamiento#historial-actividad','activity'],
  ['Shifter 2026','Resultados y recorrido de la temporada pasada.','/app/shifter','shifter'],
  ['Tomas de tiempo','Tus marcas y pruebas de nivel.','/app/evolucion','timer'],
  ['Deberes PR','Revisá entregas, correcciones y meses disponibles.','/app/tareas','tasks'],
]
export function SummerVector({ type }) {
  const paths={pulse:'M3 13h4l3-7 4 12 3-6h4',evolution:'M4 19V5m0 14h16M7 14l4-4 3 2 5-6m-4 0h4v4',activity:'M4 18c2-8 8 0 10-6l2-5m-3 1 4-4 4 3M8 14l-1 7',shifter:'M6 21V3m0 2h13l-3 4 3 4H6M9 5v8m3-8v8m3-8v8',timer:'M12 8v5l3 2M8 3h8m-4 2v2m8 4a8 8 0 1 1-16 0 8 8 0 0 1 16 0z',tasks:'M7 4h10l3 3v13H4V4zm3 6h7m-7 4h7m-7 3h5M6 9l1 1 2-2',shirt:'m8 4-5 3-2 5 5 2 1-2v9h10v-9l1 2 5-2-2-5-5-3a4 4 0 0 1-8 0z',note:'M6 3h10l3 3v15H6zm3 10 2 2 5-5m-7 8h6',bell:'M10 20a2 2 0 0 0 4 0M5 17h14l-2-3V9a5 5 0 1 0-10 0v5z'}
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={paths[type]||paths.note}/></svg>
}

export function SummerHistory() {
  return <section className="pr-summer27-wall pr-summer27-history"><div className="pr-summer27-historyHero"><span aria-hidden="true">26</span><p className="pr-summer27-kicker">ARCHIVO DEPORTIVO</p><h2>Historial sobre ruedas</h2><p>Volvé a tus resultados de Shifter 2026 y explorá tu actividad, marcas y progreso registrado.</p></div><div className="pr-summer27-historyGrid">{HISTORY.map(([label,desc,to,icon])=><Link key={to} to={to}><SummerVector type={icon}/><span><strong>{label}</strong><small>{desc}</small></span><b aria-hidden="true">↗</b></Link>)}</div></section>
}

const NOTICE_KINDS=new Set(['training_approved','training_returned','training_feedback','training_plan_completed','pr_general_staff_post','pr_general_news','pr_general_class_observation'])
export function SummerNotices({ profileId }) {
  const {items,status,refresh,mark}=useRollerFeedNotices(profileId)
  const notices=items.filter(item=>NOTICE_KINDS.has(item.kind))
  return <section className="pr-summer27-wall pr-summer27-notices"><div className="pr-summer27-sectionTop"><h2>Avisos de Perfil</h2><SummerVector type="bell"/></div><p>Devoluciones y correcciones de tus profes, junto con publicaciones oficiales. Las reacciones y los mensajes siguen en Comunidad.</p>
    {status==='loading'?<p role="status">Consultando avisos…</p>:status==='error'?<button type="button" className="pr-summer27-outline" onClick={refresh}>Volver a consultar</button>:notices.length?<ul>{notices.map(item=>{
      const to=item.kind==='pr_general_class_observation'?'/app/perfil#observaciones':item.kind==='pr_general_news'?'/app/actividad#rollerfeed-novedades':rollerFeedTarget(item.kind,item.entity_id)
      return <li key={item.id}><Link to={to} onClick={()=>{if(item.id&&!item.read_at)void mark(item.id)}}><span><strong>{item.title||'Aviso de Punta Rollers'}</strong>{item.body&&<small>{item.body}</small>}</span><time dateTime={item.created_at}>{noticeDate(item.created_at)}</time>{!item.read_at&&<i aria-label="Sin leer"/>}</Link></li>
    })}</ul>:<p>No hay avisos de Perfil para mostrar.</p>}
  </section>
}
