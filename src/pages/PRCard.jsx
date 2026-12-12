import {Card2027Panel,useCard2027} from '../components/prcard/Card2027'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import AppLayout from '../layouts/AppLayout'
import PRCardBenefitsCarousel from '../components/prcard/PRCardBenefitsCarousel'
import { usePRCardBenefits } from '../lib/usePRCardBenefits'
import { usePRCardRequests } from '../lib/usePRCardRequests'

function loadSavedUser() {
  try {
    const saved = localStorage.getItem('pr_user')
    return saved ? JSON.parse(saved) : {}
  } catch {
    return {}
  }
}

export default function PRCardPage() {
  const card2027=useCard2027()
  const { user, updateUser } = useAuth()
  const [u, setU] = useState({ ...loadSavedUser(), ...user })
  const [loading, setLoading] = useState(true)
  const [profileError, setProfileError] = useState(false)
  const [requestSaving, setRequestSaving] = useState(false)
  const [requestMessage, setRequestMessage] = useState('')

  useEffect(() => {
    async function loadProfile() {
      const base = { ...loadSavedUser(), ...user }
      const profileId = base.id

      if (!profileId) {
        setProfileError(true)
        setU(base)
        setLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('id,nombre,apellido,documento,email,fecha_nacimiento,miembro_desde,prcard_activa')
        .eq('id', profileId)
        .maybeSingle()

      setProfileError(Boolean(error) || !data)
      if (!error && data) {
        const updated = {
          ...base,
          nombre: data.nombre || base.nombre,
          apellido: data.apellido || base.apellido,
          email: data.email || base.email,
          fechaNacimiento: data.fecha_nacimiento || base.fechaNacimiento,
          documento: data.documento || base.documento,
          miembroDesde: data.miembro_desde || base.miembroDesde || '2026',
          prcardActiva: Boolean(data.prcard_activa),
          prcard: {
            activa: Boolean(data.prcard_activa),
            link: 'https://puntarollerscard.com/',
          },
        }

        setU(updated)
        localStorage.setItem('pr_user', JSON.stringify(updated))
        updateUser?.(updated)
      } else {
        setU(base)
      }

      setLoading(false)
    }

    loadProfile()
  }, [user?.id])

  const prcardActive = !loading && !profileError && Boolean(u.prcardActiva || u.prcard?.activa)
  const prcardBenefits = usePRCardBenefits(!loading && !profileError)
  const requests = usePRCardRequests(!loading && !profileError)
  const pendingRequest = requests.requests.some(item => item.status === 'pending')
  const approvedRequest = requests.requests.some(item => item.status === 'approved')
  const requestProfileIncomplete = !String(u.nombre || '').trim() || !String(u.apellido || '').trim() || !String(u.documento || '').trim() || !/^\S+@\S+\.\S+$/.test(String(u.email || '')) || !/^\d{4}-\d{2}-\d{2}$/.test(String(u.fechaNacimiento || u.fecha_nacimiento || ''))
  async function requestCard() {
    setRequestSaving(true)
    setRequestMessage('')
    try {
      await requests.submit()
      setRequestMessage('Hemos recibido tus datos. El equipo de Punta Rollers revisará tu solicitud.')
    } catch (error) {
      setRequestMessage(error?.message || 'No se pudo enviar la solicitud.')
    } finally {
      setRequestSaving(false)
    }
  }
  const cardVerified = !profileError && prcardActive && prcardBenefits.eligible
  const cardChecking = !profileError && prcardActive && (loading || prcardBenefits.loading)
  const cardStatus = profileError || prcardBenefits.error ? 'NO DISPONIBLE' : cardChecking ? 'VERIFICANDO' : cardVerified ? 'ACTIVA' : prcardActive ? 'EN VERIFICACIÓN' : approvedRequest ? 'SOLICITUD APROBADA' : pendingRequest ? 'SOLICITUD PENDIENTE' : 'SIN ACTIVAR'

  if(card2027.eligible)return <AppLayout title="Mi PR Card 2027" showBack><div className="pr-page space-y-4 pb-12"><Card2027Panel full data={card2027}/></div></AppLayout>
  return (
    <AppLayout title="Mi PRCard" showBack>
      <div className="px-4 py-4 space-y-5">

        {loading && (
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-sm text-white/50">
            Cargando PRCard...
          </div>
        )}

        <div className="animate-fade-up">
          <p className="text-white/30 text-xs font-body uppercase tracking-wider mb-3 text-center">
            Tarjeta de miembro
          </p>

          <div
            className="pr-card relative rounded-3xl overflow-hidden"
            style={{
              aspectRatio: '1.586',
              boxShadow: '0 20px 60px rgba(0,0,0,0.8), 0 0 40px rgba(201,168,76,0.15)',
              border: '1px solid rgba(201,168,76,0.3)',
              opacity: cardVerified ? 1 : 0.65,
            }}
          >
            <div
              className="absolute inset-0 shimmer-gold opacity-60"
              style={{
                background: 'linear-gradient(105deg, transparent 40%, rgba(201,168,76,0.08) 50%, transparent 60%)',
                backgroundSize: '200% 100%',
              }}
            />

            <div className="absolute inset-0 p-5 flex flex-col justify-between z-10">
              <div className="flex items-start justify-between">
                <img
                  src="/logo.png"
                  alt="PR"
                  className="w-12 h-12 object-contain"
                  style={{ filter: 'drop-shadow(0 0 8px rgba(201,168,76,0.6))' }}
                />

                <div className="text-right">
                  <p
                    className="font-display text-xs font-semibold"
                    style={{ color: 'rgba(201,168,76,0.6)', letterSpacing: '0.15em' }}
                  >
                    PUNTA ROLLERS
                  </p>
                  <p className="font-body text-white/30 text-[10px] tracking-wider">
                    MEMBER CARD
                  </p>
                </div>
              </div>

              <div>
                <p className="font-display text-lg font-bold text-white tracking-wide">
                  {(u.nombre || 'Alumno').toUpperCase()}
                </p>

                <div className="flex items-center justify-between mt-1">
                  <div>
                    <p className="text-[10px] text-white/30 font-body uppercase tracking-wider">
                      Documento
                    </p>
                    <p className="text-white/70 text-sm font-mono">
                      {u.documento || '—'}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[10px] text-white/30 font-body uppercase tracking-wider">
                      Miembro desde
                    </p>
                    <p className="text-white/70 text-sm font-body">
                      {u.miembroDesde || '2026'}
                    </p>
                  </div>

                  <div
                    className="px-2.5 py-1 rounded-lg text-xs font-body font-bold"
                    style={{
                      background: cardVerified ? 'rgba(201,168,76,0.2)' : 'rgba(239,68,68,0.14)',
                      color: cardVerified ? '#E8D48E' : '#fca5a5',
                      border: cardVerified ? '1px solid rgba(201,168,76,0.4)' : '1px solid rgba(239,68,68,0.35)',
                    }}
                  >
                    {cardStatus}
                  </div>
                </div>
              </div>
            </div>

            <div
              className="absolute -bottom-20 -left-20 w-48 h-48 rounded-full opacity-10"
              style={{ background: 'radial-gradient(ellipse, #C9A84C, transparent)' }}
            />
          </div>
        </div>

        <div className="animate-fade-up stagger-1 glass rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-white font-body font-semibold text-sm">
              Estado de PRCard
            </p>

            <span
              className="text-xs px-2 py-0.5 rounded-full font-body"
              style={{
                background: cardVerified ? 'rgba(16,185,129,0.18)' : 'rgba(239,68,68,0.15)',
                color: cardVerified ? '#6ee7b7' : '#fca5a5',
                border: cardVerified ? '1px solid rgba(16,185,129,0.25)' : '1px solid rgba(239,68,68,0.25)',
              }}
            >
              {cardStatus}
            </span>
          </div>

          <div className="space-y-2 text-sm font-body">
            {[
              { label: 'Tipo', value: cardVerified ? 'PR Card' : 'Pendiente de verificación' },
              { label: 'Vencimiento', value: 'Consultá la vigencia en tu tarjeta' },
              { label: 'Beneficios', value: cardVerified ? 'Descuentos disponibles' : 'No habilitados todavía' },
              { label: 'Plataforma', value: cardVerified ? 'Disponible' : 'Pendiente' },
            ].map(r => (
              <div key={r.label} className="flex justify-between gap-4">
                <span className="text-white/40">{r.label}</span>
                <span className="text-white/80 text-right">{r.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div id="beneficios-prcard"><PRCardBenefitsCarousel cardActive={prcardActive} benefits={prcardBenefits.benefits} loading={prcardBenefits.loading} verified={prcardBenefits.eligible} error={prcardBenefits.error} /></div>

        {profileError || prcardBenefits.error ? (
          <div role="alert" className="rounded-2xl border border-red-300/20 bg-red-300/5 p-4 text-sm text-white/75">No pudimos verificar tu perfil o tus beneficios en este momento. Por seguridad, no habilitamos descuentos ni nuevas solicitudes hasta recuperar la conexión.</div>
        ) : cardVerified ? (
          <div
            className="animate-fade-up stagger-2 rounded-3xl p-5 space-y-4"
            style={{
              background: 'linear-gradient(135deg, rgba(201,168,76,0.12), rgba(255,255,255,0.035))',
              border: '1px solid rgba(201,168,76,0.22)',
              boxShadow: '0 20px 60px rgba(0,0,0,0.35)',
            }}
          >
            <div>
              <p className="section-label">Dentro de Punta Rollers</p>
              <h2 className="text-white text-xl font-semibold mt-2">
                Tu PR Card está integrada
              </h2>
              <p className="text-white/45 text-sm mt-2">
                Consultá tus comercios y descuentos directamente en Punta Rollers, sin cambiar de plataforma.
              </p>
            </div>

            <a href="#beneficios-prcard" className="block w-full rounded-2xl bg-[#C9A84C] py-4 text-center text-sm font-bold text-[#08080d] active:scale-[0.98]">Ver mis beneficios</a>
          </div>
        ) : prcardActive ? (
          <div className="animate-fade-up stagger-2 rounded-3xl border border-amber-300/20 bg-amber-300/5 p-5 space-y-2" role="status">
            <p className="text-amber-100 font-semibold">Tu membresía está en verificación</p>
            <p className="text-sm text-white/60">Todavía no podemos habilitar tus descuentos. El equipo de Punta Rollers debe confirmar tu tarjeta antes de activarlos.</p>
          </div>
        ) : requests.loading ? (
          <div role="status" className="rounded-2xl border border-white/10 p-5 text-sm text-white/60">Consultando el estado de tu solicitud…</div>
        ) : approvedRequest ? (
          <div role="status" className="rounded-3xl border border-emerald-300/20 bg-emerald-300/5 p-5 text-sm text-emerald-100">Tu solicitud de PR Card fue aprobada. Estamos verificando la vinculación de tu tarjeta; no necesitás solicitarla nuevamente.</div>
        ) : pendingRequest ? (
          <div role="status" className="rounded-3xl border border-yellow-300/20 bg-yellow-300/5 p-5 text-sm text-yellow-100">Tu solicitud de PR Card está pendiente de revisión. No necesitás enviarla nuevamente.</div>
        ) : (
          <div
            className="animate-fade-up stagger-2 rounded-3xl p-5 space-y-4"
            style={{
              background: 'linear-gradient(135deg, rgba(201,168,76,0.12), rgba(255,255,255,0.035))',
              border: '1px solid rgba(201,168,76,0.22)',
              boxShadow: '0 20px 60px rgba(0,0,0,0.35)',
            }}
          >
            <div>
              <p className="section-label">Club de beneficios</p>
              <h2 className="text-white text-xl font-semibold mt-2">
                Solicitá tu PRCard
              </h2>
              <p className="text-white/45 text-sm mt-2">
                Tu PRCard todavía no está activa. Podés solicitarla y el equipo PR revisará tu acceso.
              </p>
            </div>

            {requestMessage && <p role="status" className="text-sm text-yellow-100">{requestMessage}</p>}
            {requestProfileIncomplete && <p className="text-sm text-amber-100">Para solicitar tu tarjeta, primero completá nombre, apellido, documento, correo y fecha de nacimiento. <Link to="/app/perfil?editar=1" className="font-semibold underline">Actualizar mi perfil</Link>.</p>}
            <button type="button" disabled={requestSaving || requests.loading || Boolean(requests.error) || requestProfileIncomplete} onClick={requestCard} className="block w-full rounded-2xl bg-[#C9A84C] py-4 text-center text-sm font-bold text-[#08080d] disabled:opacity-50">
              {requestSaving ? 'Enviando solicitud…' : 'Solicitar mi tarjeta de beneficios'}
            </button>
            {requests.error && <p role="alert" className="text-sm text-amber-100">No pudimos comprobar si ya tenés una solicitud. Por seguridad, no enviaremos otra hasta recuperar la conexión.</p>}
          </div>
        )}

      </div>
    </AppLayout>
  )
}
