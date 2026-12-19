import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { supabase, uploadPublicImage } from '../lib/supabase'
import { hasQrProfileCheck, rememberQrProfileCheck, withQrDeadline } from '../lib/prCheckQrCache'
import { personalQrOwner } from '../lib/prCheckPersonalQr'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function LegacyRequiredEmailGate({ children }) {
  const { user, updateUser, refreshUser, logout } = useAuth()
  const [email, setEmail] = useState(user?.email || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  if (!user || String(user.email || '').trim()) {
    return children
  }

  async function saveEmail(e) {
    e.preventDefault()
    const clean = String(email || '').trim().toLowerCase()

    if (!EMAIL_RE.test(clean) || clean.length > 254) {
      setError('Ingresá un email válido para continuar.')
      return
    }

    setSaving(true)
    setError('')

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ email: clean, updated_at: new Date().toISOString() })
      .eq('id', user.id)

    if (updateError) {
      setSaving(false)
      setError('No pudimos guardar el email. Probá nuevamente.')
      return
    }

    updateUser({ email: clean })
    await refreshUser?.()
    setSaving(false)
  }

  return (
    <>
      {children}
      <div className="fixed inset-0 z-[9999] grid place-items-center bg-black/85 p-4 backdrop-blur-xl">
        <form onSubmit={saveEmail} className="w-full max-w-md overflow-hidden rounded-[32px] border border-orange-400/20 bg-[#0d0d0d] shadow-[0_30px_100px_rgba(0,0,0,.7)]">
          <div className="bg-gradient-to-br from-orange-500/20 via-[#16100c] to-[#0d0d0d] p-6 sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black tracking-[.22em] text-orange-300">PUNTA ROLLERS</p>
                <p className="mt-1 text-xs font-bold text-white/35">ACTUALIZÁ TU PERFIL</p>
              </div>
              <div className="grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[.04] text-xl">✉️</div>
            </div>

            <h2 className="text-3xl font-black tracking-tight text-white">Necesitamos tu email.</h2>
            <p className="mt-3 text-sm leading-6 text-white/55">
              Para seguir usando tu espacio PR necesitamos tener un correo válido asociado a tu perfil.
              Lo vamos a usar para avisos importantes, pagos, reservas y comunicaciones de Punta Rollers.
            </p>

            <label className="mt-6 block">
              <span className="text-[10px] font-black tracking-[.14em] text-white/35">EMAIL</span>
              <input
                autoFocus
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tuemail@ejemplo.com"
                className="mt-2 w-full rounded-2xl border border-white/10 bg-black/35 px-4 py-4 text-base font-semibold text-white outline-none placeholder:text-white/20 focus:border-orange-400/50"
              />
            </label>

            {error && <p className="mt-3 text-sm font-bold text-red-300">{error}</p>}

            <button
              type="submit"
              disabled={saving}
              className="mt-5 w-full rounded-2xl bg-orange-500 py-4 font-black text-black transition active:scale-[.99] disabled:opacity-60"
            >
              {saving ? 'GUARDANDO…' : 'GUARDAR Y CONTINUAR'}
            </button>

            <p className="mt-4 text-center text-[11px] leading-5 text-white/30">
              Este dato queda asociado únicamente a tu cuenta PR.
            </p>
          </div>

          <div className="border-t border-white/8 px-6 py-4 text-center">
            <button type="button" onClick={logout} className="text-xs font-bold text-white/30 underline underline-offset-4">
              Cerrar sesión
            </button>
          </div>
        </form>
      </div>
    </>
  )
}

const requiredFields=[['nombre','Nombre','text','given-name'],['apellido','Apellido','text','family-name'],['email','Correo electrónico','email','email'],['telefono','Celular / teléfono','tel','tel'],['fecha_nacimiento','Fecha de nacimiento','date','bday']]
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Montevideo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
export default function RequiredEmailGate({children}){
 const {user}=useAuth()
 if(user?.role==='alumno')return <RequiredStudentProfile key={user.id}>{children}</RequiredStudentProfile>
 return <LegacyRequiredEmailGate>{children}</LegacyRequiredEmailGate>
}
function RequiredStudentProfile({children}){
 const {user,refreshUser,logout}=useAuth(),{pathname,search}=useLocation()
 const [status,setStatus]=useState(null),[form,setForm]=useState({}),[file,setFile]=useState(null),[preview,setPreview]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[attempt,setAttempt]=useState(0),[onboarding,setOnboarding]=useState(null)
 const qrOnly=pathname==='/app/qr-id',qrOwner=personalQrOwner(user)
 const qrReady=qrOnly&&hasQrProfileCheck(qrOwner)
 useEffect(()=>{
  if(qrOnly&&hasQrProfileCheck(qrOwner))return
  let alive=true;setError('');setStatus(null);setOnboarding(null)
  const requests=signal=>{
   const profile=supabase.rpc('pr_own_profile_completion'),onboard=supabase.rpc('pr_new_student_state')
   return Promise.all(signal?[profile.abortSignal(signal),onboard.abortSignal(signal)]:[profile,onboard])
  }
  ;(qrOnly?withQrDeadline(requests,6000):requests()).then(async ([profileResult,newResult])=>{
   if(!alive)return
   const {data,error}=profileResult
   if(error||!data||newResult.error||!newResult.data){rememberQrProfileCheck(qrOwner,false);setError('No pudimos verificar tu ficha. Reintentá.');return}
   let next=newResult.data
   if(data.complete&&next.new_student&&!next.welcome_pending&&next.plan_pending){
    const retry=qrOnly?await withQrDeadline(signal=>supabase.rpc('pr_new_student_state',{p_finish:true}).abortSignal(signal),6000):await supabase.rpc('pr_new_student_state',{p_finish:true})
    if(!retry.error&&retry.data)next=retry.data
   }
   if(!alive)return
   rememberQrProfileCheck(qrOwner,Boolean(data.complete&&!next.welcome_pending))
   setOnboarding(next);setStatus(data);setForm({...data.profile,fecha_nacimiento:String(data.profile?.fecha_nacimiento||'').slice(0,10)})
  }).catch(()=>{if(alive){rememberQrProfileCheck(qrOwner,false);setError('No pudimos verificar tu ficha. Reintentá.')}})
  return()=>{alive=false}
 },[user.id,qrOwner,attempt,pathname,search])
 useEffect(()=>{if(!file){setPreview('');return}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url)},[file])
 async function finishWelcome(){setBusy(true);setError('');try{const result=await supabase.rpc('pr_new_student_state',{p_finish:true});if(result.error||!result.data||result.data.welcome_pending)throw Error('No pudimos confirmar tu bienvenida. Reintentá.');setOnboarding(result.data)}catch(e){setError(e.message||'No pudimos confirmar tu bienvenida.')}finally{setBusy(false)}}
 async function save(e){
  e.preventDefault();if(busy||!status?.required)return;setError('')
  const clean=Object.fromEntries(requiredFields.map(([k])=>[k,String(form[k]||'').trim()]))
  clean.email=clean.email.toLowerCase()
  if(!clean.nombre||!clean.apellido||!EMAIL_RE.test(clean.email)||clean.email.endsWith('@usuarios.puntarollers.app')||clean.email.length>254||!/^[0-9+().\s-]+$/.test(clean.telefono)||!/^\d{7,15}$/.test(clean.telefono.replace(/\D/g,''))||!/^\d{4}-\d{2}-\d{2}$/.test(clean.fecha_nacimiento)||clean.fecha_nacimiento>today()||(!form.foto&&!file)){setError('Completá todos los datos con información válida e incluí una foto.');return}
  setBusy(true);try{
   const {data:identity,error:authError}=await supabase.auth.getUser();if(authError||!identity.user||identity.user.id!==user.authUserId)throw Error('Tu sesión no está disponible. Volvé a ingresar.')
   if(file){const upload=await uploadPublicImage('avatars',file,String(user.id));if(upload.error||!upload.url)throw Error(upload.error||'No pudimos subir la foto.');clean.foto=upload.url}
   const {data:updated,error:writeError}=await supabase.from('profiles').update({...clean,updated_at:new Date().toISOString()}).eq('id',user.id).eq('auth_user_id',identity.user.id).select('id').maybeSingle()
   if(writeError||!updated?.id)throw Error(writeError?.message||'No pudimos confirmar el guardado.')
   const check=await supabase.rpc('pr_own_profile_completion');if(check.error||!check.data?.complete){setStatus(check.data||status);throw Error('La ficha todavía tiene datos pendientes. Revisalos.')}
   setStatus(check.data);setFile(null);
   await refreshUser?.().catch(()=>{});if(onboarding?.welcome_pending){const welcome=await supabase.rpc('pr_new_student_state',{p_finish:true});if(welcome.error||!welcome.data||welcome.data.welcome_pending)throw Error('Tu ficha se guardó. Confirmá tu bienvenida para continuar.');setOnboarding(welcome.data)}
  }catch(e){setError(e.message||'No pudimos guardar tu ficha.')}finally{setBusy(false)}
 }
 if(qrReady||(status?.complete&&onboarding&&!onboarding.welcome_pending))return children
 if(!status||!onboarding)return <main className="min-h-screen bg-[#0c0c10] px-4 py-8 text-white" aria-busy={!error}><div className="mx-auto max-w-lg rounded-[28px] border border-white/10 bg-[#171b21] p-5"><p role={error?'alert':'status'} className="text-sm text-white/75">{error||'Comprobando tu perfil…'}</p>{error&&<button type="button" onClick={()=>setAttempt(n=>n+1)} className="mt-3 block rounded-xl bg-lime-300 px-4 py-2 font-bold text-black">Reintentar</button>}<button type="button" onClick={logout} className="mt-5 text-xs text-white/55 underline">Cerrar sesión</button></div></main>
 const welcome=onboarding?.welcome_pending===true
 return <main className="min-h-screen bg-[#0c0c10] px-4 py-8 text-white"><div className="mx-auto max-w-lg rounded-[28px] border border-lime-300/25 bg-[#171b21] p-5 sm:p-7">
 <p className="text-[10px] font-black tracking-[.2em] text-lime-300">PUNTA ROLLERS · {welcome?'TU NUEVA EXPERIENCIA':'MI PERFIL'}</p><h1 className="mt-3 text-3xl font-black">{welcome?'Tu historia sobre ruedas empieza hoy.':'Completá tu ficha PR'}</h1>{welcome&&<div className="my-4 space-y-2 rounded-2xl border border-lime-300/20 bg-lime-300/5 p-4 text-sm leading-6 text-white/85"><p>¡Bienvenido a Punta Rollers! Tu espacio reúne tu QR ID de asistencia, los deberes de fundamentos, tu progreso, RollerFeed, Comunidad, insignias, cartas, música y beneficios.</p><p>Vas a poder explorar todo el universo PR. Los servicios que necesitan activación se habilitarán cuando corresponda.</p></div>}<p className="mt-2 text-sm leading-6 text-white/65">{status?.complete?'Tu ficha está completa. Confirmá para comenzar.':'Necesitamos tus datos actualizados para que puedas continuar. Los campos que ya completaste están precargados.'}</p>
 {!status?<div className="mt-5 text-sm text-white/65">{error||'Comprobando tus datos…'}{error&&<button type="button" onClick={()=>setAttempt(n=>n+1)} className="mt-3 block rounded-xl bg-lime-300 px-4 py-2 font-bold text-black">Reintentar</button>}</div>:status.complete?<div className="mt-5 space-y-3">{error&&<p role="alert" className="text-sm text-rose-200">{error}</p>}<button disabled={busy} onClick={finishWelcome} className="w-full rounded-xl bg-lime-300 py-4 font-black text-black disabled:opacity-60">{busy?'Preparando tu PR…':'Comenzar mi experiencia PR'}</button></div>:<form onSubmit={save} className="mt-5 space-y-4">
 <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-black/20 p-3"><div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full bg-lime-300/10 text-2xl text-lime-200">{preview||form.foto?<img src={preview||form.foto} alt="Foto de tu perfil" className="h-full w-full object-cover"/>:'PR'}</div><label className="min-w-0 flex-1 text-xs font-bold">Foto de perfil *<input type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block w-full text-xs" onChange={e=>{const f=e.target.files?.[0];if(!f)return;if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>10*1024*1024){setError('Elegí JPG, PNG o WEBP de hasta 10 MB.');e.target.value='';return}setError('');setFile(f)}}/><span className="mt-1 block font-normal text-white/55">JPG, PNG o WEBP · hasta 10 MB.</span></label></div>
 {requiredFields.map(([k,label,type,autocomplete])=><label key={k} className="block text-xs font-bold text-white/85">{label} *<input required type={type} autoComplete={autocomplete} max={type==='date'?today():undefined} maxLength={type==='email'?254:undefined} value={form[k]||''} onChange={e=>setForm(v=>({...v,[k]:e.target.value}))} className="mt-2 w-full min-w-0 rounded-xl border border-white/15 bg-black/30 px-3 py-3 text-base text-white"/></label>)}
 <p className="text-[11px] leading-5 text-white/60">Tu nombre y foto identifican tu perfil PR. El correo, el teléfono y la fecha de nacimiento se solicitan para la gestión de tu cuenta. Esta actualización no modifica tus preferencias de privacidad ni equivale a una autorización promocional.</p>
 {error&&<p role="alert" className="text-xs font-bold text-rose-200">{error}</p>}
 <button type="submit" disabled={busy} className="w-full rounded-xl bg-lime-300 py-4 text-sm font-black text-black disabled:opacity-60">{busy?'Guardando ficha…':'Guardar y continuar'}</button></form>}
 <button type="button" disabled={busy} onClick={logout} className="mt-5 w-full text-center text-xs text-white/55 underline">Cerrar sesión</button>
 </div></main>
}

