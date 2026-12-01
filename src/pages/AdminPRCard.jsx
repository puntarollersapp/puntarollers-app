import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppLayout from '../layouts/AppLayout'
import PRCardRequestsAdmin from '../components/prcard/PRCardRequestsAdmin'
import PRCardBenefitsAdmin from '../components/prcard/PRCardBenefitsAdmin'
import PRCardMembershipAudit from '../components/prcard/PRCardMembershipAudit'

function CommercialPortalStatus({onCatalog}) {
  const [copied,setCopied] = useState(false)
  async function copy() {
    try { await navigator.clipboard.writeText(window.location.origin+'/pr-pass/comercios');setCopied(true) } catch { setCopied(false) }
  }
  return <section className="space-y-5 rounded-3xl border border-emerald-300/20 bg-[#081410] p-5 text-white sm:p-8">
    <p className="text-xs font-bold uppercase tracking-widest text-lime-300">PR PASS · 2027</p>
    <h2 className="text-3xl font-black tracking-tight">Portal comercial</h2>
    <div className="rounded-2xl border border-amber-300/30 bg-amber-300/5 p-4" role="status"><strong className="text-amber-200">Validación comercial no habilitada</strong><p className="mt-2 text-sm text-white/70">El catálogo público, los accesos de comercios y las consultas requieren verificación y autorización antes de activarse. No hay estadísticas comerciales confirmadas disponibles en esta pantalla.</p></div>
    <div className="grid gap-3 sm:grid-cols-2"><Link to="/pr-pass" className="rounded-xl bg-lime-300 px-4 py-3 text-center font-bold text-black">Ver página pública</Link><button type="button" className="rounded-xl border border-white/20 px-4 py-3 font-semibold" onClick={copy}>{copied?'Enlace copiado':'Copiar enlace comercial'}</button><Link to="/pr-pass/comercios" className="rounded-xl border border-white/20 px-4 py-3 text-center font-semibold">Vista del portal</Link><button type="button" className="rounded-xl border border-white/20 px-4 py-3 font-semibold" onClick={onCatalog}>Administrar catálogo existente</button></div>
    <p className="text-sm text-white/60">Las consultas no equivalen a canjes. La gestión de credenciales y el historial permanecerán cerrados hasta verificar el nuevo backend.</p>
  </section>
}
export default function AdminPRCard() {
  const [section,setSection] = useState('requests')
  const tabs=[['requests','Solicitudes'],['benefits','Comercios'],['audit','Membresías'],['portal','Portal comercial']]
  return <AppLayout title="Administración PR Card" showBack>
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Administración PR Card">{tabs.map(([id,label])=><button key={id} role="tab" aria-selected={section===id} type="button" onClick={()=>setSection(id)} className={section===id?'rounded-xl bg-yellow-300 px-4 py-3 text-sm font-semibold text-black':'rounded-xl border border-white/20 px-4 py-3 text-sm text-white'}>{label}</button>)}</div>
      {section==='requests'?<PRCardRequestsAdmin/>:section==='benefits'?<PRCardBenefitsAdmin/>:section==='audit'?<PRCardMembershipAudit/>:<CommercialPortalStatus onCatalog={()=>setSection('benefits')}/>}
    </div>
  </AppLayout>
}
