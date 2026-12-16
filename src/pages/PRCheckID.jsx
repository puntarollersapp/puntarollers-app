import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { readDisplayedQr, saveDisplayedQr, withQrDeadline } from '../lib/prCheckQrCache'
import AppLayout from '../layouts/AppLayout'

/**
 * PR Check rollout: only the authenticated Claudio administrator profile
 * can see the private preview. Never use client-side checks as the only
 * security boundary; all QR/attendance RPCs enforce auth.uid() server-side.
 */
export function isPRCheckPreviewOwner(user) { return Boolean(user?.id && user?.authUserId) }

export default function PRCheckID() {
  const { user, loading } = useAuth()
  if (loading) return <AppLayout title="QR ID"><p className="p-6 text-white/60">Cargando credencial…</p></AppLayout>
  if (!isPRCheckPreviewOwner(user)) return <AppLayout title="QR ID"><p className="p-6">Iniciá sesión para ver tu credencial.</p></AppLayout>
  const owner = JSON.stringify([user.authUserId, user.id])
  return <PersonalQr key={owner} owner={owner} user={user} />
}

function PersonalQr({owner,user}) {
  const [history,setHistory] = useState([])
  const [monthTotal,setMonthTotal] = useState(null)
  const [qr,setQr] = useState(()=>readDisplayedQr(owner))
  const [error,setError] = useState('')
  const [attempt,setAttempt] = useState(0)
  useEffect(()=>{
    if (qr) return
    let alive=true
    ;(async()=>{
      try {
        const url=await withQrDeadline(async signal=>{
          const before=await supabase.auth.getSession()
          if(before.data?.session?.user?.id!==user.authUserId || signal.aborted) {
            throw new Error('No se pudo verificar tu sesión para el QR.')
          }
          const {data,error:rpcError}=await supabase.rpc('pr_check_my_id').abortSignal(signal)
          if(rpcError) throw new Error('No se pudo cargar tu QR.')
          const after=await supabase.auth.getSession()
          if(after.data?.session?.user?.id!==user.authUserId || signal.aborted) {
            throw new Error('La sesión cambió. Volvé a abrir tu QR.')
          }
          const token=data?.[0]?.qr_token
          if(!token) throw new Error('No hay una credencial habilitada para esta cuenta.')
          const QR=await import('qrcode')
          return QR.toDataURL('PRCHECK:'+token,{width:420,margin:3,errorCorrectionLevel:'H'})
        })
        if(alive) { saveDisplayedQr(owner,url); setQr(url) }
      } catch(e) {
        if(alive) setError(e.message||'No se pudo mostrar el QR.')
      }
    })()
    return()=>{alive=false}
  },[owner,qr,attempt,user.authUserId])

  useEffect(()=>{if(!user?.authUserId)return;let active=true;const refresh=async()=>{if(document.visibilityState==='hidden')return;const month=new Date().toLocaleDateString('en-CA',{timeZone:'America/Montevideo'}).slice(0,7)+'-01';const [historyResult,monthResult]=await Promise.all([supabase.rpc('pr_check_my_attendance'),supabase.rpc('pr_check_student_month',{p_month:month})]);if(!active)return;if(!historyResult.error)setHistory(historyResult.data||[]);if(!monthResult.error)setMonthTotal(Number(monthResult.data?.[0]?.attendance_count||0))};refresh();const channel=supabase.channel('pr-check-my-attendance-'+user.authUserId).on('postgres_changes',{event:'INSERT',schema:'public',table:'pr_check_attendance'},refresh).subscribe();const timer=setInterval(refresh,30000);document.addEventListener('visibilitychange',refresh);return()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh);supabase.removeChannel(channel)}},[user?.authUserId])
  
  return <AppLayout title="QR ID" showBack><div className="mx-auto max-w-lg px-4 pb-28 pt-6"><section className="relative overflow-hidden rounded-[32px] border border-lime-300/25 bg-gradient-to-br from-[#192a19] via-[#121b18] to-[#090b10] p-6 text-white"><div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-lime-300/10 blur-3xl"/><div className="relative flex items-start justify-between gap-3"><div className="min-w-0 flex-1"><p className="text-[10px] font-black uppercase tracking-[.24em] text-lime-300">PUNTA ROLLERS · PR CHECK</p><h1 className="mt-3 font-display text-4xl">QR ID</h1><p className="mt-2 text-sm text-white/60">Tu credencial digital personal.</p></div><img src="/pr-check-qr-id-logo.png" alt="Emblema PR QR ID" className="relative h-[126px] w-[84px] shrink-0 rounded-lg object-contain drop-shadow-[0_0_14px_rgba(245,186,67,.23)] sm:h-[150px] sm:w-[100px]" loading="eager"/></div><div className="mt-6 flex items-center gap-3"><div className="grid h-16 w-16 place-items-center overflow-hidden rounded-2xl bg-white/10">{user?.foto?<img src={user.foto} alt="" className="h-full w-full object-cover"/>:<span className="text-xl font-black">PR</span>}</div><div><p className="text-lg font-bold">{[user?.nombre,user?.apellido].filter(Boolean).join(' ')}</p><p className="text-xs font-bold uppercase tracking-widest text-lime-300">Credencial personal</p></div></div><div className="mt-7 rounded-[24px] bg-white p-5 text-center text-gray-900">{qr?<><img src={qr} alt="Tu código QR personal para PR Check" width="300" height="300" className="mx-auto aspect-square w-full max-w-[300px]"/><a href={qr} download="Punta-Rollers-QR-personal.png" className="mt-3 inline-block rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold">Guardar QR en el celular</a></>:error?<div role="alert" className="grid min-h-[180px] place-content-center gap-3 text-sm text-red-700"><p>{error}</p><button type="button" className="rounded-xl border border-gray-300 px-4 py-2 font-semibold" onClick={()=>{setError('');setAttempt(value=>value+1)}}>Reintentar</button></div>:<div role="status" className="grid min-h-[220px] place-items-center text-sm">Cargando tu QR personal…</div>}</div><p className="mt-4 text-center text-xs leading-5 text-white/50">Tu código es personal. Mostralo al profesor al llegar a clase.</p></section><section className="mt-5 rounded-[26px] border border-white/10 bg-white/[.035] p-5"><div className="flex items-center justify-between"><h2 className="font-bold text-white">Mis asistencias</h2><span className="rounded-full bg-lime-300/10 px-3 py-1 text-xs font-bold text-lime-300">{monthTotal===null?'—':monthTotal} este mes</span></div>{history.length===0?<p className="mt-3 text-sm text-white/40">Todavía no tenés asistencias registradas.</p>:<div className="mt-3 divide-y divide-white/10">{history.map((item,i)=><div key={i} className="flex items-center justify-between gap-3 py-3"><div><p className="text-sm font-bold text-white">{item.class_title}</p><p className="text-xs text-white/40">{new Date(item.starts_at).toLocaleDateString('es-UY',{timeZone:'America/Montevideo'})}</p></div><span className="text-xs text-lime-300">{new Date(item.scanned_at).toLocaleTimeString('es-UY',{timeZone:'America/Montevideo',hour:'2-digit',minute:'2-digit'})}</span></div>)}</div>}</section></div></AppLayout>
}
