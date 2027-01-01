import { useTopRankingClosed } from '../lib/useTopRankingClosed.js'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useEdition2027, usePrGoOwnerEdition } from '../lib/prGoLaunchOwner'
import { isOwner2027Layout } from '../lib/owner2027.js'
import PublicLayout from '../layouts/PublicLayout'
import AppLayout from '../layouts/AppLayout'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { addPrGoToRanking, readPrGoActivities } from '../lib/prSkatingSources'

const LaVueltaPreview = lazy(() => import('../features/la-vuelta/LaVueltaPreview'))

function lower(value) {
  return String(value || '').trim().toLowerCase()
}

function isRankingEligible(activity) {
  return activity && activity.eliminada !== true
}

function profileName(profile) {
  return profile?.nombre_completo || profile?.display_name || [profile?.nombre, profile?.apellido].filter(Boolean).join(' ') || 'Integrante PR'
}

function profilePhoto(profile) {
  return profile?.foto_url || profile?.photo_url || profile?.avatar_url || profile?.foto || profile?.avatar || ''
}

function buildProfileMap(profiles) {
  const map = new Map()
  ;(profiles || []).forEach((profile) => {
    if (profile?.id) map.set(String(profile.id), profile)
  })
  return map
}

function shiftDate(value, amount) {
  const date = new Date(`${value}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

function montevideoToday() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Montevideo', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short',
  }).formatToParts(new Date()).filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]))
  return { date: `${parts.year}-${parts.month}-${parts.day}`, weekday: parts.weekday, year: Number(parts.year), month: Number(parts.month) }
}

function dateRanges() {
  const now = montevideoToday()
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(now.weekday)
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday
  const currentWeekStart = shiftDate(now.date, mondayOffset)
  const monthStart = `${now.year}-${String(now.month).padStart(2, '0')}-01`
  const previousMonthEndDate = new Date(Date.UTC(now.year, now.month - 1, 0, 12))
  const previousMonthStartDate = new Date(Date.UTC(previousMonthEndDate.getUTCFullYear(), previousMonthEndDate.getUTCMonth(), 1, 12))
  const previousMonthStart = previousMonthStartDate.toISOString().slice(0, 10)
  const previousMonthEnd = previousMonthEndDate.toISOString().slice(0, 10)
  return {
    week: { start: currentWeekStart, end: now.date },
    month: { start: monthStart, end: now.date },
    previousMonth: { start: previousMonthStart, end: previousMonthEnd },
  }
}

function shortDate(value) {
  return new Intl.DateTimeFormat('es-UY', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`))
}

function longDate(value) {
  return new Intl.DateTimeFormat('es-UY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`))
}

function insideRange(value, range) {
  const stamp = new Date(value).getTime()
  if (!Number.isFinite(stamp)) return false
  const start = new Date(`${range.start}T00:00:00-03:00`).getTime()
  const end = new Date(`${range.end}T23:59:59-03:00`).getTime()
  return stamp >= start && stamp <= end
}

function makeRanking(rows, profiles, range) {
  const grouped = new Map()
  ;(rows || []).filter(isRankingEligible).filter((row) => lower(row.fuente || 'strava') === 'strava').filter((row) => insideRange(row.fecha_inicio, range)).forEach((row) => {
    const id = String(row.alumno_id || '')
    if (!id) return
    const km = Math.max(0, Number(row.distancia_metros) || 0) / 1000
    if (!km) return
    const current = grouped.get(id) || { alumnoId: id, km: 0, sessions: 0 }
    current.km += km
    current.sessions += 1
    grouped.set(id, current)
  })
  return [...grouped.values()].map((entry) => {
    const profile = profiles.get(entry.alumnoId) || {}
    return { ...entry, name: profileName(profile), photo: profilePhoto(profile) }
  }).sort((a, b) => b.km - a.km || b.sessions - a.sessions || a.name.localeCompare(b.name))
}

function initials(name) {
  return String(name || 'PR').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'PR'
}

function PodiumAvatar({ row, size = 'lg' }) {
  const dimension = size === 'xl' ? 'h-24 w-24' : size === 'sm' ? 'h-11 w-11' : 'h-20 w-20'
  if (row?.photo) return <img src={row.photo} alt={row.name} className={`${dimension} rounded-full border-4 border-black/70 object-cover shadow-[0_15px_45px_rgba(0,0,0,.35)]`} />
  return <div className={`${dimension} grid place-items-center rounded-full border-4 border-black/70 bg-gradient-to-br from-amber-400/35 via-violet-500/15 to-white/10 text-xl font-black`}>{initials(row?.name)}</div>
}

function PrizeVisual({ campaign, level, totalKm, preview = false }) {
  const target = Number(campaign?.[`prize_${level}_target_km`] || 0)
  const unlocked = !preview && target > 0 && totalKm >= target
  const revealed = campaign?.slug === 'pr-unlock-diciembre-2026' ? unlocked : level === 1 || unlocked
  const progress = Math.min(100, Math.max(0, totalKm / Math.max(1,target) * 100))
  const prize = campaign?.[`prize_${level}_title`] || 'Premio'
  const prizeImages = ['/premios/Vino.png', '/premios/Ferrerorocher.png', '/premios/Entradasdecine.png']
  return <article className={`group relative overflow-hidden rounded-[24px] border p-4 transition-colors sm:p-5 ${unlocked ? 'border-[#c9fb60]/45 bg-[#c9fb60]/[.09]' : 'border-white/10 bg-[#171c20]'}`}>
    <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-14 h-32 w-32 rounded-full bg-[#c9fb60]/[.055] blur-2xl"/>
    <div className="relative flex items-center gap-4">
      <div className={`relative grid h-[84px] w-[84px] shrink-0 place-items-center overflow-hidden rounded-[22px] border text-[39px] shadow-[inset_0_1px_0_rgba(255,255,255,.06)] ${unlocked ? 'border-[#c9fb60]/40 bg-[#c9fb60]/10' : 'border-white/10 bg-gradient-to-br from-[#30383a] to-[#111518]'}`} aria-hidden="true">
        <img src={revealed ? (campaign?.[`prize_${level}_image_url`] || prizeImages[level-1]) : '/premios/Mystery.png'} alt={revealed ? prize : 'Premio misterioso'} className="h-full w-full object-contain" loading="lazy" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-1.5"><span className="text-[10px] font-black uppercase tracking-[.16em] text-[#c9fb60]">RECOMPENSA 0{level}</span><span className={`rounded-full px-2 py-1 text-[9px] font-black uppercase ${unlocked?'bg-[#c9fb60] text-[#111419]':'bg-white/[.07] text-white/50'}`}>{unlocked?'✓ Desbloqueada':preview?'Próximamente':'🔒 Bloqueada'}</span></div>
        <h3 className="mt-2 text-[17px] font-black leading-tight text-[#f3f1e9]">{revealed ? prize : 'Regalo misterioso'}</h3>
        <p className="mt-1 text-[11px] leading-4 text-white/50">{revealed ? campaign?.[`prize_${level}_detail`] : 'La sorpresa se revela cuando la comunidad alcanza este nivel.'}</p>
      </div>
    </div>
    <div className="relative mt-4 flex items-center justify-between gap-2"><span className="text-[10px] font-bold text-white/45">Progreso del equipo</span><span className="text-[11px] font-black text-[#c9fb60]">{target.toLocaleString('es-UY')} KM</span></div>
    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label={`Progreso para desbloquear el premio ${level}`} aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-gradient-to-r from-[#a4e449] via-[#c9fb60] to-[#f1d48e] transition-all duration-700" style={{width:`${progress}%`}} /></div>
    <div className="mt-2 flex justify-between text-[10px] text-white/40"><span>{totalKm.toLocaleString('es-UY',{maximumFractionDigits:1})} km reunidos</span><span>{Math.round(progress)}%</span></div>
  </article>
}

function ProgressWheel({ pct, totalKm, maxTarget, targets = [] }) {
  const radius = 78, circumference = 2 * Math.PI * radius
  const safePct = Math.max(0, Math.min(100, pct))
  const milestones = targets.filter(t => Number(t) > 0).map((target, i) => ({target, i, pct: Math.min(100, Number(target) / Math.max(1,maxTarget) * 100)}))
  return <div className="relative mx-auto w-full max-w-[340px]">
    <div className="relative mx-auto aspect-square w-full max-w-[300px]">
      <svg viewBox="0 0 220 220" className="h-full w-full -rotate-90" role="img" aria-label={`Progreso comunitario: ${totalKm.toLocaleString('es-UY',{maximumFractionDigits:1})} de ${maxTarget} kilómetros, ${safePct}%`}>
        <defs><linearGradient id="prUnlockRing" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#c9fb60"/><stop offset="60%" stopColor="#e1f7a3"/><stop offset="100%" stopColor="#f4d78b"/></linearGradient><filter id="prUnlockGlow"><feGaussianBlur stdDeviation="4"/></filter></defs>
        <circle cx="110" cy="110" r="94" fill="none" stroke="rgba(255,255,255,.035)" strokeWidth="1" strokeDasharray="2 7"/>
        <circle cx="110" cy="110" r={radius} fill="none" stroke="rgba(255,255,255,.09)" strokeWidth="16"/>
        <circle cx="110" cy="110" r={radius} fill="none" stroke="url(#prUnlockRing)" strokeWidth="18" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - safePct / 100)} opacity=".38" filter="url(#prUnlockGlow)" className="transition-all duration-700"/>
        <circle cx="110" cy="110" r={radius} fill="none" stroke="url(#prUnlockRing)" strokeWidth="12" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - safePct / 100)} className="transition-all duration-700"/>
        {milestones.map(({target,i,pct:at}) => {const theta = (at / 100) * Math.PI * 2, x = 110 + radius * Math.cos(theta), y = 110 + radius * Math.sin(theta);return <circle key={target} cx={x} cy={y} r="5.5" fill={totalKm >= target ? '#c9fb60' : '#313b3a'} stroke="#12171b" strokeWidth="3" />})}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#c9fb60]">KM COMUNIDAD</p>
        <p className="mt-2 text-[clamp(35px,10vw,52px)] font-black leading-none tracking-tight">{totalKm.toLocaleString('es-UY',{maximumFractionDigits:1})}</p>
        <p className="mt-2 text-xs font-bold text-white/45">de {maxTarget.toLocaleString('es-UY')} km</p>
        <p className="mt-3 rounded-full bg-[#c9fb60]/10 px-3 py-1 text-xs font-black text-[#c9fb60]">{safePct}% COMPLETADO</p>
      </div>
    </div>
    <div className="mt-1 grid grid-cols-3 gap-2">{milestones.map(({target,i})=><div key={target} className="text-center"><span className={`mx-auto block h-1.5 w-1.5 rounded-full ${totalKm >= target ? 'bg-[#c9fb60]' : 'bg-white/25'}`}/><p className="mt-2 text-[10px] font-black text-white/65">N{i+1} · {target} km</p></div>)}</div>
  </div>
}

function HallOfChampions({ octoberResult, novemberResult, decemberResult = null, includeDecember = false }) {
  const editions = [
    { key: 'october', month: 'Octubre', result: octoberResult, end: '2026-10-31' },
    { key: 'november', month: 'Noviembre', result: novemberResult, end: '2026-11-30' },
    ...(includeDecember ? [{ key: 'december', month: 'Diciembre', result: decemberResult, end: '2026-12-31' }] : []),
  ].filter(e=>montevideoToday().date>e.end)
  const champions=editions.filter(e=>e.result?.finalized_at&&e.result?.winner_name)
  if(!editions.length)return null
  const km=v=>Number(v||0).toLocaleString('es-UY',{minimumFractionDigits:2,maximumFractionDigits:2})
  return <section aria-label="Hall of Champions de PR Unlock" className="relative overflow-hidden rounded-[32px] border border-[#c9fb60]/30 bg-[radial-gradient(ellipse_at_50%_0%,rgba(201,251,96,.15),transparent_55%),linear-gradient(145deg,#1b2322,#0d1216)] p-3 shadow-[0_25px_65px_rgba(0,0,0,.25)] sm:p-7">
    <div className="relative text-center"><p className="text-[10px] font-black uppercase tracking-[.25em] text-[#c9fb60]">PR UNLOCK · LEGADO</p>
      <h2 className="mt-2 text-[clamp(27px,7vw,42px)] font-black uppercase italic leading-none text-[#f3f1e9]">HALL OF <span className="text-[#c9fb60]">CHAMPIONS.</span></h2>
      <p className="mx-auto mt-3 max-w-lg text-xs leading-5 text-white/60">Hay kilómetros que se recorren. Y nombres que quedan en la historia.</p>
      <div className="mt-5 grid grid-cols-1 items-stretch gap-3 sm:grid-cols-3">{editions.map(({key,month,result})=><article key={key} className="flex min-w-0 flex-col items-center rounded-[22px] border border-[#c9fb60]/20 bg-black/25 p-2.5 text-center sm:p-5">
        <p className="text-[9px] font-black uppercase tracking-[.12em] text-[#c9fb60] sm:text-xs">{result?.finalized_at&&result?.winner_name?'Ganadora':'Cierre'} de {month}</p><p className="mt-1 text-[9px] font-bold text-white/45">2026</p>
        {result?.finalized_at&&result?.winner_name?<><div className="relative mt-4">{result.winner_photo?<img src={result.winner_photo} alt="" className="h-20 w-20 rounded-full border-[3px] border-[#c9fb60]/55 object-cover shadow-[0_0_28px_rgba(201,251,96,.15)] sm:h-28 sm:w-28"/>:<div className="grid h-20 w-20 place-items-center rounded-full border-[3px] border-[#c9fb60]/50 bg-[#c9fb60]/10 text-xl font-black sm:h-28 sm:w-28">{initials(result.winner_name)}</div>}<span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-[#c9fb60]/40 bg-[#182016] px-2 py-1 text-[12px]" aria-hidden="true">🏆</span></div>
        <h3 className="mt-5 min-h-[3em] w-full break-words text-sm font-black leading-tight text-[#f3f1e9] [overflow-wrap:anywhere] sm:text-lg">{result.winner_name}</h3><p className="mt-2 text-[clamp(18px,5vw,30px)] font-black leading-tight text-[#c9fb60]">{km(result.winner_km)} <span className="text-[10px]">km</span></p><p className="mt-1 text-[9px] leading-4 text-white/50">Kilómetros de la misión</p>
        <div className="mt-4 w-full flex-1 rounded-xl border border-[#c9fb60]/15 bg-[#c9fb60]/[.055] p-2 sm:p-3"><p className="text-[8px] font-black uppercase tracking-[.12em] text-white/45">Premio conseguido</p><p className="mt-1 break-words text-[11px] font-black text-[#f3f1e9] sm:text-sm">{result.prize_title||'Misión completada'}</p><p className="mt-2 text-[9px] leading-4 text-white/50">{km(result.group_km)} km colectivos · Nivel {result.unlocked_level||0}</p></div>
        <p className="mt-3 text-[11px] font-bold leading-4 text-[#c9fb60]">¡Felicitaciones, {result.winner_name.trim().split(/\s+/)[0]}!</p>
        </>:<div className="flex flex-1 flex-col items-center justify-center py-8"><span className="text-3xl" aria-hidden="true">⌛</span><p className="mt-4 text-sm font-bold">Resultado en verificación</p><p className="mt-2 text-[10px] leading-4 text-white/55">Se mostrará al finalizar el cierre oficial.</p></div>}
      </article>)}</div>
      {champions.length>0&&<p className="mx-auto mt-4 max-w-lg text-xs leading-5 text-white/70">{champions.length>1?'¡Felicitaciones a nuestras campeonas!':'¡Felicitaciones a nuestra campeona!'} Gracias por sumar kilómetros y hacer crecer a toda la comunidad.</p>}
      <p className="mt-4 text-[9px] font-bold uppercase tracking-[.18em] text-white/30">El esfuerzo se recuerda. El legado permanece.</p>
    </div>
  </section>
}

// Closed official results, deliberately separate from live rankings and awards.
const LEGACY_WINNER_CAMPAIGNS = [
  'cae7fa65-2dfc-4e02-ac23-dd50f78d0ac9',
  '898cf83d-ff61-480a-8178-c79cbb665bea',
  '0d93d67d-d0a9-4c4e-8292-9de3c2fa1508',
]
function PermanentHallOfChampions() {
  const [state,setState]=useState({status:'loading',rows:[]})
  const [retry,setRetry]=useState(0)
  useEffect(()=>{
    let active=true
    async function load(){
      try {
        const {data,error}=await supabase.from('pr_unlock_results')
          .select('campaign_id,winner_name,winner_photo,winner_km,unlocked_level,prize_title,group_km,finalized_at')
          .in('campaign_id',LEGACY_WINNER_CAMPAIGNS).not('finalized_at','is',null)
        if(error)throw error
        if(active)setState({status:'ready',rows:data||[]})
      } catch {if(active)setState({status:'error',rows:[]})}
    }
    load()
    return()=>{active=false}
  },[retry])
  const rows=LEGACY_WINNER_CAMPAIGNS.map(id=>state.rows.find(row=>row.campaign_id===id)||null)
  return <section id="hall-of-champions" className="mt-6 scroll-mt-24" aria-label="Ganadores históricos de PR Unlock 2026">
    {state.status==='loading' ? <p className="rounded-2xl border border-white/10 p-4 text-sm text-white/65" role="status">Cargando campeones oficiales…</p> : state.status==='error' ? <p className="rounded-2xl border border-white/10 p-4 text-sm text-white/65" role="status">No pudimos consultar el archivo. <button className="underline" type="button" onClick={()=>{setState({status:'loading',rows:[]});setRetry(v=>v+1)}}>Reintentar</button></p> : <HallOfChampions octoberResult={rows[0]} novemberResult={rows[1]} decemberResult={rows[2]} includeDecember/>}
    <p className="mt-3 text-center text-xs leading-5 text-white/60">Archivo oficial de octubre a diciembre de 2026. Los premios de esta etapa se conservan para su entrega; no hay nuevos premios individuales en La Vuelta 2027.</p>
  </section>
}

function PRUnlock({ campaign, ranking = [], result, preview = false, demo = false }) {
  if (!campaign) return null
  const campaignRanking = ranking
  const totalKm = demo ? 580 : preview ? 0 : campaignRanking.reduce((sum, row) => sum + row.km, 0)
  const maxTarget = Number(campaign.prize_3_target_km || 1)
  const pct = Math.min(100, Math.round((totalKm / maxTarget) * 100))
  const targets = [1,2,3].map((level) => Number(campaign[`prize_${level}_target_km`] || 0))
  const unlockedLevel = totalKm >= targets[2] ? 3 : totalKm >= targets[1] ? 2 : totalKm >= targets[0] ? 1 : 0
  const nextTarget = targets[Math.min(unlockedLevel, 2)]
  const nextLeft = unlockedLevel >= 3 ? 0 : Math.max(0, nextTarget - totalKm)
  const activePrizeLevel = unlockedLevel
  const activePrizeTitle = activePrizeLevel ? campaign[`prize_${activePrizeLevel}_title`] : null
  const activePrizeDetail = activePrizeLevel ? campaign[`prize_${activePrizeLevel}_detail`] : null
  const activePrizeImage = activePrizeLevel ? (campaign[`prize_${activePrizeLevel}_image_url`] || (activePrizeLevel === 1 ? '/premios/Vino.png' : activePrizeLevel === 2 ? '/premios/Ferrerorocher.png' : '/premios/Entradasdecine.png')) : '/premios/Mystery.png'
  const leader = demo || preview ? null : campaignRanking[0]
  const today = montevideoToday().date
  const finished = !preview && today > campaign.ends_on
  const contributors = demo || preview ? [] : campaignRanking.slice(0,12)
  const official = !demo && !preview && finished && result?.finalized_at && String(result.campaign_id)===String(campaign.id) ? result : null
  return (
    <section className="relative overflow-hidden rounded-[34px] border border-[#c9fb60]/25 bg-[radial-gradient(circle_at_90%_0%,rgba(201,251,96,.12),transparent_40%),linear-gradient(145deg,#181e20,#0e1316_65%)] p-5 shadow-[0_30px_90px_rgba(0,0,0,.38)]">
      <div className="absolute -right-14 -top-16 h-48 w-48 rounded-full border border-orange-300/15" />
      <div className="relative">
        {demo && <div className="mb-4 rounded-[18px] border border-[#c9fb60]/50 bg-[#c9fb60]/15 px-4 py-3 text-[11px] font-black leading-5 text-[#c9fb60]">👁️ VISTA DEMO DE DISEÑO · 580 KM SIMULADOS. No modifica kilómetros, premios, fechas ni ganadores reales.</div>}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[.22em] text-[#c9fb60]">PR UNLOCK · MISIÓN DEL MES</p>
            <h2 className="mt-1 text-[31px] font-black leading-none">Todos sumamos.<br/><span className="text-[#c9fb60]">Uno gana.</span></h2>
          </div>
          <span className={`rounded-full border px-3 py-1.5 text-[8px] font-black uppercase tracking-wider ${finished ? 'border-white/10 bg-white/5 text-white/40' : 'border-emerald-300/20 bg-emerald-400/[.08] text-emerald-300'}`}>{demo ? '● DEMOSTRACIÓN' : preview ? 'PRÓXIMAMENTE · 01 NOV' : finished ? 'CERRADA' : '● EN VIVO'}</span>
        </div>
        <p className="mt-4 text-xs leading-5 text-white/48">{finished ? 'Misión histórica: los kilómetros contabilizados pertenecen únicamente a las fechas de esta edición. El premio se determina al cierre oficial.' : <>Cada kilómetro de patinaje inline suma dos veces: a tu posición personal y al objetivo colectivo. El grupo desbloquea los niveles; al cierre de la misión, el <b className="text-white">#1 del ranking del desafío</b> gana únicamente el premio de mayor nivel alcanzado.</>}</p>
        <div className="mt-4 rounded-[20px] border border-sky-300/20 bg-sky-400/[.07] p-4">
          <p className="text-[9px] font-black uppercase tracking-[.18em] text-sky-300">📍 EL DESAFÍO ARRANCA DESDE CERO</p>
          <p className="mt-2 text-[10px] leading-5 text-white/48">El Ranking PR sigue mostrando los kilómetros del mes calendario. <b className="text-white">PR UNLOCK cuenta únicamente los kilómetros registrados durante las fechas indicadas de esta misión.</b> Los kilómetros anteriores no se pierden: simplemente pertenecen al ranking normal y no a esta misión.</p>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[9px] font-black uppercase tracking-[.12em]">
          <span className="rounded-full border border-orange-300/15 bg-orange-400/[.07] px-3 py-2 text-orange-200">{shortDate(campaign.starts_on)} → {shortDate(campaign.ends_on)}</span>
          <span className="rounded-full border border-white/8 bg-white/[.035] px-3 py-2 text-white/45">PREMIO EVOLUTIVO · NO ACUMULATIVO</span>
        </div>
        <div className={`mt-5 overflow-hidden rounded-[28px] border p-4 ${activePrizeLevel ? 'border-amber-300/25 bg-[radial-gradient(circle_at_90%_10%,rgba(251,191,36,.18),transparent_34%),linear-gradient(135deg,rgba(249,115,22,.12),rgba(124,58,237,.10))]' : 'border-white/10 bg-white/[.035]'}`}>
          <p className="text-[9px] font-black uppercase tracking-[.18em] text-amber-300">{finished ? 'PREMIO AL CIERRE DE ESTA MISIÓN' : activePrizeLevel >= 3 ? '🏆 PREMIO MÁXIMO DESBLOQUEADO' : activePrizeLevel ? '🏆 PREMIO ACTUAL EN JUEGO' : '🔒 TODAVÍA NO HAY PREMIO DESBLOQUEADO'}</p>
          <div className="mt-3 flex items-center gap-4">
            <div className={`grid h-20 w-20 shrink-0 place-items-center rounded-[24px] border text-4xl ${activePrizeLevel ? 'border-amber-300/25 bg-amber-300/10 shadow-[0_0_35px_rgba(251,191,36,.10)]' : 'border-white/10 bg-black/25'}`}><img src={activePrizeImage} alt={activePrizeLevel ? activePrizeTitle : 'Premio por desbloquear'} className="h-full w-full object-contain" loading="lazy" /></div>
            <div className="min-w-0 flex-1">
              <h3 className="text-xl font-black">{activePrizeLevel ? activePrizeTitle : `Faltan ${Math.max(0,targets[0]-totalKm).toLocaleString('es-UY',{maximumFractionDigits:1})} km para activar el Nivel 1`}</h3>
              <p className="mt-1 text-[10px] leading-4 text-white/40">{activePrizeLevel ? activePrizeDetail : 'Cuando el grupo llegue al primer checkpoint, el premio empieza a estar oficialmente en juego.'}</p>
            </div>
          </div>
          {leader && <div className="mt-4 flex items-center gap-3 rounded-[20px] border border-white/[.08] bg-black/25 p-3">
            <PodiumAvatar row={leader} />
            <div className="min-w-0 flex-1">
              <p className="text-[8px] font-black uppercase tracking-[.16em] text-white/28">{finished ? 'CIERRE DE DICIEMBRE · SUJETO A VERIFICACIÓN' : activePrizeLevel ? 'SI LA MISIÓN CERRARA HOY' : 'LÍDER ACTUAL DE LA MISIÓN'}</p>
              <p className="mt-1 truncate text-sm font-black">{leader.name}</p>
              <p className="mt-1 text-[10px] text-white/38">{leader.km.toLocaleString('es-UY',{maximumFractionDigits:1})} km {finished ? '· registro histórico' : activePrizeLevel ? `· se llevaría ${activePrizeTitle}` : '· sigue liderando mientras el grupo busca el primer unlock'}</p>
            </div>
          </div>}
        </div>

        {official && <div className="mt-5 overflow-hidden rounded-[30px] border border-amber-300/30 bg-[radial-gradient(circle_at_50%_0%,rgba(251,191,36,.22),transparent_38%),linear-gradient(145deg,rgba(124,58,237,.14),rgba(249,115,22,.08))] p-5">
          <p className="text-center text-[9px] font-black uppercase tracking-[.2em] text-amber-300">🏆 RESULTADO OFICIAL · PR UNLOCK</p>
          <div className="mt-4 flex flex-col items-center text-center">
            <div className="relative">{official.winner_photo?<img src={official.winner_photo} alt={official.winner_name||'Ganador'} className="h-24 w-24 rounded-full border-4 border-amber-300/40 object-cover shadow-[0_0_45px_rgba(251,191,36,.2)]"/>:<div className="grid h-24 w-24 place-items-center rounded-full border-4 border-amber-300/40 bg-amber-300/10 text-2xl font-black">{initials(official.winner_name)}</div>}<span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-amber-300 px-3 py-1 text-[9px] font-black text-black">#1</span></div>
            <h3 className="mt-5 text-2xl font-black">{official.winner_name||'Ganador PR'}</h3>
            <p className="mt-1 text-sm font-black text-amber-300">{Number(official.winner_km||0).toLocaleString('es-UY',{maximumFractionDigits:1})} km</p>
            <p className="mt-3 text-[10px] leading-5 text-white/45">La comunidad cerró con <b className="text-white">{Number(official.group_km||0).toLocaleString('es-UY',{maximumFractionDigits:1})} km</b> y alcanzó el <b className="text-white">Nivel {String(official.unlocked_level||0).padStart(2,'0')}</b>.</p>
            <div className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/[.08] px-4 py-3 text-sm font-black text-amber-200">{official.prize_title||'Misión completada'}</div>{official.unlocked_level>0&&<p className="mt-3 text-xs leading-5 text-white/80">¡Felicitaciones! Nos pondremos en contacto contigo para coordinar la entrega. La entrega se realizará dentro de los primeros 10 días hábiles del mes en curso.</p>}
          </div>
        </div>}

        <div className="mt-6 rounded-[30px] border border-[#c9fb60]/15 bg-[radial-gradient(circle_at_50%_30%,rgba(201,251,96,.09),transparent_48%),rgba(0,0,0,.30)] p-5">
          <ProgressWheel pct={pct} totalKm={totalKm} maxTarget={maxTarget} targets={targets} />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="rounded-[18px] border border-white/[.07] bg-white/[.025] p-3"><p className="text-[8px] font-black uppercase text-white/25">PRÓXIMO UNLOCK</p><p className="mt-1 break-words text-[clamp(12px,4vw,18px)] leading-tight font-black text-[#c9fb60]">{unlockedLevel >= 3 ? 'TODO DESBLOQUEADO' : `${nextLeft.toLocaleString('es-UY',{maximumFractionDigits:1})} km`}</p><p className="text-[9px] text-white/28">{unlockedLevel >= 3 ? 'Misión máxima alcanzada' : 'faltan para el próximo premio'}</p></div>
            <div className="rounded-[18px] border border-white/[.07] bg-white/[.025] p-3"><p className="text-[8px] font-black uppercase text-white/25">LÍDER DEL DESAFÍO</p>{leader ? <><p className="mt-1 truncate text-sm font-black">{leader.name}</p><p className="text-[9px] text-[#c9fb60]/75">{leader.km.toLocaleString('es-UY',{maximumFractionDigits:1})} km · {leader.sessions} entrenos</p></> : <p className="mt-1 text-sm font-black text-white/35">Tabla abierta</p>}</div>
          </div>
        </div>

        <div className="mt-4 rounded-[24px] border border-[#c9fb60]/15 bg-black/25 p-4">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[.17em] text-[#c9fb60]">⚡ ENERGÍA COLECTIVA</p><p className="mt-1 text-[11px] text-white/45">Cada kilómetro acerca al equipo al siguiente premio.</p></div><span className="text-lg font-black text-[#c9fb60]">{pct}%</span></div>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progreso total de la comunidad"><div className="h-full rounded-full bg-gradient-to-r from-[#a9e54b] via-[#c9fb60] to-[#f4d78b] transition-all duration-700" style={{width:`${pct}%`}} /></div>
          <div className="mt-3 flex items-center justify-between gap-2 text-[10px] font-bold text-white/45"><span>{totalKm.toLocaleString('es-UY',{maximumFractionDigits:1})} km aportados</span><span>{unlockedLevel >= 3 ? '¡META COMPLETA!' : `Faltan ${nextLeft.toLocaleString('es-UY',{maximumFractionDigits:1})} km`}</span></div>
        </div>
        <div className="mt-4 overflow-hidden rounded-[28px] border border-[#c9fb60]/15 bg-[#c9fb60]/[.035] p-4">
          <div className="flex items-end justify-between gap-3"><div><p className="text-[9px] font-black uppercase tracking-[.18em] text-[#c9fb60]">QUIÉNES ESTÁN MOVIENDO LA RUEDA</p><h3 className="mt-1 text-lg font-black">Aporte al PR Unlock</h3></div><span className="rounded-full bg-white/[.06] px-3 py-1 text-[9px] font-black text-white/40">{campaignRanking.length} rollers</span></div>
          {contributors.length ? <div className="mt-4 flex gap-3 overflow-x-auto pb-2">{contributors.map((row,index)=><div key={row.alumnoId} className="min-w-[108px] rounded-[20px] border border-white/[.08] bg-black/25 p-3 text-center"><div className="relative mx-auto w-fit">{row.photo?<img src={row.photo} alt={row.name} className="h-14 w-14 rounded-full border-2 border-[#c9fb60]/25 object-cover"/>:<div className="grid h-14 w-14 place-items-center rounded-full border-2 border-fuchsia-300/20 bg-[#c9fb60]/10 text-sm font-black">{initials(row.name)}</div>}<span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full border-2 border-[#100d13] bg-[#c9fb60] text-[8px] font-black text-black">{index+1}</span></div><p className="mt-3 truncate text-[10px] font-black">{row.name.split(' ')[0]}</p><p className="mt-1 text-[9px] font-black text-[#c9fb60]">{row.km.toLocaleString('es-UY',{maximumFractionDigits:1})} km</p></div>)}</div>:<p className="mt-3 text-[10px] text-white/30">Todavía no hay kilómetros dentro de esta misión.</p>}
        </div>
        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between gap-2"><div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[#c9fb60]">REWARD VAULT / {campaign.slug==='pr-unlock-diciembre-2026'?'DICIEMBRE':'NOVIEMBRE'}</p><h3 className="mt-1 text-xl font-black">{finished ? 'Niveles al cierre' : 'Abrí el siguiente nivel.'}</h3></div><span className="text-2xl" aria-hidden="true">🎀</span></div>
          {[1,2,3].map((level)=><PrizeVisual key={level} campaign={campaign} level={level} totalKm={totalKm} preview={preview} />)}
        </div>
      </div>
    </section>
  )
}

function Podium({ ranking, period, statuses }) {
  const cards = [ranking[1],ranking[0],ranking[2]]
  return <div>
    <div className="mb-7 flex items-end justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[.22em] text-[#c9fb60]">TOP 03 / {period === 'week' ? 'SEMANA' : 'MES'}</p><h2 className="mt-1 text-3xl font-black uppercase italic tracking-tight">El podio<span className="text-[#c9fb60]">.</span></h2></div><span className="rounded-full border border-[#c9fb60]/20 px-3 py-1 text-[9px] font-black text-[#c9fb60]">STRAVA / LIVE</span></div>
    <div className="grid grid-cols-3 items-end gap-2 sm:gap-4">{cards.map((row,index)=>{const rank=[2,1,3][index];return row?<div key={row.alumnoId} className={`min-w-0 rounded-[20px] border px-2 pb-0 pt-4 text-center sm:px-4 ${rank===1?'border-[#c9fb60]/40 bg-[#c9fb60]/[.09]':'border-white/10 bg-white/[.035]'}`}>
      <div className="relative mx-auto w-fit"><div className={`overflow-hidden rounded-full border-2 ${rank===1?'border-[#c9fb60]':'border-white/20'}`}><div className="scale-[.85]"><PodiumAvatar row={row} size={rank===1?'xl':'lg'}/></div></div><span className={`absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full px-2.5 py-1 text-[10px] font-black ${rank===1?'bg-[#c9fb60] text-[#111419]':'bg-[#353c40] text-white'}`}>#{rank}</span></div>
      <p className="mt-5 truncate text-[11px] font-black sm:text-sm">{row.name}</p><p className={`mt-1 text-lg font-black sm:text-2xl ${rank===1?'text-[#c9fb60]':'text-[#f3f1e9]'}`}>{row.km.toLocaleString('es-UY',{maximumFractionDigits:1})}<span className="ml-1 text-[10px] text-white/45">km</span></p>
      <p className="mt-1 truncate text-[9px] text-white/40">{row.sessions} entrenos</p><div className={`mt-4 grid place-items-center rounded-t-[12px] border-t border-white/10 font-black ${rank===1?'h-20 bg-[#c9fb60]/15 text-4xl text-[#c9fb60]':'h-12 bg-white/5 text-2xl text-white/40'}`}>{String(rank).padStart(2,'0')}</div>
    </div>:<div key={rank} className="min-w-0" />})}</div>
  </div>
}

function PodiumDuel({ challenger, defender, gap }) {
  if (!challenger || !defender) return null
  const competitor = (row, rank) => <div className="flex min-w-0 flex-1 flex-col items-center text-center">
    <div className="relative rounded-full border-2 border-[#c9fb60]/70 bg-[#171d20] p-1 shadow-[0_0_22px_rgba(201,251,96,.12)]">
      <PodiumAvatar row={row} size="lg" />
      <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-[#c9fb60] px-3 py-1 text-[11px] font-black text-[#141817]">#{rank}</span>
    </div>
    <p className="mt-5 w-full truncate text-xs font-bold text-[#f3f1e9] sm:text-sm">{row.name}</p>
    <p className="mt-1 text-lg font-black tabular-nums text-[#c9fb60]">{row.km.toLocaleString('es-UY',{maximumFractionDigits:1})} km</p>
  </div>
  return <section className="relative overflow-hidden rounded-[28px] border border-[#c9fb60]/25 bg-[#151b1c] p-5 sm:p-7">
    <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent via-[#c9fb60] to-transparent" aria-hidden="true"/>
    <div className="relative">
      <p className="text-center text-[10px] font-black uppercase tracking-[.22em] text-[#c9fb60]">BATALLA POR EL PODIO</p>
      <h2 className="mt-2 text-center text-[clamp(20px,5vw,30px)] font-black uppercase italic leading-tight text-[#f3f1e9]">El próximo puesto <span className="text-[#c9fb60]">está en juego</span></h2>
      <div className="mt-8 flex items-center gap-2 sm:gap-5">
        {competitor(defender,3)}
        <div className="flex shrink-0 flex-col items-center">
          <span className="text-3xl font-black italic tracking-tight text-[#c9fb60] sm:text-5xl">VS</span>
          <span className="mt-2 h-[2px] w-9 rounded-full bg-[#c9fb60]/50"/>
        </div>
        {competitor(challenger,4)}
      </div>
      <p className="mt-7 rounded-xl border border-[#c9fb60]/15 bg-black/20 px-3 py-3 text-center text-xs text-[#f3f1e9]/75">A solo <b className="text-[#c9fb60]">{gap.toLocaleString('es-UY',{maximumFractionDigits:1})} km</b> de cambiar el podio.</p>
    </div>
  </section>
}

export default function PublicWeeklyRanking() {
  const { user } = useAuth()
  const topRankingClosed = useTopRankingClosed()
  const [rangeDay,setRangeDay]=useState(()=>montevideoToday().date)
  useEffect(()=>{const update=()=>setRangeDay(montevideoToday().date);const timer=setInterval(update,30000);window.addEventListener('focus',update);return()=>{clearInterval(timer);window.removeEventListener('focus',update)}},[])
  const ranges = useMemo(() => dateRanges(), [rangeDay])
  const [params, setParams] = useSearchParams()
  const showPreviewButton = useEdition2027().status==='allowed'
  const verifiedDirector = usePrGoOwnerEdition().status==='allowed'
  const showingPreview = isOwner2027Layout(showPreviewButton,params)
  function toggleVuelta(open) {
    const next = new URLSearchParams(params)
    if (open) next.delete('vista')
    else next.set('vista', 'clasica')
    setParams(next)
  }
  const requested = params.get('period')
  const initialPeriod = requested === 'week' ? 'week' : 'month'
  const [period, setPeriod] = useState(initialPeriod)
  const [loading, setLoading] = useState(true)
  const [rankingRows, setRankingRows] = useState({ week: [], month: [], previousMonth: [] })
  const [vueltaRows,setVueltaRows]=useState([])
  const [vueltaReady,setVueltaReady]=useState(false)
  const [unlockRanking, setUnlockRanking] = useState([])
  const [profiles, setProfiles] = useState(new Map())
  const [message, setMessage] = useState('')
  const [statuses, setStatuses] = useState({})
  const [unlockCampaign, setUnlockCampaign] = useState(null)
  const [octoberResult, setOctoberResult] = useState(null)
  const [octoberSnapshot, setOctoberSnapshot] = useState(null)
  const [unlockResult, setUnlockResult] = useState(null)
  const [novemberResult,setNovemberResult]=useState(null)
  const [decemberArchivedResult,setDecemberArchivedResult]=useState(null)
  function changePeriod(next) {
    setPeriod(next)
    setParams(previous=>{const changed=new URLSearchParams(previous);changed.set('period',next);return changed})
  }

  // La Vuelta uses only the approved shared monthly feed. It must not depend on
  // December prize campaigns, PR GO pilot data, or the classic podium queries.
  useEffect(() => {
    if(!showingPreview||!user?.authUserId){setVueltaReady(false);setVueltaRows([]);return}
    let active=true
    async function loadPreview({silent=false}={}){
      if(!silent)setVueltaReady(false)
      try{
        const [profileResult,rankingResult]=await Promise.all([
          supabase.from('profiles_public').select('id,nombre,apellido,foto').limit(500),
          supabase.rpc('pr_get_inline_ranking',{p_start_date:ranges.month.start,p_end_date:ranges.month.end})
        ])
        if(!active)return
        if(profileResult.error||rankingResult.error)throw (profileResult.error||rankingResult.error)
        const profileMap=buildProfileMap(profileResult.data||[])
        const rows=(rankingResult.data||[]).filter(r=>r.alumno_id&&profileMap.has(String(r.alumno_id))&&Number.isFinite(Number(r.km))&&Number(r.km)>0).map(row=>{
          const alumnoId=String(row.alumno_id),profile=profileMap.get(alumnoId)||{}
          return {alumnoId,km:Number(row.km),sessions:Number(row.sessions)||0,name:profileName(profile),photo:profilePhoto(profile)}
        })
        setProfiles(profileMap);setVueltaRows(rows);setVueltaReady(true)
      }catch{if(active){setVueltaRows([]);setVueltaReady(false)}}
    }
    loadPreview()
    const timer=setInterval(()=>loadPreview({silent:true}),60000)
    const onFocus=()=>loadPreview({silent:true})
    const onVisible=()=>{if(document.visibilityState==='visible')onFocus()}
    window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onVisible)
    return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onVisible)}
  },[showingPreview,user?.authUserId,ranges.month.start,ranges.month.end])


  // The classic ranking remains closed after 2026.
  useEffect(() => {
    if(showingPreview||topRankingClosed){setLoading(false);return}
    let active = true
    async function load({ silent = false } = {}) {
      if (!silent) setLoading(true)
      setMessage('')
      try {
        const [profilesResponse, weekResponse, monthResponse, previousMonthResponse, statusesResponse, unlockResponse, octoberResultResponse, octoberCampaignResponse, octoberRankingResponse, prgoActivities] = await Promise.all([
          supabase.from('profiles_public').select('*').limit(500),
          topRankingClosed ? Promise.resolve({data:[]}) : supabase.rpc('pr_get_inline_ranking', { p_start_date: ranges.week.start, p_end_date: ranges.week.end }),
          topRankingClosed ? Promise.resolve({data:[]}) : supabase.rpc('pr_get_inline_ranking', { p_start_date: ranges.month.start, p_end_date: ranges.month.end }),
          topRankingClosed ? Promise.resolve({data:[]}) : supabase.rpc('pr_get_inline_ranking', { p_start_date: ranges.previousMonth.start, p_end_date: ranges.previousMonth.end }),
          supabase.from('pr_ranking_statuses').select('alumno_id,status_text,updated_at'),
          supabase.from('pr_unlock_campaigns').select('*').eq('slug', 'pr-unlock-noviembre-2026').maybeSingle(),
          supabase.from('pr_unlock_results').select('*').eq('campaign_id','cae7fa65-2dfc-4e02-ac23-dd50f78d0ac9').maybeSingle(),
          supabase.from('pr_unlock_campaigns').select('*').eq('slug','pr-unlock-2026-09-25').maybeSingle(),
          supabase.rpc('pr_get_inline_ranking', { p_start_date:'2026-09-25', p_end_date:'2026-10-31' }),
          topRankingClosed ? Promise.resolve([]) : readPrGoActivities(),
        ])
        if (!active) return
        if (weekResponse.error) throw weekResponse.error
        if (monthResponse.error) throw monthResponse.error
        if (previousMonthResponse.error) throw previousMonthResponse.error
        const profileMap = buildProfileMap(profilesResponse.data || [])
        const hydrateRanking = (rows) => (rows || []).map((row) => {
          const alumnoId = String(row.alumno_id || '')
          const profile = profileMap.get(alumnoId) || {}
          return {
            alumnoId,
            km: Number(row.km) || 0,
            sessions: Number(row.sessions) || 0,
            name: profileName(profile),
            photo: profilePhoto(profile),
          }
        }).sort((a, b) => b.km - a.km || b.sessions - a.sessions || a.name.localeCompare(b.name))
        let stravaMatches = []
        if (prgoActivities.length) {
          const ids = [...new Set(prgoActivities.map(row => row.alumno_id))]
          const matched = await supabase.from('pr_inline_skate_public_activities')
            .select('id,alumno_id,fuente,fecha_inicio,tiempo_total_segundos,tiempo_movimiento_segundos,distancia_metros')
            .in('alumno_id', ids).gte('fecha_inicio', ranges.previousMonth.start + 'T00:00:00-03:00').limit(1000)
          if (!matched.error && matched.data.length < 1000) stravaMatches = matched.data
          else stravaMatches = null
        }
        if (!active) return
        const combined = (rows, range) => stravaMatches
          ? addPrGoToRanking(rows || [], stravaMatches, prgoActivities, range)
          : rows
        setRankingRows({
          week: hydrateRanking(combined(weekResponse.data, ranges.week)),
          month: hydrateRanking(combined(monthResponse.data, ranges.month)),
          previousMonth: hydrateRanking(combined(previousMonthResponse.data, ranges.previousMonth)),
        })
        setStatuses(Object.fromEntries((statusesResponse.data || []).map((row) => [String(row.alumno_id), row.status_text || ''])))
        setProfiles(profileMap)
        const december = await supabase.rpc('pr_unlock_december_public');
        if(december.error && montevideoToday().date>='2026-12-01')throw december.error;
        const currentCampaign=topRankingClosed
          ? (december.data?.ends_on==='2026-12-31' ? december.data : null)
          : (december.data || unlockResponse.data);
        if (!active) return;
        
        const nov=await supabase.from('pr_unlock_results').select('*').eq('campaign_id','898cf83d-ff61-480a-8178-c79cbb665bea').maybeSingle();
        if(!active)return;setNovemberResult(nov.data||null)
        if(topRankingClosed){
          const archive=await supabase.from('pr_unlock_results').select('*').eq('campaign_id','0d93d67d-d0a9-4c4e-8292-9de3c2fa1508').maybeSingle();
          if(!active)return;setDecemberArchivedResult(archive.error?null:archive.data||null)
        }
        setOctoberResult(octoberResultResponse.data || null)
        if (!octoberRankingResponse.error && octoberCampaignResponse.data) {
          const rows = hydrateRanking(octoberRankingResponse.data)
          const total = rows.reduce((sum,row)=>sum+row.km,0)
          const campaign = octoberCampaignResponse.data
          const level = [1,2,3].reduce((acc,n)=>total>=Number(campaign[`prize_${n}_target_km`]||Infinity)?n:acc,0)
          setOctoberSnapshot({total,participants:rows.length,level,prize:level?campaign[`prize_${level}_title`]:null,leader:rows[0]||null})
        }
        if (currentCampaign?.id) {
          const [unlockRankingResponse, resultResponse] = await Promise.all([
            supabase.rpc('pr_get_inline_ranking', {
              p_start_date: currentCampaign.starts_on,
              p_end_date: currentCampaign.ends_on,
            }),
            supabase.from('pr_unlock_results').select('*').eq('campaign_id', currentCampaign.id).maybeSingle(),
          ])
          if (unlockRankingResponse.error) throw unlockRankingResponse.error
          if (active) {
            setUnlockCampaign(currentCampaign)
            setUnlockRanking(hydrateRanking(unlockRankingResponse.data))
            setUnlockResult(resultResponse.data || null)
          }
        } else if (active) {
          setUnlockCampaign(null)
          setUnlockRanking([])
          setUnlockResult(null)
        }
      } catch (error) {
        if (active) setMessage(error?.message || 'No pudimos cargar el ranking.')
      } finally {
        if (active && !silent) setLoading(false)
      }
    }
    load()
    const interval = window.setInterval(() => load({ silent: true }), 60000)
    const onFocus = () => load({ silent: true })
    const onVisibility = () => { if (document.visibilityState === 'visible') load({ silent: true }) }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [ranges,showingPreview,topRankingClosed])

  const ranking = rankingRows[period] || []
  const previousMonthRanking = rankingRows.previousMonth || []
  const myId = String(user?.id || '')
  const myPosition = ranking.findIndex((row) => String(row.alumnoId) === myId) + 1
  const previewViewerProfile = user
  const myRow = myPosition > 0 ? ranking[myPosition - 1] : null
  const totalKm = ranking.reduce((sum, row) => sum + row.km, 0)
  const topFive = ranking.slice(0, 5)
  const currentRange = period === 'week' ? ranges.week : ranges.month
  const periodLabel = period === 'week' ? 'ESTA SEMANA' : 'ESTE MES'
  const previousWinner = previousMonthRanking[0]
  const fourth = ranking[3]
  const third = ranking[2]
  const gapToPodium = fourth && third ? Math.max(0, third.km - fourth.km) : null
  const fifth = ranking[4]
  const fourthGap = fifth && fourth ? Math.max(0, fourth.km - fifth.km) : null
  const Shell = user ? AppLayout : PublicLayout

  return (
    <Shell>
      <div className="pr-ranking-workspace mx-auto w-full max-w-4xl px-4 pb-28 pt-6 text-[#f3f1e9]">
        {showPreviewButton && <div className="lv-owner-preview-bar mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200/25 bg-teal-950 px-4 py-3 text-sm text-teal-100">
          <div><strong>La Vuelta · Comunidad PR</strong><p className="mt-0.5 text-xs">Tus registros personales del mes en curso.</p></div>
          <button type="button" onClick={() => toggleVuelta(!showingPreview)} className="min-h-11 rounded-xl bg-teal-200 px-4 font-black text-teal-950">{showingPreview ? 'Ver ranking anterior' : 'Volver a La Vuelta'}</button>
        </div>}
        {topRankingClosed && <a href="#hall-of-champions" className="mb-5 flex min-h-12 items-center justify-center rounded-[18px] border border-[#c9fb60]/25 bg-[#c9fb60]/[.07] px-4 text-xs font-black text-[#c9fb60]">🏆 HALL OF CHAMPIONS · GANADORES 2026 ↓</a>}
        {showingPreview ? <Suspense fallback={<p className="p-4">Cargando La Vuelta…</p>}><LaVueltaPreview participants={vueltaRows} liveReady={vueltaReady} showHistory={verifiedDirector} viewer={{name:profileName(previewViewerProfile),photo:profilePhoto(previewViewerProfile)||profilePhoto(user)}} profileId={myId} periodDay={rangeDay} /></Suspense> : topRankingClosed ? <>
          <section className="rounded-[30px] border border-[#DFFF00]/30 bg-[#111411] p-6 sm:p-8" aria-label="TopRanking finalizado">
            <p className="text-[10px] font-black uppercase tracking-[.22em] text-[#DFFF00]">TEMPORADA 2027</p>
            <h1 className="mt-3 text-4xl font-black tracking-tight">No es un adiós.<br/><span className="text-[#DFFF00]">Es un cambio de pista.</span></h1>
            <p className="mt-4 text-sm leading-6 text-white/70">El TopRanking individual y sus premios cerraron el 31 de diciembre de 2026. Tus salidas, tus kilómetros y tu historial siguen intactos. La Vuelta 2027 nos invita a avanzar en comunidad.</p>
            <p className="mt-3 text-xs text-white/55">Los premios de octubre, noviembre y diciembre se conservan para su entrega.</p>
          </section>
          <p className="mt-5 text-xs text-white/60">Archivo histórico · Premios 2026. El archivo se conserva para su revisión y liquidación.</p>
          <Link to={user ? '/app/actividad' : '/'} className="mt-5 flex min-h-12 items-center justify-center rounded-[18px] border border-white/10 bg-white/[.04] text-xs font-black text-white/55">{user ? 'VOLVER AL ROLLER FEED' : 'VOLVER A PUNTA ROLLERS'}</Link>
        </> : <>
        <section className="relative isolate overflow-hidden rounded-[30px] border border-[#c9fb60]/20 bg-[#111419] px-5 pb-6 pt-7 shadow-[0_25px_80px_rgba(0,0,0,.38)] sm:px-8 sm:py-9">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -left-24 -top-32 h-80 w-80 rounded-full bg-[#c9fb60]/[.12] blur-[85px] motion-safe:animate-pulse" />
            <div className="absolute -bottom-32 -right-24 h-80 w-80 rounded-full bg-[#c9fb60]/[.10] blur-[90px] motion-safe:animate-pulse [animation-delay:1.2s]" />
            <div className="absolute left-1/2 top-[42%] h-[310px] w-[310px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#c9fb60]/[.12] motion-safe:animate-[spin_32s_linear_infinite] sm:h-[440px] sm:w-[440px]"><span className="absolute left-1/2 top-0 h-2 w-2 rounded-full bg-[#c9fb60] shadow-[0_0_22px_#c9fb60]" /></div>
            <div className="absolute left-1/2 top-[42%] h-[240px] w-[240px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/[.11] motion-safe:animate-[spin_45s_linear_infinite_reverse] sm:h-[340px] sm:w-[340px]" />
            <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(201,251,96,.07)_1px,transparent_1px),linear-gradient(90deg,rgba(201,251,96,.07)_1px,transparent_1px)] [background-size:42px_42px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
            <span className="absolute left-[11%] top-[32%] text-xl text-[#c9fb60]/60 motion-safe:animate-pulse">✦</span><span className="absolute right-[12%] top-[58%] text-2xl text-[#c9fb60]/50 motion-safe:animate-pulse [animation-delay:1s]">✳</span>
          </div>
          <div className="relative">
            <div className="flex flex-wrap items-center justify-center gap-3 text-center">
              <span className="inline-flex items-center gap-2 text-[9px] font-black uppercase tracking-[.18em] text-[#c9fb60] sm:text-[10px]"><span className="h-2 w-2 rounded-full bg-[#c9fb60] shadow-[0_0_15px_#c9fb60] motion-safe:animate-pulse" /> PUNTA ROLLERS / PERFORMANCE</span>
              <span className="rounded-full border border-[#c9fb60]/25 bg-[#c9fb60]/[.08] px-3 py-1.5 text-[9px] font-black tracking-[.14em] text-[#c9fb60]">● EN VIVO</span>
            </div>
            <div className="relative mt-10 text-center sm:mt-12">
              <p className="text-[10px] font-bold uppercase tracking-[.34em] text-white/55 sm:text-xs">Cada kilómetro cuenta.</p>
              <h1 className="relative mt-4 flex items-baseline justify-center whitespace-nowrap text-[clamp(53px,13vw,118px)] font-black uppercase italic leading-[.9] tracking-[-.095em] drop-shadow-[0_12px_35px_rgba(0,0,0,.4)]" aria-label="RUN KING, ranking de Punta Rollers"><span className="text-[#f3f1e9]">RUN</span><span className="text-[#c9fb60] [text-shadow:0_0_45px_rgba(201,251,96,.25)]">KING.</span></h1>
              <p className="mt-3 text-[10px] font-black uppercase tracking-[.26em] text-[#c9fb60]/70">RUN THE DISTANCE · OWN THE CROWN</p>
            </div>
            <p className="mx-auto mt-7 max-w-lg text-center text-[13px] leading-6 text-white/65">No se trata solo de llegar primero. Se trata de sumar kilómetros, superar tus marcas y avanzar con la comunidad.</p>
            <div className="mt-7 grid grid-cols-2 gap-2 rounded-[18px] border border-white/10 bg-black/30 p-1.5" role="group" aria-label="Período del ranking">
              <button type="button" onClick={() => changePeriod('week')} aria-pressed={period === 'week'} className={`min-h-12 rounded-[13px] px-3 text-xs font-black uppercase tracking-[.08em] transition ${period === 'week' ? 'bg-[#c9fb60] text-[#111419] shadow-[0_5px_24px_rgba(201,251,96,.18)]' : 'text-white/55 hover:bg-white/5'}`}>Esta semana</button>
              <button type="button" onClick={() => changePeriod('month')} aria-pressed={period === 'month'} className={`min-h-12 rounded-[13px] px-3 text-xs font-black uppercase tracking-[.08em] transition ${period === 'month' ? 'bg-[#c9fb60] text-[#111419] shadow-[0_5px_24px_rgba(201,251,96,.18)]' : 'text-white/55 hover:bg-white/5'}`}>Este mes</button>
            </div>
          </div>
        </section>

        {!loading && !message && ranking.length > 0 && <section className="overflow-hidden rounded-[30px] border border-[#c9fb60]/20 bg-[radial-gradient(circle_at_50%_0%,rgba(201,251,96,.12),transparent_48%),#14181b] p-5 sm:p-7"><div className="mb-5 flex items-center justify-between"><span className="text-[10px] font-black uppercase tracking-[.24em] text-[#c9fb60]">01 / LOS QUE MARCAN EL RITMO</span><span className="text-xl">🏆</span></div><Podium ranking={ranking} period={period} statuses={statuses} /></section>}

        {!loading && !message && octoberSnapshot && montevideoToday().date <= '2026-11-07' && <section className="relative mt-5 overflow-hidden rounded-[32px] border border-[#c9fb60]/35 bg-[radial-gradient(circle_at_80%_0%,rgba(201,251,96,.19),transparent_45%),linear-gradient(145deg,#252c28,#111719_70%)] p-5 shadow-[0_20px_60px_rgba(0,0,0,.25)] sm:p-7" aria-label="Celebración PR Unlock octubre">
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true"><span className="absolute left-[8%] top-[10%] text-2xl opacity-65 motion-safe:animate-bounce">✦</span><span className="absolute right-[12%] top-[15%] text-xl text-[#c9fb60] opacity-70 motion-safe:animate-pulse">✳</span><span className="absolute left-[65%] top-[45%] text-3xl opacity-45 motion-safe:animate-pulse">✦</span><span className="absolute bottom-7 left-[16%] text-lg opacity-50">✳</span><span className="absolute bottom-5 right-[7%] text-2xl opacity-60">✦</span></div>
          <div className="relative"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] font-black uppercase tracking-[.2em] text-[#c9fb60]">🎉 PR UNLOCK / OCTUBRE 2026</p><span className="rounded-full border border-[#c9fb60]/25 bg-[#c9fb60]/10 px-3 py-1 text-[9px] font-black uppercase text-[#c9fb60]">{octoberResult?.finalized_at && montevideoToday().date > '2026-10-31' ? '🏆 RESULTADO OFICIAL' : montevideoToday().date <= '2026-10-31' ? 'EN CURSO · CIERRA 31/10' : 'CIERRE EN VERIFICACIÓN'}</span></div>
            <h2 className="mt-5 max-w-[540px] text-[clamp(29px,7vw,54px)] font-black uppercase italic leading-[.97] tracking-tight text-[#f3f1e9]">{montevideoToday().date <= '2026-10-31' ? '¡ESTAMOS HACIENDO HISTORIA!' : '¡ESTO LO LOGRAMOS JUNTOS!'} <span className="text-[#c9fb60]">✦</span></h2>
            <p className="mt-3 max-w-lg text-xs leading-5 text-white/60">Cada vuelta, cada entrenamiento y cada kilómetro cuentan. Mirá lo que construimos entre todos en esta misión.</p>
            <div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-[20px] border border-white/10 bg-black/30 p-4"><p className="text-[9px] font-black uppercase tracking-[.13em] text-white/45">KILÓMETROS DE LA COMUNIDAD</p><p className="mt-2 text-[clamp(27px,6vw,42px)] font-black leading-none text-[#c9fb60]">{(octoberResult?.finalized_at ? Number(octoberResult.group_km ?? octoberSnapshot.total) : octoberSnapshot.total).toLocaleString('es-UY',{maximumFractionDigits:1})}<span className="ml-1 text-base text-white/60">km</span></p><p className="mt-2 text-[10px] text-white/40">{octoberSnapshot.participants} rollers participaron</p></div><div className="rounded-[20px] border border-white/10 bg-black/30 p-4"><p className="text-[9px] font-black uppercase tracking-[.13em] text-white/45">{octoberResult?.finalized_at ? 'PREMIO CONSEGUIDO' : 'PREMIO DESBLOQUEADO HASTA AHORA'}</p><p className="mt-2 text-lg font-black leading-tight text-[#f3f1e9]">{octoberResult?.finalized_at ? (octoberResult.prize_title || 'Sin premio confirmado') : (octoberSnapshot.prize || 'Todavía por desbloquear')}</p><p className="mt-2 text-[10px] text-[#c9fb60]">Nivel {octoberResult?.finalized_at ? octoberResult.unlocked_level : octoberSnapshot.level} de 3</p></div></div>
            <div className="mt-4 flex items-center gap-4 rounded-[22px] border border-[#c9fb60]/20 bg-[#c9fb60]/[.06] p-4">{octoberResult?.finalized_at && octoberResult.winner_profile_id ? <PodiumAvatar row={{name:octoberResult.winner_name,photo:octoberResult.winner_photo}} size="xl"/> : octoberSnapshot.leader ? <PodiumAvatar row={octoberSnapshot.leader} size="xl"/> : <span className="text-4xl">🏆</span>}<div className="min-w-0"><p className="text-[10px] font-black uppercase tracking-[.15em] text-[#c9fb60]">{octoberResult?.finalized_at && octoberResult.winner_profile_id && montevideoToday().date > '2026-10-31' ? '🏆 LA PERSONA GANADORA ES...' : '⚡ QUIEN MÁS KILÓMETROS SUMÓ HASTA AHORA'}</p><h3 className="mt-1 truncate text-xl font-black sm:text-2xl">{octoberResult?.finalized_at && octoberResult.winner_profile_id && montevideoToday().date > '2026-10-31' ? octoberResult.winner_name : octoberSnapshot.leader?.name || 'Por definir'}</h3><p className="mt-1 text-xs text-white/55">{octoberResult?.finalized_at && octoberResult.winner_profile_id && montevideoToday().date > '2026-10-31' ? '¡Felicitaciones! Nos pondremos en contacto con la persona ganadora.' : `${octoberSnapshot.leader?.km.toLocaleString('es-UY',{maximumFractionDigits:1}) || '0'} km · Liderazgo provisional, sujeto a verificación.`}</p></div></div>
            {montevideoToday().date > '2026-10-31' && !octoberResult?.finalized_at && <p className="mt-3 text-[11px] font-medium text-white/50">El resultado oficial se publicará después de verificar las actividades y el premio.</p>}
          </div>
        </section>}

          <HallOfChampions octoberResult={octoberResult} novemberResult={novemberResult} />
          <PRUnlock campaign={unlockCampaign} ranking={unlockRanking} result={unlockResult} preview={montevideoToday().date < '2026-11-01'} demo={false} />


        {loading ? <div className="mt-4 rounded-[28px] border border-white/10 bg-white/[.03] p-6 text-center text-xs text-white/35">Actualizando kilómetros de Strava…</div> : message ? <div className="mt-4 rounded-[28px] border border-red-300/15 bg-red-400/[.06] p-5 text-xs text-red-200">{message}</div> : <div className="pr-ranking-results mt-5 space-y-5">





          <section className="rounded-[26px] border border-white/10 bg-[#191d21] p-5 sm:p-6">
            <div className="flex items-end justify-between gap-4">
              <div><p className="text-[9px] font-black uppercase tracking-[.17em] text-white/30">{periodLabel}</p><h2 className="mt-1 text-3xl font-black tracking-tight text-[#c9fb60]">{totalKm.toLocaleString('es-UY',{maximumFractionDigits:1})} km en juego</h2></div>
              <div className="text-right"><p className="text-2xl font-black text-[#c9fb60]">{ranking.length}</p><p className="text-[8px] font-black uppercase text-white/25">rollers sumando</p></div>
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/[.06]"><div className="h-full rounded-full bg-gradient-to-r from-[#a4e449] via-[#c9fb60] to-[#e7d48c]" style={{width:`${ranking.length ? 100 : 0}%`}} /></div>
            <p className="mt-3 text-[9px] text-white/28">Período: {longDate(currentRange.start)} → {longDate(currentRange.end)}</p>
          </section>




          {myRow && <section className="overflow-hidden rounded-[30px] border border-[#c9fb60]/25 bg-[radial-gradient(circle_at_100%_0%,rgba(201,251,96,.16),transparent_40%),#171d20] p-5">
            <p className="text-[9px] font-black uppercase tracking-[.18em] text-[#c9fb60]">TU POSICIÓN · {periodLabel}</p>
            <div className="mt-3 flex items-center gap-4">
              <PodiumAvatar row={myRow} />
              <div className="min-w-0 flex-1"><p className="text-3xl font-black">#{myPosition}</p><p className="truncate text-sm font-black">{myRow.name}</p><p className="mt-1 text-xs font-black text-[#c9fb60]">{myRow.km.toLocaleString('es-UY',{maximumFractionDigits:1})} km · {myRow.sessions} entrenos</p></div>
            </div>
          </section>}

          <PodiumDuel challenger={fourth} defender={third} gap={gapToPodium || 0} />

          <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[#191d21]">
            <div className="flex items-center justify-between border-b border-[#c9fb60]/15 px-5 py-5"><div><p className="text-[9px] font-black uppercase tracking-[.16em] text-white/30">CLASIFICACIÓN COMPLETA</p><h2 className="mt-1 text-2xl font-black tracking-tight text-[#f3f1e9]">{periodLabel}</h2></div><span className="rounded-full border border-white/10 bg-white/[.04] px-3 py-1 text-[9px] font-black text-white/40">{ranking.length}</span></div>
            {ranking.length ? <div className="divide-y divide-white/[.06]">{ranking.map((row,index)=>{
              const rank=index+1, status=statuses[String(row.alumnoId)] || ''
              return <div key={row.alumnoId} className={`flex items-center gap-2.5 px-3 py-2.5 sm:px-5 ${String(row.alumnoId)===myId?'bg-[#c9fb60]/[.07]':''}`}><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[11px] font-black ${rank===1?'bg-[#c9fb60] text-black':rank===2?'bg-slate-200 text-black':rank===3?'bg-orange-700 text-white':'bg-white/[.06] text-white/45'}`}>{rank}</span><PodiumAvatar row={row} size="sm"/><div className="min-w-0 flex-1"><p className="truncate text-sm font-black">{row.name}</p><p className="truncate text-[9px] text-white/30">{row.sessions} entreno{row.sessions===1?'':'s'}{status?` · “${status}”`:''}</p></div><div className="text-right"><p className={`whitespace-nowrap text-xs font-black sm:text-sm ${rank<=3?'text-[#c9fb60]':'text-white'}`}>{row.km.toLocaleString('es-UY',{maximumFractionDigits:1})} km</p></div></div>
            })}</div> : <div className="p-8 text-center text-xs text-white/30">Todavía no hay kilómetros para este período.</div>}
          </section>

          {period === 'month' && previousWinner && <section className="rounded-[28px] border border-sky-300/15 bg-sky-400/[.045] p-4"><p className="text-[9px] font-black uppercase tracking-[.17em] text-sky-300">📊 LÍDER DEL RANKING DEL MES ANTERIOR</p><div className="mt-3 flex items-center gap-3"><PodiumAvatar row={previousWinner}/><div><p className="text-sm font-black">{previousWinner.name}</p><p className="mt-1 text-[10px] text-white/40">registró el primer puesto con {previousWinner.km.toLocaleString('es-UY',{maximumFractionDigits:1})} km registrados</p></div></div></section>}

          <section className="rounded-[28px] border border-white/[.07] bg-black/20 p-4 text-[10px] leading-5 text-white/35"><b className="text-white/65">Cómo suma:</b> entran únicamente actividades de patinaje inline registradas en PR. Las actividades rechazadas o eliminadas no cuentan. Los deberes de Shifter que llegan desde Strava también forman parte del mismo kilometraje: no se duplican.</section>
        </div>}

        <Link to={user ? '/app/actividad' : '/'} className="mt-5 flex min-h-12 items-center justify-center rounded-[18px] border border-white/10 bg-white/[.04] text-xs font-black text-white/55">{user ? 'VOLVER AL ROLLER FEED' : 'VOLVER A PUNTA ROLLERS'}</Link>
        </>}
        {topRankingClosed && <PermanentHallOfChampions/>}
      </div>
    </Shell>
  )
}
