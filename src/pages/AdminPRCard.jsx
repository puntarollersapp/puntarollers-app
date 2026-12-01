import { useState } from 'react'
import AppLayout from '../layouts/AppLayout'
import PRCardRequestsAdmin from '../components/prcard/PRCardRequestsAdmin'
import PRCardBenefitsAdmin from '../components/prcard/PRCardBenefitsAdmin'
import PRCardMembershipAudit from '../components/prcard/PRCardMembershipAudit'
import PRPassCommerceAdmin from '../components/prcard/PRPassCommerceAdmin'

export default function AdminPRCard() {
  const [section,setSection] = useState('requests')
  const tabs=[['requests','Solicitudes'],['benefits','Comercios'],['audit','Membresías'],['portal','Portal comercial']]
  return <AppLayout title="Administración PR Card" showBack>
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Administración PR Card">{tabs.map(([id,label])=><button key={id} role="tab" aria-selected={section===id} type="button" onClick={()=>setSection(id)} className={section===id?'rounded-xl bg-yellow-300 px-4 py-3 text-sm font-semibold text-black':'rounded-xl border border-white/20 px-4 py-3 text-sm text-white'}>{label}</button>)}</div>
      {section==='requests'?<PRCardRequestsAdmin/>:section==='benefits'?<PRCardBenefitsAdmin/>:section==='audit'?<PRCardMembershipAudit/>:<PRPassCommerceAdmin onCatalog={()=>setSection('benefits')}/>}
    </div>
  </AppLayout>
}
