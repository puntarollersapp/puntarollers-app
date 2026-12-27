import { useTopRankingClosed } from '../lib/useTopRankingClosed.js'
import { Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { AWARDS_REMINDER_NEWS_ID } from '../lib/rollerfeedDecemberNews'
import RollerFeedDecemberArt,{decemberNewsType,splitNewsCoupon,NewsCoupon,PowerSlideFlyerCarousel} from './RollerFeedDecemberArt'


function ClassAttendeeGrid({count,people}) {
  const confirmed=Math.max(0,Math.trunc(Number(count)||0))
  if(!confirmed)return null
  const visible=(Array.isArray(people)?people:[]).filter(person=>person?.photo_url).slice(0,confirmed)
  const hidden=Math.max(0,confirmed-visible.length)
  return <ul className="mt-3 flex flex-wrap items-start justify-center gap-x-2 gap-y-3" aria-label="Asistentes confirmados">
    {visible.map((person,index)=><li key={index} className="flex w-[76px] min-w-0 flex-col items-center gap-1.5 px-0.5 py-1">
      <img src={person.photo_url} alt="" width="40" height="40" loading="lazy" className="h-10 w-10 rounded-full border-2 border-amber-300/45 bg-[#322231] object-cover"/>
      <span className="w-full break-words text-center text-[11px] font-bold leading-tight text-amber-50">{person.display_name||'Asistente PR'}</span>
    </li>)}
    {Array.from({length:Math.min(hidden,12)},(_,index)=><li key={'hidden-'+index} aria-label="Asistente confirmado sin foto visible" className="mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-amber-300/30 bg-[#392b39] text-amber-100/80">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/></svg>
    </li>)}
    {hidden>12&&<li aria-label={(hidden-12)+' asistentes más sin foto visible'} className="mt-1 grid h-10 w-10 place-items-center rounded-full border-2 border-amber-300/30 bg-[#392b39] text-[10px] font-bold text-amber-100">+{hidden-12}</li>}
  </ul>
}

export default function NewsInteractive({ item, uid, onImage }) {
  const topRankingClosed = useTopRankingClosed()
  const decor=decemberNewsType(item.id)
  const awardsReminder=item.id===AWARDS_REMINDER_NEWS_ID
  const {text:body,code}=splitNewsCoupon(item.body,decor)
  const [classRsvp,setClassRsvp]=useState(null)
  const [options,setOptions]=useState([])
  const [responses,setResponses]=useState([])
  const [attendeeAvatars,setAttendeeAvatars]=useState([])
  const [busy,setBusy]=useState(false)
  const [reactions,setReactions]=useState([])
  const [comments,setComments]=useState([])
  const [people,setPeople]=useState([])
  const [draft,setDraft]=useState('')
  const commentField=useRef(null)
  const [error,setError]=useState('')
  useEffect(()=>{
    if(decor!=='class'||!uid)return
    let active=true
    supabase.rpc('pr_feed_dec16_rsvp',{p_attending:null,p_show_avatar:null}).then(({data,error})=>{
      if(!active)return
      if(error)setError('No se pudo consultar la asistencia.')
      else setClassRsvp(data)
    })
    return()=>{active=false}
  },[item.id,decor,uid])
  async function respondClass(attending) {
    if(!uid||busy)return
    setBusy(true);setError('')
    // Confirming shows a shareable avatar by default. Keep existing choices and let the server enforce eligibility.
    const showAvatar=attending&&!classRsvp?.attending&&classRsvp?.can_share_avatar?true:null
    const {data,error}=await supabase.rpc('pr_feed_dec16_rsvp',{p_attending:attending,p_show_avatar:showAvatar})
    if(error)setError('No se pudo guardar tu respuesta. Probá nuevamente.')
    else setClassRsvp(data)
    setBusy(false)
  }
  useEffect(()=>{
    if(decor==='class')return
    if(item.kind!=='poll' && !(item.kind==='event' && item.allow_rsvp)) return
    let alive=true
    Promise.all([
      item.kind==='poll' ? supabase.from('pr_feed_news_options').select('id,label,sort_order').eq('news_id',item.id).order('sort_order') : Promise.resolve({data:[]}),
      supabase.from('pr_feed_news_responses').select('voter_uid,option_id,attending').eq('news_id',item.id),
      item.kind==='event' && item.allow_rsvp ? supabase.rpc('pr_feed_news_attendee_avatars',{p_news_id:item.id}) : Promise.resolve({data:[]})
    ]).then(([a,b,c])=>{if(alive){setOptions(a.data||[]);setResponses(b.data||[]);setAttendeeAvatars(c.data||[]);if(a.error||b.error)setError('No se pudieron cargar las participaciones.')}})
    return()=>{alive=false}
  },[item.id,item.kind,item.allow_rsvp,decor])
  async function refreshSocial(){
    const [a,b,p]=await Promise.all([
      supabase.from('pr_feed_news_reactions').select('user_id,emoji').eq('news_id',item.id),
      supabase.from('pr_feed_news_comments').select('id,user_id,body,created_at').eq('news_id',item.id).order('created_at',{ascending:true}),
      supabase.rpc('pr_feed_news_comment_people',{p_news_id:item.id})
    ])
    if(!a.error)setReactions(a.data||[])
    if(!b.error)setComments(b.data||[])
    if(!p.error)setPeople(p.data||[])
  }
  useEffect(()=>{if(uid)refreshSocial()},[item.id,uid])
  async function react(emoji){
    if(!uid||busy)return
    setBusy(true);setError('')
    const ownReaction=reactions.find(r=>r.user_id===uid)
    const result=ownReaction?.emoji===emoji?await supabase.from('pr_feed_news_reactions').delete().eq('news_id',item.id).eq('user_id',uid):await supabase.from('pr_feed_news_reactions').upsert({news_id:item.id,user_id:uid,emoji},{onConflict:'news_id,user_id'})
    if(result.error)setError('No se pudo registrar la reacción.')
    else await refreshSocial()
    setBusy(false)
  }
  async function sendComment(e){
    e.preventDefault()
    if(!uid||busy||!draft.trim())return
    setBusy(true);setError('')
    const {error}=await supabase.from('pr_feed_news_comments').insert({news_id:item.id,user_id:uid,body:draft.trim()})
    if(error)setError('No se pudo publicar el comentario.')
    else {setDraft('');await refreshSocial()}
    setBusy(false)
  }
  async function deleteComment(comment){
    if(busy)return
    setBusy(true)
    const {error}=await supabase.from('pr_feed_news_comments').delete().eq('id',comment.id)
    if(error)setError('No se pudo eliminar el comentario.')
    else await refreshSocial()
    setBusy(false)
  }
  const own=responses.find(r=>r.voter_uid===uid)
  async function respond(optionId) {
    if(!uid||busy)return
    setBusy(true);setError('')
    const payload={news_id:item.id,voter_uid:uid,option_id:optionId,attending:optionId?null:true}
    const result=own && item.kind==='event'
      ? await supabase.from('pr_feed_news_responses').delete().eq('news_id',item.id).eq('voter_uid',uid)
      : await supabase.from('pr_feed_news_responses').upsert(payload,{onConflict:'news_id,voter_uid'})
    if(result.error)setError('No se pudo guardar tu respuesta. Probá nuevamente.')
    else {
      const {data,error:readError}=await supabase.from('pr_feed_news_responses').select('voter_uid,option_id,attending').eq('news_id',item.id)
      if(!readError)setResponses(data||[])
      if(item.kind==='event') {const {data:avatars}=await supabase.rpc('pr_feed_news_attendee_avatars',{p_news_id:item.id});setAttendeeAvatars(avatars||[])}
    }
    setBusy(false)
  }
  const rawImages=item.image_urls?.length?item.image_urls:(item.image_url?[item.image_url]:[])
  const logo=decor==='benefit'?item.image_url:''
  const images=(decor==='benefit'?(item.image_urls||[]):rawImages).filter(Boolean)
  return <article data-news-id={item.id} className={'overflow-hidden rounded-[22px] border '+(awardsReminder?'border-[#d5b371]/40 bg-gradient-to-b from-[#2c2115] to-[#15120e] shadow-lg':'border-white/10 bg-white/[.035]')+(decor?' rf-dc-card rf-dc-card--'+decor:'')}>
    {decor&&<RollerFeedDecemberArt type={decor} logo={logo}/>}
    {awardsReminder&&images[0]&&<div className="relative flex items-center justify-center overflow-hidden bg-gradient-to-b from-[#17140f] via-[#251c10] to-[#15120e] p-5">
      <div className="pointer-events-none absolute h-40 w-40 rounded-full bg-[#d5b371]/20 blur-3xl" aria-hidden="true"/>
      <img src={images[0]} alt="Trofeo oficial PR Awards 2026" loading="lazy" className="relative h-44 w-full max-w-56 object-contain drop-shadow-[0_12px_24px_#d8a34d55]"/>
    </div>}
    {!awardsReminder&&decor!=='benefit'&&images.length>0&&<div className="flex snap-x gap-2 overflow-x-auto bg-black/30 p-2">{images.map((url,i)=><button key={i} type="button" onClick={()=>onImage(url,item.title+' · '+(i+1))} className={images.length===1?"relative mx-auto block w-full max-w-full shrink-0 snap-center text-center":"relative min-w-[80%] shrink-0 snap-center sm:min-w-[55%]"}><img src={url} alt={item.title+' · imagen '+(i+1)} loading="lazy" className="mx-auto h-auto max-h-[440px] w-full rounded-xl object-contain"/><span className="absolute bottom-2 right-2 rounded-full border border-white/20 bg-black/75 px-2.5 py-1.5 text-[10px] font-bold text-white shadow-lg">⌕ Tocá para ampliar</span></button>)}</div>}
    <div className="p-4">
      <p className={"text-[9px] font-black uppercase tracking-[.15em] "+(awardsReminder?'text-[#d5b371]':'text-[#BBFF1F]')}>{awardsReminder?'Punta Rollers Oficial':decor?'Punta Rollers Oficial':item.kind==='poll'?'Votación':item.kind==='event'?'Evento':'Novedad'}</p>
      <h3 className={awardsReminder?"mt-2 text-xl font-black leading-tight text-[#f5e1b9]":"mt-1 font-bold text-white"}>{item.title}</h3>
      {decor==='go'?<>
        <p className="mt-2 text-sm leading-relaxed text-white/80">{topRankingClosed ? 'Diciembre fue la última vuelta del TopRanking. Terminó el' : 'Diciembre es la última vuelta del TopRanking. En enero se termina el'} <strong>podio individual de alumnos por kilómetros</strong> y el sistema de premios ligado a ese podio. Tus salidas y kilómetros se siguen registrando.</p>
        <p className="mt-3 text-sm leading-relaxed text-white/70">No es un adiós: es un cambio de pista. Lo próximo es <strong>PR GO</strong>, nuestra app para conquistar zonas en patines y jugar en equipo. ¡Preparate!</p>
        <Link to="/ranking-semanal" className="rf-dc-ranking-link"><span>{topRankingClosed ? 'Ver la transición 2027' : 'Ver el TopRanking actual'}</span><span aria-hidden="true">↗</span></Link>
      </>:body&&<p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-white/75">{body}</p>}
      {uid&&code&&<NewsCoupon code={code}/>}
      {item.link_url && /^https:\/\/[^\s]+$/i.test(item.link_url) && <a href={item.link_url} target="_blank" rel="noopener noreferrer" className={"mt-4 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-center text-sm font-black text-black "+(awardsReminder?"border-[#eacb8f] bg-[#d5b371] shadow-[0_0_20px_rgba(213,179,113,.16)]":"border-[#BBFF1F]/50 bg-[#BBFF1F] shadow-[0_0_20px_rgba(187,255,31,.12)]")}>{item.link_label||'Abrir enlace'} <span aria-hidden="true">↗</span></a>}
      {item.event_at && <p className="mt-3 text-[11px] font-bold text-[#BBFF1F]">{new Date(item.event_at).toLocaleString('es-UY',{dateStyle:'long',timeStyle:'short',timeZone:'America/Montevideo'})}</p>}
      {decor==='class'&&item.allow_rsvp&&<div className="rf-dc-attendance mt-4">
        {!classRsvp&&uid&&<p role="status" className="text-xs text-white/65">Consultando confirmaciones…</p>}
        {classRsvp&&<>
          {classRsvp.open?<button type="button" disabled={!uid||busy} onClick={()=>respondClass(!classRsvp.attending)} aria-pressed={Boolean(classRsvp.attending)} className="rounded-xl border border-[#ffc068] bg-[#1b1420] px-4 py-2.5 text-sm font-black text-[#ffdb9d] disabled:opacity-50">{classRsvp.attending?'✓ Asistiré · cancelar':'Asistir'}</button>:<p className="text-xs font-bold text-white/70">Confirmaciones cerradas</p>}
          <p className="mt-2 text-xs text-white/70" aria-live="polite">{classRsvp.count} {classRsvp.count===1?'persona confirmó':'personas confirmaron'} asistencia</p>
          <ClassAttendeeGrid count={classRsvp.count} people={classRsvp.people}/>
        </>}
      </div>}
      {decor!=='class' && item.kind==='event' && item.allow_rsvp && <div className="mt-4"><button disabled={!uid||busy} onClick={()=>respond(null)} aria-pressed={Boolean(own)} className={`rounded-xl border px-4 py-2 text-xs font-bold disabled:opacity-40 ${own?'border-[#BBFF1F] bg-[#BBFF1F] text-black':'border-[#BBFF1F]/35 text-[#BBFF1F]'}`}>{own?'✓ Asistiré · cancelar':'Asistir'}</button><p className="mt-2 text-xs text-white/50">{responses.length} {responses.length===1?'persona confirmó':'personas confirmaron'} asistencia</p>{attendeeAvatars.length>0 && <div className="mt-2 flex items-center gap-2" aria-label="Asistentes con foto de perfil visible"><div className="flex -space-x-2">{attendeeAvatars.map((person,index)=><img key={index} src={person.photo_url} alt={person.display_name||'Asistente'} title={person.display_name||'Asistente'} loading="lazy" className="h-8 w-8 rounded-full border-2 border-[#0D0303] bg-white/10 object-cover" />)}</div><span className="text-[10px] text-white/45">Asistentes</span></div>}</div>}
      {item.kind==='poll' && <div className="mt-4 space-y-2">{options.map(o=>{const count=responses.filter(r=>r.option_id===o.id).length;return <button key={o.id} type="button" disabled={!uid||busy} onClick={()=>respond(o.id)} className={`w-full rounded-xl border p-3 text-left text-xs disabled:opacity-50 ${own?.option_id===o.id?'border-[#BBFF1F] bg-[#BBFF1F]/10 text-[#BBFF1F]':'border-white/15 bg-black/25 text-white/75'}`}><span className="flex justify-between gap-2"><span>{o.label}</span><span>{count} votos</span></span><span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-[#BBFF1F]/70" style={{width:`${responses.length?count/responses.length*100:0}%`}}/></span></button>})}<p className="text-[11px] text-white/45">{responses.length} votos · {own?'Tu voto quedó registrado':'Elegí una opción para votar'}</p></div>}
      <section aria-label="Reacciones y comentarios" className="mt-4 border-t border-white/10 pt-3"><p className="mb-2 text-xs font-bold text-white/80">Reaccioná</p><div className="flex flex-wrap gap-2">{['❤️','👏','🔥','😍','🙌'].map(emoji=><button key={emoji} type="button" disabled={!uid||busy} onClick={()=>react(emoji)} aria-pressed={reactions.some(r=>r.user_id===uid&&r.emoji===emoji)} className={'rf-dc-react rounded-full border px-3 py-2 text-xs disabled:opacity-40 '+(reactions.some(r=>r.user_id===uid&&r.emoji===emoji)?'border-[#FF0055] bg-[#FF0055]/20':'border-white/15')}>{emoji} {reactions.filter(r=>r.emoji===emoji).length}</button>)}</div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold text-white/80">Comentarios ({comments.length})</p>{uid&&<button type="button" onClick={()=>commentField.current?.focus()} className="rounded-full border border-white/20 bg-white/5 px-3 py-2 text-xs font-bold text-white">Comentar</button>}</div>
      <div className="mt-2 max-h-72 space-y-3 overflow-y-auto">{comments.map(comment=>{const person=people.find(p=>p.comment_id===comment.id);return <div key={comment.id} className="flex gap-2">{person?.photo_url?<img src={person.photo_url} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover"/>:<div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-xs">👤</div>}<div className="min-w-0 flex-1"><p className="text-[11px] font-bold text-white">{person?.display_name||'Alumno'}</p><p className="whitespace-pre-wrap break-words text-xs text-white/65">{comment.body}</p></div>{uid===comment.user_id&&<button type="button" disabled={busy} onClick={()=>deleteComment(comment)} className="text-[10px] text-red-300">Eliminar</button>}</div>})}</div>
      {uid&&<form onSubmit={sendComment} className="mt-3 flex gap-2"><input ref={commentField} maxLength={1000} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Escribí un comentario…" aria-label="Comentario" className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white"/><button disabled={busy||!draft.trim()} className="rounded-xl bg-[#FF0055] px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Enviar</button></form>}
      {!uid&&<p className="mt-3 text-xs text-white/55">Iniciá sesión para reaccionar o comentar.</p>}
      </section>
      {decor==='benefit'&&images.length>0&&<PowerSlideFlyerCarousel images={images} onImage={onImage}/>}
      {error && <p role="alert" className="mt-2 text-xs text-amber-200">{error}</p>}
      {!uid && (item.kind==='poll'||item.allow_rsvp) && <p className="mt-2 text-xs text-white/40">Iniciá sesión para participar.</p>}
    </div>
  </article>
}
