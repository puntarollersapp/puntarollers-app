import CouponTreasury from '../features/coupons/CouponTreasury'
import WelcomeNoticeInbox from '../components/admin/WelcomeNoticeInbox'
import PaymentFamily2027,{PaymentFamilyCorrection2027} from '../components/admin/PaymentFamily2027'
import PRModal from '../components/PRModal'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import {MEMBERSHIP_START,MEMBERSHIP_PLANS,membershipPlan,paymentAmountForPlan,validMembershipAmount} from '../lib/membership2027'
import { supabase } from '../lib/supabase'

const money = (v) => new Intl.NumberFormat('es-UY',{style:'currency',currency:'UYU',minimumFractionDigits:0,maximumFractionDigits:2}).format(Number(v||0))
const monthLabel = (d) => new Date(d+'T12:00:00').toLocaleDateString('es-UY',{month:'long',year:'numeric'})
const PR_TIME_ZONE='America/Montevideo'
function montevideoParts(date=new Date()){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:PR_TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));return p}
const today = () => {const p=montevideoParts();return `${p.year}-${p.month}-${p.day}`}
const currentPeriod = () => {const p=montevideoParts();return `${p.year}-${p.month}-01`}

function formatRequestedTurns(turns){
 const days={1:'Lun',3:'Mié',6:'Sáb',lunes:'Lun',miércoles:'Mié',miercoles:'Mié',sábado:'Sáb',sabado:'Sáb'}
 return (Array.isArray(turns)?turns:[]).map(t=>[days[String(t.weekday).toLowerCase()]||t.weekday,String(t.start_time||'').slice(0,5),t.title].filter(Boolean).join(' ')).join(' · ')
}
function statusMeta(row,profile){
  if(String(profile?.estado||'').toLowerCase()==='pausado') return ['PAUSADO','bg-white/10 text-white/50 border-white/10']
  if(row?.estado==='cubierta') return ['✓ CUBIERTA','bg-violet-500/15 text-violet-200 border-violet-400/25']
  if(row?.estado==='pagado') return ['✓ PAGADO','bg-emerald-500/15 text-emerald-300 border-emerald-400/20']
  if(row?.estado==='bonificado') return ['★ BONIFICADO','bg-sky-500/15 text-sky-300 border-sky-400/20']
  if(row?.estado==='acuerdo') return ['ACUERDO','bg-violet-500/15 text-violet-300 border-violet-400/20']
  if(row?.estado==='vencido') return ['! VENCIDO','bg-red-500/15 text-red-300 border-red-400/20']
  if(row?.estado==='pendiente' && row?.vencimiento && today()<=String(row.vencimiento).slice(0,10)) return ['◷ PENDIENTE','bg-amber-500/15 text-amber-200 border-amber-400/20']
  return ['PENDIENTE','bg-amber-500/15 text-amber-200 border-amber-400/20']
}

export default function PRTesoreria(){
  const { user } = useAuth()
  const navigate = useNavigate()
  const [financeSession,setFinanceSession]=useState(null)
  const financeRole=user?.id&&financeSession?.profileId===user.id?financeSession.role:null
  useEffect(()=>{let live=true;setFinanceSession(null);if(user?.id)supabase.rpc('pr_finance_role').then(({data,error})=>{if(live)setFinanceSession({profileId:user.id,role:!error&&['director','operator'].includes(data)?data:'denied'})}).catch(()=>{if(live)setFinanceSession({profileId:user.id,role:'denied'})});return()=>{live=false}},[user?.id])
  const isAdmin=financeRole==='director'
  const canFinance=isAdmin||financeRole==='operator'
  const membershipOwner=canFinance
  // Payments commit independently of email delivery. The durable queue can be retried on opening Tesorería.
  const dispatchReceipts=()=>supabase.functions.invoke('pr-mail-2027-receipts',{body:{}}).catch(()=>null)
  useEffect(()=>{if((financeRole==='operator'||financeRole==='director')&&currentPeriod()>=MEMBERSHIP_START)void dispatchReceipts()},[financeRole])

  const [selectedPeriod,setPeriodo]=useState(currentPeriod())
  const [livePeriod,setLivePeriod]=useState(currentPeriod())
  const periodo=isAdmin?selectedPeriod:livePeriod
  const writeLock=useRef(false)
  const loadGeneration=useRef(0)
  useEffect(()=>{const refresh=()=>setLivePeriod(currentPeriod());const timer=window.setInterval(refresh,15000);window.addEventListener('focus',refresh);return()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh)}},[])
  const [profiles,setProfiles]=useState([])
  const [kidsIdentities,setKidsIdentities]=useState({})
  const [excluded,setExcluded]=useState([])
  const [showExcluded,setShowExcluded]=useState(false)
  const [dues,setDues]=useState([])
  const [moves,setMoves]=useState([])
  const [audit,setAudit]=useState(null)
  const [editingExpense,setEditingExpense]=useState(null)
  const [config,setConfig]=useState(null)
  const [query,setQuery]=useState('')
  const [filter,setFilter]=useState('por_cobrar')
  const [busy,setBusy]=useState(false)
  const [selected,setSelected]=useState(null)
  const [expenseOpen,setExpenseOpen]=useState(false)
  const [msg,setMsg]=useState('')
  const [testEmail,setTestEmail]=useState(user?.email||'')
  const [amountsOpen,setAmountsOpen]=useState(false)
  const [editingAmountId,setEditingAmountId]=useState(null)
  const [amountDrafts,setAmountDrafts]=useState({})
  const [createTreasuryOpen,setCreateTreasuryOpen]=useState(false)
  const [view,setView]=useState(()=>new URLSearchParams(window.location.search).get('section')||'cobros')
  const [unlinkedOpen,setUnlinkedOpen]=useState(false)
  const [unlinkedLimit,setUnlinkedLimit]=useState(5)
  const [listLimit,setListLimit]=useState(20)
  useEffect(()=>setListLimit(20),[filter,query,periodo,showExcluded])
  const [lastSynced,setLastSynced]=useState(null)
  const [overview,setOverview]=useState(null)
  const [overviewError,setOverviewError]=useState('')
  const [privateTotals,setPrivateTotals]=useState(null)
  const [membershipRequests,setMembershipRequests]=useState({})
  const [membershipRequestError,setMembershipRequestError]=useState('')
  const readMembershipRequests=()=>periodo>=MEMBERSHIP_START&&periodo<=currentPeriod()?supabase.rpc('pr_finance_membership_requests_2027',{p_periodo:periodo}):Promise.resolve({data:[],error:null})
  function acceptMembershipRequests({data,error}){setMembershipRequestError(error?'No pudimos consultar las solicitudes de membresía. Consultá al alumno antes de registrar el pago.':'');setMembershipRequests(error?{}:Object.fromEntries((Array.isArray(data)?data:[]).filter(r=>r.periodo===periodo&&r.alumno_id&&membershipPlan(r.plan)).map(r=>[r.alumno_id,r])))}

  const duplicateMessage='Esta mensualidad ya se encuentra cubierta. No se generó ningún cobro adicional.'
  async function afterFamilyPayment(corrected=false){
    setSelected(null);await load();setMsg(corrected?'✓ Cobro familiar corregido: ambos movimientos conciliados':'✓ Membresía familiar acreditada en ambos perfiles')
    if(!corrected)void dispatchReceipts()
  }

  async function load(){
    if(!user?.id||!canFinance)return
    const generation=++loadGeneration.current
    setBusy(true)
    try{
      if(periodo===currentPeriod()){
        const {error:ensureError}=await supabase.rpc('pr_asegurar_mensualidades',{p_periodo:periodo});if(ensureError)throw ensureError
        const {error:syncError}=await supabase.functions.invoke('pr-tesoreria-montos',{body:{action:'sync',periodo}});if(syncError)throw syncError
        const {error:stateError}=await supabase.rpc('pr_actualizar_estado_mensualidades');if(stateError)throw stateError
      }
      const [{data:p,error:pe},{data:d,error:de},{data:m,error:me},{data:c,error:ce},membershipResult] = await Promise.all([
        supabase.rpc('pr_finance_student_roster'),
        isAdmin?supabase.from('pr_mensualidades').select('*').eq('periodo',periodo).order('created_at'):supabase.rpc('pr_finance_operational_snapshot',{p_periodo:periodo}),
        isAdmin?supabase.from('pr_tesoreria_movimientos').select('*').gte('fecha',periodo).lt('fecha',new Date(new Date(periodo+'T12:00:00').setMonth(new Date(periodo+'T12:00:00').getMonth()+1)).toISOString().slice(0,10)).order('fecha',{ascending:false}):Promise.resolve({data:[],error:null}),
        supabase.from('pr_tesoreria_config').select('*').eq('id',1).single(),readMembershipRequests()
      ])
      if(pe||de||me||ce) throw new Error(pe?.message||de?.message||me?.message||ce?.message)
      const {data:excludedData,error:excludedError}=await supabase.rpc('pr_tesoreria_excluidos')
      if(excludedError)throw excludedError
      const {data:kidsData,error:kidsError}=await supabase.rpc('pr_tesoreria_kids_identidades')
      if(kidsError)throw kidsError
      if(generation!==loadGeneration.current)return
      acceptMembershipRequests(membershipResult)
      setKidsIdentities(Object.fromEntries((kidsData||[]).map(k=>[k.profile_id,k])))
      setExcluded((excludedData||[]).map(x=>x.profile_id))
      setProfiles((p||[]).filter(x=>!String(x.id).startsWith('personal_')))
      setDues(isAdmin?(d||[]):(d?.dues||[]));setPrivateTotals(isAdmin?null:d);setMoves(m||[]);setConfig(c);setLastSynced(new Date())
      if(isAdmin){const [{data,error},{data:auditData,error:auditError}]=await Promise.all([supabase.rpc('pr_finance_admin_overview',{p_periodo:periodo}),supabase.rpc('pr_finance_audit_snapshot',{p_periodo:periodo})]);if(generation===loadGeneration.current){setOverview(error?null:data);setOverviewError(error?.message||'');setAudit(auditError?null:auditData)}}else{setOverview(null);setOverviewError('');setAudit(null)}
    }catch(e){if(generation===loadGeneration.current)setMsg('No se pudo cargar Tesorería: '+e.message)}
    finally{if(generation===loadGeneration.current)setBusy(false)}
  }

  useEffect(()=>{setPrivateTotals(null);setMembershipRequests({});setMembershipRequestError('');setDues([]);setMoves([]);setProfiles([]);setOverview(null);setAudit(null);setEditingExpense(null);setExpenseOpen(false);setSelected(null);setLastSynced(null);setFilter('por_cobrar');setShowExcluded(false);setEditingAmountId(null);setAmountsOpen(false);load();return()=>{loadGeneration.current++}},[periodo,user?.id,financeRole])
  // Sincronización liviana entre Tesorería de Claudio y Lucía.
  // No ejecuta generación de cuotas ni modificaciones: solo consulta estados.
  useEffect(()=>{
    if(!user?.id||!canFinance)return
    let active=true
    const syncPayments=async()=>{
      if(document.visibilityState==='hidden'||writeLock.current)return
      const end=new Date(new Date(periodo+'T12:00:00').setMonth(new Date(periodo+'T12:00:00').getMonth()+1)).toISOString().slice(0,10)
      const [{data:raw,error},{data:liveMoves,error:moveError},{data:liveProfiles,error:profileError},membershipResult]=await Promise.all([isAdmin?supabase.from('pr_mensualidades').select('*').eq('periodo',periodo):supabase.rpc('pr_finance_operational_snapshot',{p_periodo:periodo}),isAdmin?supabase.from('pr_tesoreria_movimientos').select('*').gte('fecha',periodo).lt('fecha',end).order('fecha',{ascending:false}):Promise.resolve({data:[],error:null}),supabase.rpc('pr_finance_student_roster'),readMembershipRequests()])
      if(!active||error||moveError||profileError)return
      acceptMembershipRequests(membershipResult)
      setProfiles((liveProfiles||[]).filter(x=>!String(x.id).startsWith('personal_')))
      const data=isAdmin?raw:raw?.dues
      setDues(data||[]);setPrivateTotals(isAdmin?null:raw);setMoves(liveMoves||[]);setLastSynced(new Date())
      setSelected(prev=>{
        if(!prev)return prev
        const updated=(data||[]).find(d=>d.alumno_id===prev.profile.id)
        if(['pagado','cubierta','bonificado','acuerdo'].includes(updated?.estado)&&!['pagado','cubierta','bonificado','acuerdo'].includes(prev.due?.estado))return null
        return prev
      })
    }
    const timer=window.setInterval(syncPayments,20000)
    const onFocus=()=>syncPayments()
    window.addEventListener('focus',onFocus)
    document.addEventListener('visibilitychange',onFocus)
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus)}
  },[periodo,user?.id,financeRole])


  const merged=useMemo(()=>profiles.filter(p=>showExcluded?excluded.includes(p.id):!excluded.includes(p.id)).map(p=>({...p,due:dues.find(d=>d.alumno_id===p.id)})),[profiles,dues,excluded,showExcluded])
  const authorizedFilters=isAdmin?[['todos','Todos'],['por_cobrar','Por cobrar'],['solicitudes','Solicitudes de membresía'],['pagado','Pagados'],['pago_claudio','Acreditados a Claudio'],['pago_lucia','Acreditados a Lucía'],['vencido','Vencidos'],['bonificado','Bonificados'],['acuerdo','Acuerdos'],['pausado','Pausados'],['asistentes','Asistieron y adeudan'],['sin_cuenta','Sin cuenta vinculada']]:[['por_cobrar','Por cobrar'],['solicitudes','Solicitudes de membresía'],['pagado','Pagados'],['pago_lucia','Mis cobros'],['bonificado','Bonificados'],['cubierta','Cubiertos']]
  const matchesFilter=(x,filter)=>{
    const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    const q=normalize(query.trim())
    const okq=!q||normalize(`${x.nombre||''} ${x.apellido||''} ${x.telefono||''}`).includes(q)||(/^\d+$/.test(q)&&String(x.telefono||'').replace(/\D/g,'').includes(q))
    const paused=String(x.estado||'').toLowerCase()==='pausado'
    const st=x.due?.estado||'pendiente'
    const method=String(x.due?.metodo||'')
    const okf=
      filter==='acuerdo' && !isAdmin ? false :
      filter==='asistentes' ? (isAdmin && !paused && ['pendiente','vencido'].includes(st) && (overview?.attendance||[]).some(a=>a.id===x.id)) :
      filter==='sin_cuenta' ? (isAdmin && !x.account_linked && !kidsIdentities[x.id]) :
      filter==='solicitudes' ? (!paused&&['pendiente','vencido'].includes(st)&&Boolean(membershipRequests[x.id])) :
      filter==='pausado' ? paused :
      filter==='por_cobrar' ? (!paused && ['pendiente','vencido'].includes(st)) :
      filter==='pago_claudio' ? (isAdmin && !paused && st==='pagado' && method==='Transferencia Claudio') :
      filter==='pago_lucia' ? (!paused && st==='pagado' && method==='Transferencia Lucía') :
      filter==='pagado' ? (!paused && st==='pagado') :
      filter==='todos' ? true :
      (!paused && st===filter)
    return okq&&okf
  }
  const shown=merged.filter(x=>matchesFilter(x,filter))
  const filterCounts=Object.fromEntries(authorizedFilters.map(([key])=>[key,merged.filter(x=>matchesFilter(x,key)).length]))

  const stats=useMemo(()=>{
    const visibleDues=profiles.filter(x=>!excluded.includes(x.id)&&String(x.estado||'').toLowerCase()!=='pausado').map(x=>dues.find(d=>d.alumno_id===x.id)).filter(Boolean)
    const paid=visibleDues.filter(x=>x.estado==='pagado')
    const special=visibleDues.filter(x=>['bonificado','acuerdo'].includes(x.estado))
    const pending=visibleDues.filter(x=>x.estado==='pendiente')
    const overdue=visibleDues.filter(x=>x.estado==='vencido')
    const ingresos=moves.filter(x=>x.tipo==='ingreso').reduce((a,b)=>a+Number(b.monto||0),0)
    // El total de caja y las cuotas pagadas tienen unidades distintas.
    const confirmedIncome=moves.filter(x=>x.tipo==='ingreso'&&Number(x.monto)>0&&!['anulado_duplicado','cuponera_anulada'].includes(x.categoria))
    const breakdown=[
      ['Mensualidades',confirmedIncome.filter(x=>x.categoria==='mensualidad')],
      ['PR FLEX · Cuponeras',confirmedIncome.filter(x=>x.categoria==='cuponera')],
      ['Otros ingresos',confirmedIncome.filter(x=>!['mensualidad','cuponera'].includes(x.categoria))]
    ].map(([label,rows])=>({label,count:rows.length,amount:rows.reduce((sum,x)=>sum+Number(x.monto||0),0)})).filter(x=>x.label!=='Otros ingresos'||x.count>0)
    const gastos=moves.filter(x=>x.tipo==='gasto').reduce((a,b)=>a+Number(b.monto||0),0)
    const income=moves.filter(x=>x.tipo==='ingreso'&&x.categoria==='mensualidad')
    const claudio=income.filter(x=>x.metodo==='Transferencia Claudio').reduce((a,b)=>a+Number(b.monto||0),0)
    const lucia=income.filter(x=>x.metodo==='Transferencia Lucía').reduce((a,b)=>a+Number(b.monto||0),0)
    const totalPagado=income.reduce((a,b)=>a+Number(b.monto||0),0)
    return {paid,special,pending,overdue,ingresos,gastos,saldo:ingresos-gastos,claudio,lucia,totalPagado,confirmedIncome,breakdown}
  },[profiles,dues,excluded,moves])

  async function registerPayment(profile, form){
    if(busy||writeLock.current)return
    const amount=Number(form.monto)
    if(!Number.isFinite(amount)||amount<=0){setMsg('Ingresá el importe real que pagó el alumno.');return}
    if(periodo>=MEMBERSHIP_START&&!kidsIdentities[profile.id]&&!form.modalidad){setMsg('Elegí la modalidad de la mensualidad antes de registrar el pago.');return}
    if(form.modalidad&&(!membershipOwner||periodo<MEMBERSHIP_START||!validMembershipAmount(form.modalidad,amount))){setMsg('Revisá modalidad, período e importe antes de registrar el pago.');return}
    const existing=dues.find(d=>d.alumno_id===profile.id)
    if(['pagado','cubierta','bonificado','acuerdo'].includes(existing?.estado)){setMsg(duplicateMessage);return}
    const requested=membershipRequests[profile.id]
    const differs=requested&&form.modalidad&&requested.plan!==form.modalidad
    if(!window.confirm(`Registrar ${money(amount)} para ${profile.nombre} ${profile.apellido||''} · ${monthLabel(periodo)} · ${form.metodo}${form.modalidad?' · '+membershipPlan(form.modalidad).name:''}?${differs?'\nATENCIÓN: solicitó '+membershipPlan(requested.plan)?.name+'. Confirmá que acordaron la modalidad diferente.':''}`))return
    writeLock.current=true;setBusy(true);setMsg('')
    try{
      // Revalidar contra Supabase: la lista local puede estar desactualizada si
      // Claudio y Lucía tienen Tesorería abierta en dispositivos distintos.
      // Esto reduce dobles cobros, pero el bloqueo atómico debe estar en el RPC.
      const {data:latestRaw,error:latestDueError}=await (isAdmin?supabase.from('pr_mensualidades').select('estado').eq('alumno_id',profile.id).eq('periodo',periodo).maybeSingle():supabase.rpc('pr_finance_operational_snapshot',{p_periodo:periodo}))
      const latestDue=isAdmin?latestRaw:latestRaw?.dues?.find(d=>d.alumno_id===profile.id)
      if(latestDueError)throw new Error('No se pudo verificar el estado actual del pago. No se registró ningún cobro. Actualizá Tesorería e intentá nuevamente.')
      if(['pagado','cubierta','bonificado','acuerdo'].includes(latestDue?.estado)){
        await load()
        setSelected(null)
        setMsg(duplicateMessage)
        return
      }
      const by=`${user?.nombre||''} ${user?.apellido||''}`.trim()||'Tesorería PR'
      const paymentArgs={p_alumno_id:profile.id,p_periodo:periodo,p_monto:amount,p_fecha_pago:today(),p_metodo:form.metodo,p_observacion:form.observacion||null}
      const {error}=form.modalidad
        ?await supabase.rpc('pr_registrar_mensualidad_2027',{...paymentArgs,p_modalidad:form.modalidad})
        :await supabase.rpc('pr_registrar_mensualidad',{...paymentArgs,p_registrado_por_id:user?.id||null,p_registrado_por_nombre:by})
      if(error)throw error
      setSelected(null);await load();setMsg('✓ Pago registrado y alumno habilitado')
      if(form.modalidad)void dispatchReceipts()
    }catch(error){setMsg(/ya (figura|se encuentra)|duplicate key/i.test(error.message||'')?duplicateMessage:'No se pudo confirmar el pago. Actualizá Tesorería antes de reintentar.')}
    finally{writeLock.current=false;setBusy(false)}
  }

  async function correctPayment(profile,due,form){
    if(!isAdmin||busy||!due?.id)return
    if(due.family_payment_id||due.is_family){setMsg('Usá la corrección conjunta del núcleo familiar.');return}
    const amount=Number(form.monto)
    if(!Number.isFinite(amount)||amount<=0){setMsg('Ingresá un importe válido.');return}
    if(String(form.motivo||'').trim().length<5){setMsg('Indicá el motivo de la corrección (mínimo 5 caracteres).');return}
    if(!window.confirm(`¿Corregir el pago de ${profile.nombre} de ${money(due.monto)} a ${money(amount)}? Se conservará el historial.`))return
    setBusy(true);setMsg('')
    try{
      const {error}=await supabase.rpc('pr_corregir_pago_mensualidad',{p_mensualidad_id:due.id,p_monto:amount,p_metodo:form.metodo,p_motivo:form.motivo.trim()})
      if(error)throw error
      setSelected(null);await load();setMsg('✓ Pago corregido. Movimiento y totales actualizados; historial conservado.')
    }catch(error){setMsg('No se pudo corregir el pago: '+(error.message||'Intentá nuevamente.'))}
    finally{setBusy(false)}
  }

  async function special(profile,estado,gracia_hasta=null){
    if(busy||!isAdmin)return
    if(!window.confirm(`${estado==='bonificado'?'Bonificar sin cobrar':'Registrar acuerdo de pago para'} ${profile.nombre} ${profile.apellido||''} · ${monthLabel(periodo)}?`))return
    setBusy(true);setMsg('')
    try{
      // Evitar que una pantalla desactualizada cambie a bonificado/acuerdo
      // una mensualidad que otra persona acaba de acreditar como pagada.
      const {data:latestDue,error:latestDueError}=await supabase
        .from('pr_mensualidades')
        .select('estado')
        .eq('alumno_id',profile.id)
        .eq('periodo',periodo)
        .maybeSingle()
      if(latestDueError)throw new Error('No se pudo verificar el estado actual. No se modificó la mensualidad.')
      if(latestDue?.estado==='pagado'){
        await load()
        setSelected(null)
        setMsg('Esta mensualidad ya figura como PAGADA. No se cambió a bonificación ni acuerdo. Revisá el pago registrado.')
        return
      }
      const by=`${user?.nombre||''} ${user?.apellido||''}`.trim()||'Tesorería PR'
      const {error}=await supabase.rpc('pr_marcar_mensualidad_especial',{
        p_alumno_id:profile.id,p_periodo:periodo,p_estado:estado,p_gracia_hasta:gracia_hasta,
        p_observacion:estado==='bonificado'?'Bonificación PR':'Acuerdo de pago',
        p_registrado_por_id:user?.id||null,p_registrado_por_nombre:by
      })
      if(error)throw error
      setSelected(null);await load();setMsg('✓ Estado actualizado')
    }catch(error){setMsg('No se pudo actualizar el estado: '+(error.message||'Intentá nuevamente.'))}
    finally{setBusy(false)}
  }

  async function updateStudent(profile, updates){
    if(!isAdmin)return
    setBusy(true)
    const {error}=await supabase.from('profiles').update(updates).eq('id',profile.id)
    if(error)setMsg('No se pudo actualizar el perfil: '+error.message)
    else{setMsg('✓ Perfil actualizado');setSelected(null);await load()}
    setBusy(false)
  }

  async function pauseStudent(profile){await updateStudent(profile,{estado:'Pausado'})}
  async function resumeStudent(profile){await updateStudent(profile,{estado:'Activo'})}

  async function deleteExpense(move){
    if(!isAdmin||busy||writeLock.current)return
    if(!window.confirm('¿Eliminar este gasto? El registro quedará conservado en auditoría.'))return
    writeLock.current=true;setBusy(true)
    try{const {data,error}=await supabase.from('pr_tesoreria_movimientos').delete().eq('id',move.id).eq('tipo','gasto').select('id').maybeSingle()
      if(error||!data)throw error||new Error('Movimiento no encontrado')
      await load();setMsg('✓ Gasto eliminado con auditoría')
    }catch(error){setMsg('No se pudo confirmar la eliminación. Actualizá antes de reintentar.')}
    finally{writeLock.current=false;setBusy(false)}
  }
  async function updateExpense(form){
    if(!isAdmin||!editingExpense||busy||writeLock.current)return
    if(!form.concepto?.trim()||!form.metodo?.trim()||!form.fecha||!Number.isFinite(Number(form.monto))||Number(form.monto)<=0){setMsg('Completá los datos del gasto.');return}
    writeLock.current=true;setBusy(true)
    try{const {data,error}=await supabase.from('pr_tesoreria_movimientos').update({fecha:form.fecha,categoria:form.categoria,concepto:form.concepto.trim(),monto:Number(form.monto),metodo:form.metodo.trim(),observacion:form.observacion?.trim()||null}).eq('id',editingExpense.id).eq('tipo','gasto').select('id').maybeSingle()
      if(error||!data)throw error||new Error('Movimiento no encontrado')
      setEditingExpense(null);await load();setMsg('✓ Gasto actualizado con auditoría')
    }catch(error){setMsg('No se pudo confirmar la edición. Actualizá antes de reintentar.')}
    finally{writeLock.current=false;setBusy(false)}
  }

  async function addExpense(form){
    if(busy||writeLock.current)return
    if(!form.concepto?.trim()||!form.metodo?.trim()||!form.fecha||!Number.isFinite(Number(form.monto))||Number(form.monto)<=0||Number(form.monto)>1000000){setMsg('Ingresá fecha, concepto, método e importe válido.');return}
    if(!isAdmin&&(String(form.fecha).slice(0,7)!==currentPeriod().slice(0,7)||form.fecha>today())){setMsg('Solo podés registrar gastos del mes corriente.');return}
    writeLock.current=true;setBusy(true)
    try{
      const payload={p_fecha:form.fecha,p_categoria:form.categoria,p_concepto:form.concepto.trim(),p_monto:Number(form.monto),p_metodo:form.metodo.trim(),p_observacion:form.observacion?.trim()||null}
      const key='pr:treasury:expense:'+user.id
      const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(payload)))
      const fingerprint=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
      const pending=JSON.parse(localStorage.getItem(key)||'null')
      if(pending&&pending.fingerprint!==fingerprint){setMsg('Hay un gasto anterior sin confirmar. Reingresá los mismos datos antes de iniciar otro registro.');return}
      const id=pending?.id||crypto.randomUUID()
      localStorage.setItem(key,JSON.stringify({id,fingerprint}))
      const {data,error}=await supabase.rpc('pr_finance_register_expense',{p_request_id:id,...payload})
      if(error||!data?.ok)throw error||new Error('Registro no confirmado')
      localStorage.removeItem(key)
      setExpenseOpen(false);setMsg('✓ Gasto registrado');await load()
    }catch(error){setMsg('No se pudo confirmar el gasto. Reintentá con los mismos datos para no duplicarlo.')}
    finally{writeLock.current=false;setBusy(false)}
  }

  function openAmounts(){const drafts={};merged.forEach(item=>{drafts[item.id]=item.due?.monto||''});setAmountDrafts(drafts);setAmountsOpen(true)}

  async function saveBaseAmount(profile){
    if(dues.some(d=>d.alumno_id===profile.id&&['pagado','cubierta','bonificado','acuerdo'].includes(d.estado))){setMsg('No se modifica una cuota acreditada.');return}
    const monto=Number(amountDrafts[profile.id]||0)
    if(!Number.isFinite(monto)||monto<=0){setMsg('Ingresá un monto válido para '+profile.nombre+'.');return}
    setBusy(true)
    const {data,error}=await supabase.rpc('pr_finance_set_unpaid_amount',{p_periodo:periodo,p_alumno_id:profile.id,p_monto:monto})
    if(error)setMsg('No se pudo guardar el monto: '+error.message)
    else if(!data?.ok)setMsg('No se pudo guardar el monto.')
    else{setMsg('✓ Cuota actualizada para '+profile.nombre);setEditingAmountId(null);await load()}
    setBusy(false)
  }

  async function excludeStudent(profile,exclude=true){
    if(!isAdmin)return
    const label=[profile.nombre,profile.apellido].filter(Boolean).join(' ')
    if(!window.confirm(exclude?`¿Quitar a ${label} de Tesorería? ${kidsIdentities[profile.id]?'ATENCIÓN: ES UN PERFIL PR KID VINCULADO.':profile.account_linked?'ATENCIÓN: ES UNA CUENTA PR VINCULADA.':'Esta ficha no tiene una cuenta PR vinculada.'} Los pagos históricos se conservan, pero al excluirla sus futuras mensualidades dejarán de generarse en esta ficha. Verificá que no sea la cuenta oficial antes de continuar.`:`¿Restaurar a ${label} en Tesorería?`))return
    setBusy(true)
    const {error}=await supabase.rpc('pr_tesoreria_excluir',{p_profile_id:profile.id,p_excluir:exclude})
    if(error)setMsg('No se pudo cambiar la ficha: '+error.message)
    else{setSelected(null);setMsg(exclude?'✓ Ficha retirada de Tesorería. Cuenta conservada.':'✓ Ficha restaurada.');await load()}
    setBusy(false)
  }

  async function deleteTreasuryStudent(profile){
    return excludeStudent(profile,true)
  }

  async function createTreasuryStudent(form){
    setBusy(true)
    const {data,error}=await supabase.rpc('pr_finance_create_unpaid_student',{p_nombre:form.nombre,p_monto:Number(form.monto),p_periodo:periodo,p_telefono:form.telefono||null,p_email:form.email||null})
    if(error)setMsg('No se pudo crear el alumno: '+error.message)
    else if(!data?.ok)setMsg('No se pudo crear el alumno de Tesorería.')
    else{setMsg('✓ Alumno agregado solo a Tesorería');setCreateTreasuryOpen(false);await load()}
    setBusy(false)
  }

  async function sendReminders(){
    setBusy(true);setMsg('Enviando recordatorios…')
    const {data,error}=await supabase.functions.invoke('pr-tesoreria-recordatorios',{body:{periodo}})
    if(error)setMsg('No se pudieron enviar: '+error.message)
    else if(!data?.ok)setMsg(data?.error||'No se confirmó el envío de recordatorios.')
    else setMsg(`✓ Recordatorios enviados: ${data?.sent||0} · omitidos: ${data?.skipped||0} · fallidos: ${data?.failed||0}`)
    setBusy(false)
  }

  async function sendTest(){
    const target=testEmail.trim()
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)){setMsg('Ingresá un email válido para la prueba.');return}
    setBusy(true);setMsg('Enviando prueba…')
    const {data,error}=await supabase.functions.invoke('pr-tesoreria-recordatorios',{body:{periodo,modo_prueba:true,test_email:target}})
    if(error)setMsg('No se pudo enviar la prueba: '+error.message)
    else if(!data?.test)setMsg('La función respondió, pero no confirmó el modo de prueba.')
    else setMsg('✓ Prueba enviada a '+(data?.recipient||target))
    setBusy(false)
  }

  async function toggleEnforcement(){
    if(!isAdmin)return
    const {error}=await supabase.from('pr_tesoreria_config').update({enforcement_enabled:!config.enforcement_enabled,updated_at:new Date().toISOString()}).eq('id',1)
    if(error)setMsg(error.message);else await load()
  }


  const tabs=isAdmin?[['cobros','Alumnos'],['cuponeras','PR FLEX'],['avisos','Avisos WhatsApp'],['movimientos','Movimientos'],['resumen','Resumen'],['gestion','Dirección']]:[['cobros','Alumnos'],['cuponeras','PR FLEX'],['movimientos','Mis cobros']]
  const activeView=tabs.some(([key])=>key===view)?view:'cobros'
  const goView=key=>{setView(key);setSelected(null);setEditingAmountId(null);if(key!=='gestion')setAmountsOpen(false);if(key!=='cobros'&&showExcluded){setShowExcluded(false);setFilter('por_cobrar')}}
  if(!canFinance)return <main className="min-h-screen bg-[#0c1111] p-6 text-white"><div className="mx-auto max-w-lg rounded-2xl border border-white/10 p-5"><h1 className="text-xl font-black">Tesorería PR</h1><p role="status" className="mt-3 text-sm text-white/70">{financeRole===null?'Verificando acceso…':'No se pudo confirmar el acceso autorizado a Tesorería.'}</p><button onClick={()=>navigate(-1)} className="mt-4 rounded-xl bg-white/10 px-4 py-3 text-sm font-bold">Volver</button></div></main>
  return <main className="min-h-screen bg-[#0c1111] text-white pb-20 selection:bg-lime-300/30" style={{colorScheme:'dark'}}><style>{treasuryVisualStyles}</style>
    <div className="border-b border-white/10 bg-[#111817]"><div className="mx-auto max-w-6xl px-4 py-3 flex items-center gap-3"><button onClick={()=>navigate(-1)} className="rounded-xl border border-white/10 bg-white/[.04] px-3 py-2.5 text-xs font-bold">← Volver</button><div className="min-w-0 flex-1"><p className="text-[9px] font-black uppercase tracking-[.2em] text-lime-300">PUNTA ROLLERS · 2027</p><h1 className="text-xl font-black tracking-tight sm:text-2xl">Tesorería<span className="ml-1 text-lime-300">PR</span></h1></div><span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-[10px] font-bold text-white/75">{isAdmin?'DIRECCIÓN':'LUCÍA · CAJA'}</span></div></div>
    <div className="mx-auto max-w-6xl px-3.5 pt-4 space-y-4 sm:px-5">
      {msg&&<div role="status" className={'rounded-2xl border px-4 py-3 text-sm '+(msg.startsWith('✓')?'pr-treasury-success border-emerald-400/30 bg-emerald-500/10 text-emerald-100':'border-white/10 bg-white/[.05]')}>{msg}</div>}
      <section className="rounded-[24px] border border-lime-300/20 bg-gradient-to-br from-[#242d20] via-[#151d1c] to-[#11181d] p-4">
       <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-black uppercase tracking-[.18em] text-lime-300">PERÍODO DE COBRO</p><h2 className="mt-1 text-xl font-black capitalize">{monthLabel(periodo)}</h2></div>{isAdmin&&<input aria-label="Seleccionar mes" type="month" value={periodo.slice(0,7)} onChange={e=>{if(e.target.value)setPeriodo(e.target.value+'-01')}} className="max-w-[150px] rounded-xl border border-white/10 bg-black/30 px-2.5 py-2 text-sm text-white"/>}</div>
       <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(isAdmin?[['Ingresos totales',lastSynced?money(stats.ingresos):'—','text-emerald-200'],['Por cobrar (cuotas)',lastSynced?money(stats.pending.reduce((n,d)=>n+Number(d.monto||0),0)+stats.overdue.reduce((n,d)=>n+Number(d.monto||0),0)):'—','text-amber-200'],['Cuotas pagadas',lastSynced?stats.paid.length:'—','text-white'],['Cuotas pendientes',lastSynced?stats.pending.length+stats.overdue.length:'—','text-lime-200']]:[['Cuotas pendientes',lastSynced?stats.pending.length+stats.overdue.length:'—','text-amber-200'],['Cubiertos',lastSynced?dues.filter(d=>['pagado','cubierta','bonificado'].includes(d.estado)).length:'—','text-emerald-200']]).map(([label,value,color])=><div key={label} className="min-w-0 rounded-xl border border-white/10 bg-black/25 px-3 py-2.5"><p className="text-[10px] font-bold uppercase tracking-wide text-white/65">{label}</p><p className={'mt-1 break-words font-black tabular-nums text-base sm:text-xl '+color}>{value}</p></div>)}
       </div>
       {isAdmin&&lastSynced&&<section aria-label="Desglose de ingresos confirmados" className="mt-3 rounded-xl border border-emerald-300/15 bg-black/25 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-black text-emerald-200">Ingresos registrados</p><span className="rounded-lg bg-emerald-300/10 px-2 py-1 text-xs font-black text-emerald-200">{stats.confirmedIncome.length} {stats.confirmedIncome.length===1?'movimiento':'movimientos'}</span></div><div className="mt-2 divide-y divide-white/[.08]">{stats.breakdown.map(({label,count,amount})=><div key={label} className="flex items-center gap-2 py-2 text-xs"><span className="min-w-0 flex-1 text-white/75">{label} <span className="font-bold text-white/55">· {count}</span></span><strong className="shrink-0 tabular-nums">{money(amount)}</strong></div>)}</div><p className="text-[10px] leading-4 text-white/55">Las cuponeras PR FLEX, de niños o adultos, suman a los ingresos, pero no al contador de cuotas mensuales. Personalizadas se administra aparte.</p></section>}
       <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-white/65"><span>{lastSynced?'● Sincronizado '+lastSynced.toLocaleTimeString('es-UY',{hour:'2-digit',minute:'2-digit',timeZone:PR_TIME_ZONE}):busy?'Cargando…':'Sin sincronizar'}</span><button disabled={busy} onClick={load} className="rounded-lg border border-white/15 px-2.5 py-1.5 font-bold text-white disabled:opacity-40">{busy?'Actualizando…':'↻ Actualizar'}</button></div>
      </section>
      <nav aria-label="Secciones de Tesorería" className="grid grid-cols-3 gap-1 rounded-[20px] border border-white/10 bg-[#151b1b] p-1 sm:flex">
       {tabs.map(([key,label])=><button type="button" key={key} onClick={()=>goView(key)} aria-pressed={activeView===key} className={'min-h-[44px] flex-1 rounded-[14px] px-2 py-2 text-xs font-black transition '+(activeView===key?'bg-lime-300 text-black shadow-[0_5px_18px_#c4ff2420]':'text-white/70 hover:bg-white/5')}>{label}</button>)}
      </nav>
      {activeView==='cobros'&&<>
      <section aria-label="Acciones de caja" className="flex flex-wrap gap-2">
        <button onClick={()=>{setShowExcluded(false);setFilter('por_cobrar');setQuery('');document.getElementById('tesoreria-busqueda')?.focus()}} className="flex-1 rounded-xl border border-lime-300/25 bg-lime-300/10 px-3 py-2.5 text-xs font-bold text-lime-200">Cobrar cuotas</button>
        <button onClick={()=>setCreateTreasuryOpen(true)} className="flex-1 rounded-xl border border-white/15 bg-[#192023] px-3 py-2.5 text-xs font-bold">+ Alumno</button>
        <button onClick={()=>setExpenseOpen(true)} className="flex-1 rounded-xl border border-white/15 bg-[#192023] px-3 py-2.5 text-xs font-bold">+ Gasto</button>
      </section>
      {membershipRequestError&&<p role="alert" className="rounded-xl border border-amber-300/25 bg-amber-300/10 p-3 text-xs text-amber-100">{membershipRequestError}</p>}
      {isAdmin&&showExcluded&&<div className="flex items-center justify-between rounded-xl border border-amber-300/25 bg-amber-300/10 p-3 text-xs"><span>Viendo fichas excluidas</span><button onClick={()=>{setShowExcluded(false);setFilter('por_cobrar');setQuery('')}} className="font-bold text-lime-200">Volver a activos</button></div>}
      <section id="tesoreria-alumnos" className="rounded-[24px] border border-lime-300/20 bg-[#171d20] p-4 sm:p-5"><div className="mb-3 flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-lime-300">GESTIÓN DE ALUMNOS</p><h3 className="mt-1 text-xl font-black">Cobros y estados</h3></div><span className="rounded-xl bg-white/[.06] px-3 py-1.5 text-xs font-bold text-white/70">{shown.length} resultados</span></div><input id="tesoreria-busqueda" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por nombre o teléfono…" className="w-full rounded-xl border border-white/15 bg-[#0a1011] px-4 py-3.5 text-base outline-none focus:border-lime-300" aria-label="Buscar alumno"/><div className="pr-treasury-filter-strip mt-3 flex gap-2 overflow-x-auto pb-1">{authorizedFilters.map(([value,label])=><button key={value} onClick={()=>{setFilter(value);if(value==='sin_cuenta'){setUnlinkedOpen(true);setUnlinkedLimit(5)}}} aria-pressed={filter===value} className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-bold transition ${filter===value?'border-lime-300 bg-lime-300 text-black':'border-white/10 bg-white/[.035] text-white/60'}`}>{label} <span className="ml-1 rounded-full bg-black/20 px-1.5 py-0.5 tabular-nums">{filterCounts[value]}</span></button>)}</div></section>
      <section aria-label="Listado de alumnos y mensualidades" className="grid gap-2 lg:grid-cols-2">{shown.length===0&&<div className="rounded-2xl border border-dashed border-white/15 bg-white/[.025] p-7 text-center lg:col-span-2"><p className="text-base font-bold">No hay alumnos con este filtro</p><p className="mt-1 text-sm text-white/45">Probá otra búsqueda o cambiá de filtro.</p><button onClick={()=>{setFilter(isAdmin?'todos':'por_cobrar');setQuery('')}} className="mt-4 rounded-xl bg-lime-300 px-5 py-2.5 text-sm font-bold text-black">{isAdmin?'Mostrar todos':'Ver por cobrar'}</button></div>}{(filter==='sin_cuenta'?shown.slice(0,unlinkedLimit):shown.slice(0,listLimit)).map(({due,...p})=>{const [lab,cls]=!isAdmin&&due?.estado==='acuerdo'?['CUBIERTA SIN COBRO','bg-violet-500/15 text-violet-300 border-violet-400/20']:statusMeta(due,p);const requested=membershipRequests[p.id];const paid=due?.estado==='pagado';const family=Boolean(due?.family_payment_id||due?.is_family);const covered=['cubierta','bonificado','acuerdo'].includes(due?.estado);const phone=String(p.telefono||'').replace(/\D/g,'');const wa=phone?(phone.startsWith('598')?phone:'598'+phone.replace(/^0/,'')):null;return <article key={p.id} className="min-w-0 overflow-hidden rounded-[20px] border border-white/10 bg-[#151b20] shadow-[0_6px_18px_rgba(0,0,0,.18)] transition-colors hover:border-lime-300/30"><div className="flex items-start gap-3 px-3.5 pt-3.5"><div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-[14px] border border-violet-300/25 bg-violet-400/10 text-base font-black text-violet-200">{p.foto?<img src={p.foto} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover"/>:[p.nombre,p.apellido].filter(Boolean).map(x=>x.slice(0,1)).join('').toUpperCase()||'?'}</div><div className="min-w-0 flex-1"><h4 className="break-words text-[15px] font-extrabold leading-tight text-white">{p.nombre} {p.apellido||''}</h4><div className="mt-1 flex flex-wrap items-center gap-1.5">{kidsIdentities[p.id]?<span className="rounded-md border border-fuchsia-400/30 bg-fuchsia-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-fuchsia-200">PR KID · VINCULADO</span>:p.account_linked?<span className="rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-emerald-200">CUENTA PR</span>:p.es_tesoreria||String(p.id).startsWith('tesoreria_')?<span className="rounded-md border border-slate-400/30 bg-slate-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-slate-200">FICHA MANUAL</span>:<span className="rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-amber-200">SIN CUENTA VINCULADA</span>}</div>{kidsIdentities[p.id]&&<div className="mt-1 flex flex-wrap items-center gap-2">{kidsIdentities[p.id].guardian_name&&<span className="max-w-full truncate text-[11px] text-white/60">Familia: {kidsIdentities[p.id].guardian_name}</span>}</div>}<p className="mt-1 truncate text-xs text-white/70">{p.telefono||p.email||'Sin datos de contacto'}</p></div><span className={`shrink-0 rounded-lg border px-2 py-1 text-[9px] font-extrabold ${cls}`}>{lab}</span></div><div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-white/[.06] bg-white/[.025] px-3.5 py-2.5"><span className="text-xs text-white/65">Cuota {membershipOwner&&due?.modalidad_2027&&<span className="font-bold text-lime-200">{membershipPlan(due.modalidad_2027)?.name} · </span>}<b className="ml-1 text-[13px] text-white">{covered?'Cubierta':Number(due?.monto||0)>0?money(due.monto):'Sin definir'}</b></span><span className="text-[11px] text-white/45">Vence <b className="ml-1 text-white">{due?.vencimiento?String(due.vencimiento).slice(8,10)+'/'+String(due.vencimiento).slice(5,7):'—'}</b></span>{family&&<span className="rounded-md border border-cyan-300/25 bg-cyan-300/10 px-2 py-1 text-[10px] font-black text-cyan-200">FAMILIAR</span>}{paid&&<span className="text-[11px] text-emerald-200">✓ Pago registrado · {due.metodo}{due.fecha_pago?' · '+due.fecha_pago:''}</span>}{membershipOwner&&periodo>=MEMBERSHIP_START&&!kidsIdentities[p.id]&&due&&!due.modalidad_2027&&!requested&&!paid&&!covered&&<span className="w-full rounded-lg bg-amber-300/10 px-2 py-1 text-[11px] font-bold text-amber-200">Membresía pendiente de elegir / acreditar</span>}{requested&&!kidsIdentities[p.id]&&!covered&&<div className="w-full rounded-xl border border-cyan-300/15 bg-cyan-300/5 px-2.5 py-2"><span className="block text-xs font-black text-cyan-200">{paid?'Horarios solicitados':'Solicitó '+membershipPlan(requested.plan)?.name}</span><p className="mt-1 text-[11px] leading-4 text-white/80">{formatRequestedTurns(requested.turns)||'Horarios pendientes de confirmar'}</p><p className="mt-1 text-[10px] text-white/55">{paid?'Preferencia registrada; confirmar asignación del grupo.':'Solicitud del alumno, no es un pago ni asignación de turno.'}</p></div>}{isAdmin&&!paid&&(overview?.attendance||[]).some(a=>a.id===p.id)&&<span className="text-[11px] text-amber-200">{overview.attendance.find(a=>a.id===p.id).clases} clases registradas</span>}</div>{!paid&&['pendiente','vencido'].includes(due?.estado||'pendiente')&&editingAmountId===p.id&&<div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-3"><label className="text-xs font-bold text-white/70" htmlFor={'cuota-'+p.id}>Cuota mensual (UYU)</label><input id={'cuota-'+p.id} type="number" min="1" step="1" inputMode="numeric" value={amountDrafts[p.id]??''} onChange={e=>setAmountDrafts(v=>({...v,[p.id]:e.target.value}))} className="min-w-0 w-28 flex-1 rounded-lg border border-white/20 bg-black/30 px-3 py-2 text-sm text-white" placeholder="Importe"/><button disabled={busy} onClick={()=>saveBaseAmount(p)} className="rounded-lg bg-emerald-400 px-3 py-2 text-xs font-extrabold text-black disabled:opacity-40">Guardar cuota</button><button onClick={()=>setEditingAmountId(null)} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-white/70">Cancelar</button><p className="w-full text-[11px] text-white/45">Se actualiza el importe pendiente y el total por cobrar. No registra un pago.</p></div>}<div className="flex items-center gap-2 px-3 py-2.5">{!paid&&['pendiente','vencido'].includes(due?.estado||'pendiente')&&<button onClick={()=>{setEditingAmountId(editingAmountId===p.id?null:p.id);setAmountDrafts(v=>({...v,[p.id]:v[p.id]??due?.monto??''}))}} className="rounded-lg border border-white/20 px-3 py-2 text-xs font-bold text-white/80">✎ Definir cuota</button>}{isAdmin&&filter==='sin_cuenta'&&<span className="mr-auto text-[10px] font-semibold text-amber-200">Sin cuenta vinculada</span>}{isAdmin&&filter==='sin_cuenta'&&wa&&<a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-emerald-400/20 px-2.5 py-2 text-xs font-bold text-emerald-200">WhatsApp ↗</a>}{isAdmin&&showExcluded&&<button disabled={busy} onClick={()=>excludeStudent(p,!excluded.includes(p.id))} title="Quitar ficha duplicada de Tesorería" className="rounded-lg border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs font-black text-red-200 disabled:opacity-50">{excluded.includes(p.id)?'↩ Restaurar':'✕ Quitar'}</button>}{covered&&!isAdmin?<span className="ml-auto text-xs font-bold text-emerald-200">No requiere cobro</span>:<button onClick={()=>{setMsg('');setSelected({profile:p,due})}} className="ml-auto rounded-lg bg-lime-300 px-4 py-2.5 text-xs font-extrabold text-black">{paid?'Ver pago':covered?'Opciones avanzadas':'Registrar pago →'}</button>}</div></article>})}{filter==='sin_cuenta'&&unlinkedOpen&&shown.length>unlinkedLimit&&<button className="rounded-xl border border-sky-400/30 bg-sky-500/10 px-4 py-3 font-bold text-sky-200 lg:col-span-2" onClick={()=>setUnlinkedLimit(x=>x+5)}>Mostrar 5 más · quedan {shown.length-unlinkedLimit}</button>}{filter!=='sin_cuenta'&&shown.length>listLimit&&<button onClick={()=>setListLimit(n=>n+20)} className="rounded-xl border border-lime-300/25 bg-lime-300/10 px-4 py-3 text-sm font-bold text-lime-200 lg:col-span-2">Ver 20 más · quedan {shown.length-listLimit}</button>}</section>
      </>}
      {activeView==='cuponeras'&&canFinance&&<><CouponTreasury director={financeRole==='director'} onPaid={load} initialOpen/>{isAdmin&&<button onClick={()=>goView('avisos')} className="w-full rounded-xl border border-emerald-300/25 bg-emerald-300/10 p-3 text-sm font-bold text-emerald-200">Ver avisos pendientes de WhatsApp →</button>}</>}
      {activeView==='avisos'&&isAdmin&&<WelcomeNoticeInbox/>}
      {activeView==='movimientos'&&<>
        <div className="flex items-center justify-between"><h2 className="text-xl font-black">{isAdmin?'Movimientos':'Mis cobros'}</h2><button onClick={()=>setExpenseOpen(true)} className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold">+ Gasto</button></div>
       <PaymentHistory isAdmin={isAdmin} rows={isAdmin?stats.confirmedIncome:privateTotals?.own_payments} profiles={profiles}/>
      {!isAdmin&&<OperationalSummary snapshot={privateTotals}/>}
      {isAdmin&&<>      <section className="rounded-[26px] border border-white/10 bg-white/[.03] p-4"><div><p className="text-[10px] font-black tracking-[.14em] text-white/35">GASTOS DEL MES</p><h3 className="mt-1 text-lg font-black">Detalle de gastos</h3></div><div className="mt-3 space-y-2">{moves.filter(x=>x.tipo==='gasto').length===0&&<p className="text-sm text-white/35">Todavía no hay gastos cargados este mes.</p>}{moves.filter(x=>x.tipo==='gasto').map(move=><div key={move.id} className="flex items-center gap-3 rounded-2xl border border-white/[.07] bg-black/20 p-3"><div className="min-w-0 flex-1"><p className="truncate text-sm font-black">{move.concepto||'Gasto sin concepto'}</p><p className="mt-1 text-[10px] text-white/50">{move.fecha} · {move.categoria||'otro'} · {move.metodo||'—'}</p></div><p className="text-sm font-black">{money(move.monto)}</p><button disabled={busy} onClick={()=>{setMsg('');setEditingExpense(move)}} className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-bold">Editar</button><button disabled={busy} onClick={()=>deleteExpense(move)} className="rounded-xl border border-red-400/20 bg-red-500/10 px-3 py-2 text-xs font-black text-red-300 disabled:opacity-50">Eliminar</button></div>)}</div></section></>}
      </>}
      {activeView==='resumen'&&isAdmin&&<>
      <section aria-label="Estado de mensualidades" className="grid grid-cols-2 lg:grid-cols-4 gap-3"><Stat label="Cuotas pagadas" value={stats.paid.length} tone="emerald"/><Stat label="Cuotas pendientes" value={stats.pending.length} tone="amber"/><Stat label="Cuotas vencidas" value={stats.overdue.length} tone="red"/><Stat label={isAdmin?'Acuerdos/bonif.':'Cubiertas sin cobro'} value={stats.special.length} tone="violet"/></section>
      <section aria-label="Balance del período" className="grid md:grid-cols-3 gap-3"><Money label="Ingresos totales del mes" value={stats.ingresos}/><Money label="Gastos del mes" value={stats.gastos}/><Money label="Saldo operativo" value={stats.saldo} strong/></section>
      <section className="rounded-[24px] border border-violet-400/20 bg-gradient-to-br from-violet-400/[.09] to-transparent p-5 sm:p-6"><div><p className="text-[10px] font-black tracking-[.14em] text-violet-300">CIERRE DE COBRANZAS</p><h3 className="mt-1 text-lg font-black">¿Cuánto ingresó cada uno?</h3></div><div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3"><div className="rounded-2xl border border-white/10 bg-black/25 p-4"><p className="text-[10px] font-black tracking-[.12em] text-white/35">CLAUDIO</p><p className="mt-1 text-2xl font-black">{money(stats.claudio)}</p><p className="mt-1 text-xs text-white/35">Ingresos registrados por transferencia a Claudio</p></div><div className="rounded-2xl border border-white/10 bg-black/25 p-4"><p className="text-[10px] font-black tracking-[.12em] text-white/35">LUCÍA</p><p className="mt-1 text-2xl font-black">{money(stats.lucia)}</p><p className="mt-1 text-xs text-white/35">Ingresos registrados por transferencia a Lucía</p></div><div className="rounded-2xl border border-orange-400/20 bg-orange-500/10 p-4"><p className="text-[10px] font-black tracking-[.12em] text-orange-200">TOTAL</p><p className="mt-1 text-2xl font-black">{money(stats.totalPagado)}</p><p className="mt-1 text-xs text-white/45">Movimientos de mensualidad de todos los medios</p></div></div></section>
       {isAdmin&&<FinanceOverview overview={overview} error={overviewError} onFilter={()=>{setShowExcluded(false);setFilter('asistentes');setQuery('');setView('cobros')}}/>}
      </>}
      {activeView==='gestion'&&isAdmin&&<>
      <section className="rounded-[24px] border border-white/10 bg-[#111827] p-5 shadow-xl shadow-black/10 sm:p-6"><div className="flex flex-col gap-3"><div className="flex flex-col md:flex-row gap-3">{isAdmin&&<button disabled={busy} onClick={()=>{setShowExcluded(true);setFilter('todos');setQuery('');setSelected(null);setView('cobros')}} className="rounded-2xl border border-red-400/20 bg-red-500/10 text-red-200 px-4 py-3 font-black">{`Fichas excluidas (${excluded.length})`}</button>}{isAdmin&&<button disabled={busy} onClick={openAmounts} className="rounded-2xl border border-orange-400/20 bg-orange-500/10 text-orange-200 px-4 py-3 font-black">⚙ Montos</button>}{isAdmin&&<button disabled={busy} onClick={()=>setCreateTreasuryOpen(true)} className="rounded-2xl border border-violet-400/20 bg-violet-500/10 text-violet-200 px-4 py-3 font-black">+ Alumno Tesorería</button>}</div>{isAdmin&&<div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/[.06] p-3"><p className="text-[10px] font-black tracking-[.14em] text-emerald-300">PRUEBA DE EMAIL</p><div className="mt-2 flex flex-col sm:flex-row gap-2"><input type="email" value={testEmail} onChange={e=>setTestEmail(e.target.value)} placeholder="Email para recibir la prueba" className="flex-1 rounded-2xl border border-white/10 bg-black/30 px-4 py-3 outline-none"/><button disabled={busy} onClick={sendTest} className="rounded-2xl bg-emerald-500 px-4 py-3 font-black text-black disabled:opacity-50">{busy?'Enviando…':'🧪 Enviar prueba'}</button></div><p className="mt-2 text-xs text-white/35">No selecciona alumnos ni registra recordatorios. Solo envía al email que escribas acá.</p></div>}</div></section>
      {isAdmin&&amountsOpen&&<section className="rounded-[26px] border border-orange-400/20 bg-orange-500/[.05] p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-black tracking-[.16em] text-orange-300">MONTOS DEL MES</p><h3 className="mt-1 text-xl font-black capitalize">{monthLabel(periodo)}</h3><p className="mt-1 text-xs text-white/40">Solo visible para administrador. El monto queda como referencia para este alumno y puede modificarse si hay una excepción.</p></div><button onClick={()=>setAmountsOpen(false)} className="rounded-xl border border-white/10 px-3 py-2 text-white/50">✕</button></div><div className="mt-4 space-y-2">{merged.filter(item=>String(item.estado||'').toLowerCase()!=='pausado').map(item=><div key={item.id} className="flex items-center gap-3 rounded-2xl border border-white/[.07] bg-black/25 p-3"><div className="min-w-0 flex-1"><p className="truncate text-sm font-black">{item.nombre} {item.apellido||''}</p><p className="text-[10px] text-white/35">{item.due?.estado||'pendiente'}</p></div><input type="number" inputMode="numeric" value={amountDrafts[item.id]??''} onChange={e=>setAmountDrafts(x=>({...x,[item.id]:e.target.value}))} placeholder="Monto" className="w-28 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-right text-sm"/><button disabled={busy} onClick={()=>saveBaseAmount(item)} className="rounded-xl bg-orange-500 px-3 py-2 text-xs font-black text-black disabled:opacity-50">Guardar</button></div>)}</div></section>}
      {isAdmin&&<section className="rounded-2xl border border-sky-400/25 bg-sky-500/[.06] p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-widest text-sky-300">Comunicación de Tesorería</p><h3 className="mt-1 text-base font-extrabold">Recordatorio de mensualidades</h3><p className="mt-1 text-xs text-white/55">Envío manual los días 11 y 12. Se omiten los correos ya enviados.</p></div><button disabled={busy||![`${periodo.slice(0,7)}-11`,`${periodo.slice(0,7)}-12`].includes(today())} onClick={sendReminders} className="rounded-xl bg-sky-400 px-4 py-3 text-sm font-extrabold text-[#071420] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/45">{busy?'Procesando…':'✉ Enviar correo a pendientes'}</button></div></section>}
      {isAdmin&&<section className="rounded-2xl border border-sky-400/20 bg-sky-500/[.06] p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-black text-sky-100">Alumnos pendientes sin cuenta vinculada</h3><p className="text-xs text-white/55">Identificá a quienes todavía no tienen un usuario de acceso asociado. Podés contactarlos por WhatsApp para completar su registro.</p></div><button onClick={()=>{setShowExcluded(false);setUnlinkedOpen(true);setUnlinkedLimit(5);setFilter('sin_cuenta');setQuery('');setView('cobros')}} className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-black text-black">Ver alumnos ({merged.filter(x=>!x.account_linked&&['pendiente','vencido'].includes(x.due?.estado||'pendiente')&&String(x.estado||'').toLowerCase()!=='pausado').length})</button></div>{unlinkedOpen&&<p className="mt-3 text-xs text-sky-100/80">Mostrando perfiles sin cuenta vinculada con mensualidad pendiente o vencida del período seleccionado. Revisá cada inscripción antes de solicitar un nuevo registro.</p>}</section>}
      <FinanceAudit audit={audit}/>
      {isAdmin&&<section className="rounded-[26px] border border-white/10 bg-white/[.03] p-5"><h3 className="font-black text-xl">Regla de acceso</h3><p className="mt-2 text-sm text-white/45">El sistema limita el área privada únicamente desde el día 12 si la mensualidad sigue pendiente. Para evitar bloquear alumnos antes de conciliar este mes, la activación se controla desde acá.</p><div className="mt-4 flex items-center justify-between gap-4 rounded-2xl bg-black/25 p-4"><div><p className="font-black">{config?.enforcement_enabled?'Modo limitado ACTIVO':'Modo limitado PAUSADO'}</p><p className="text-xs text-white/35">{config?.enforcement_enabled?'Se aplica la regla desde el día 12.':'Primero conciliá los pagos del mes.'}</p></div>{isAdmin&&<button onClick={toggleEnforcement} className={`rounded-2xl px-4 py-3 text-xs font-black ${config?.enforcement_enabled?'bg-red-500':'bg-emerald-500 text-black'}`}>{config?.enforcement_enabled?'Pausar':'Activar'}</button>}</div></section>}
      </>}
    </div>
    {selected&&<PaymentSheet key={selected.profile.id} message={msg} item={selected} membershipRequest={membershipRequests[selected.profile.id]} onFamilyBusy={v=>{writeLock.current=v}} onFamilyPaid={()=>afterFamilyPayment(false)} onFamilyCorrected={()=>afterFamilyPayment(true)} config={config} busy={busy} onClose={()=>setSelected(null)} onPay={registerPayment} onCorrect={correctPayment} onSpecial={special} onUpdate={updateStudent} onPause={pauseStudent} onResume={resumeStudent} onDelete={deleteTreasuryStudent} onExclude={excludeStudent} isAdmin={isAdmin} membershipOwner={membershipOwner&&!kidsIdentities[selected.profile.id]} periodo={periodo} isExcluded={excluded.includes(selected?.profile?.id)}/>}
    {expenseOpen&&<ExpenseSheet busy={busy} message={msg} isAdmin={isAdmin} onClose={()=>{if(!busy)setExpenseOpen(false)}} onSave={addExpense}/>}
    {isAdmin&&editingExpense&&<ExpenseSheet key={editingExpense.id} initial={editingExpense} busy={busy} message={msg} isAdmin={true} onClose={()=>{if(!busy)setEditingExpense(null)}} onSave={updateExpense}/>} 
    {createTreasuryOpen&&<TreasuryStudentSheet busy={busy} onClose={()=>setCreateTreasuryOpen(false)} onSave={createTreasuryStudent}/>} 
  </main>
}

function FinanceOverview({overview,error,onFilter}){
 const rows=overview?.monthly||[]
 const max=Math.max(1,...rows.map(r=>Number(r.total)||0))
 return <section className="rounded-[24px] border border-white/10 bg-[#111827] p-4 space-y-4"><div><p className="text-xs font-bold text-violet-300">ADMINISTRACIÓN · COBRANZAS</p><h3 className="text-xl font-black">Evolución mensual</h3><p className="text-xs text-white/60">Comparación al día {overview?.day||'—'} de cada mes y total acreditado.</p></div>{error&&<p role="alert" className="text-xs text-amber-200">No se pudo cargar el análisis: {error}</p>}{!overview&&!error&&<p className="text-xs text-white/50">Cargando análisis…</p>}{rows.map(r=><div key={r.periodo} className="space-y-1"><div className="flex justify-between text-xs"><span className="capitalize">{monthLabel(r.periodo)}</span><span>{money(r.comparable)} / {money(r.total)}</span></div><div className="h-3 rounded-full bg-white/10 relative overflow-hidden"><div className="absolute h-full rounded-full bg-violet-800" style={{width:(Number(r.total)/max*100)+'%'}}/><div className="absolute h-full rounded-full bg-emerald-400" style={{width:(Number(r.comparable)/max*100)+'%'}}/></div></div>)}<button onClick={onFilter} className="w-full rounded-xl bg-amber-400/10 border border-amber-400/20 p-3 text-sm font-bold text-amber-200">Ver impagos con asistencia registrada ({overview?.attendance?.length||0})</button><p className="text-xs text-white/45">Asistencias PR Check del mes y el anterior; la ausencia de escaneos no demuestra inasistencia.</p></section>
}

function Stat({label,value,tone}){const c={emerald:'text-emerald-300',amber:'text-amber-200',red:'text-red-300',violet:'text-violet-300'}[tone];return <div className="rounded-[24px] border border-white/10 bg-white/[.035] p-4"><p className={`text-3xl font-black ${c}`}>{value}</p><p className="mt-1 text-[10px] font-black tracking-[.14em] text-white/35">{label.toUpperCase()}</p></div>}
function Money({label,value,strong}){return <div className={`rounded-[24px] border p-4 ${strong?'border-orange-400/20 bg-orange-500/10':'border-white/10 bg-white/[.035]'}`}><p className="text-xs text-white/35">{label}</p><p className="mt-2 text-2xl font-black">{money(value)}</p></div>}
function Mini({label,value}){return <div className="rounded-xl border border-white/[.07] bg-white/[.025] px-2 py-2"><p className="text-[9px] font-black tracking-[.06em] text-white/40">{label}</p><p className="mt-0.5 text-xs font-black">{value}</p></div>}

function Field({label,children}){return <label className="block"><span className="mb-1 block text-[10px] font-black uppercase tracking-[.14em] text-white/35">{label}</span>{children}</label>}
function Sheet({children,label,onClose,busy=false}){return <PRModal label={label} onDismiss={()=>{if(!busy)onClose()}} className="pr-treasury-dialog bg-black/70 p-4 text-white"><div className="pr-treasury-dialog-inner mx-auto max-w-xl min-h-full grid items-end sm:place-items-center"><div className="pr-treasury-sheet w-full rounded-t-[28px] sm:rounded-[28px] border border-white/10 bg-[#111827] p-5">{children}</div></div></PRModal>}

function PaymentSheet({item,membershipRequest,onFamilyBusy,onFamilyPaid,onFamilyCorrected,message,busy,onClose,onPay,onCorrect,onSpecial,onUpdate,onPause,onResume,onDelete,onExclude,isAdmin,isExcluded,membershipOwner,periodo}){
 const {profile,due}=item
 const isTreasuryOnly=String(profile?.id||'').startsWith('tesoreria_')
 const alreadyPaid=due?.estado==='pagado'
  const alreadyCovered=['cubierta','bonificado','acuerdo'].includes(due?.estado)
 const [nombre,setNombre]=useState([profile.nombre,profile.apellido].filter(Boolean).join(' '))
 const [telefono,setTelefono]=useState(profile.telefono||'')
 const [email,setEmail]=useState(profile.email||'')
 const requestedPlan=membershipOwner&&periodo>=MEMBERSHIP_START&&!alreadyPaid&&!alreadyCovered?membershipPlan(membershipRequest?.plan):null
 const initialModalidad=due?.modalidad_2027||requestedPlan?.id||null
 const [monto,setMonto]=useState(()=>!alreadyPaid&&!alreadyCovered&&initialModalidad?paymentAmountForPlan(initialModalidad,due?.monto||''):(due?.monto||''))
 const [modalidad,setModalidad]=useState(initialModalidad)
 const standardAmount=useRef(due?.monto||'')
 const membershipEnabled=membershipOwner&&periodo>=MEMBERSHIP_START&&!alreadyPaid&&!alreadyCovered
 const chooseMembership=id=>{if(!membershipEnabled)return;if(modalidad==='standard'||!modalidad)standardAmount.current=monto;setModalidad(id);setMonto(paymentAmountForPlan(id,standardAmount.current))}
 const plan=membershipPlan(modalidad)
 const [metodo,setMetodo]=useState(due?.metodo||(isAdmin?'Transferencia Claudio':'Transferencia Lucía'))
 const [observacion,setObservacion]=useState(!isAdmin&&due?.estado==='acuerdo'?'':due?.observacion||'')
 const [motivo,setMotivo]=useState('Corrección de importe registrado')
 const [gracia,setGracia]=useState(due?.gracia_hasta||'')
 const [advanced,setAdvanced]=useState(false)
 const [familyMode,setFamilyMode]=useState(null)
 const [familyBusy,setFamilyBusy]=useState(false)
 const familyPayment=Boolean(due?.family_payment_id||due?.is_family)
 const setFamilyWorking=v=>{setFamilyBusy(v);onFamilyBusy?.(v)}
 const saveContact=()=>{
   if(isTreasuryOnly){const parts=nombre.trim().split(/\s+/);onUpdate(profile,{nombre:parts.shift()||'',apellido:parts.join(' ')||null,telefono,email});return}
   onUpdate(profile,{telefono,email})
 }
 if(familyMode==='credit')return <Sheet label="Cobro familiar" onClose={onClose} busy={busy||familyBusy}><PaymentFamily2027 firstProfile={profile} periodo={periodo} busy={busy} onClose={()=>setFamilyMode(null)} onSuccess={onFamilyPaid} onWorkingChange={setFamilyWorking}/></Sheet>
 if(familyMode==='correct'&&isAdmin&&due?.id&&due?.family_payment_id)return <Sheet label="Corrección de pago familiar" onClose={onClose} busy={busy||familyBusy}><PaymentFamilyCorrection2027 mensualidadId={due.id} busy={busy} onClose={()=>setFamilyMode(null)} onSuccess={onFamilyCorrected} onWorkingChange={setFamilyWorking}/></Sheet>
 return <Sheet label="Gestionar pago" onClose={onClose} busy={busy}><div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-black tracking-[.16em] text-orange-300">GESTIONAR PAGO</p><h2 className="mt-1 text-2xl font-black">{profile.nombre} {profile.apellido||''}</h2></div><button onClick={onClose} className="rounded-xl border border-white/10 px-3 py-2 text-white/50">✕</button></div>{advanced&&isTreasuryOnly&&<div className="mt-4"><Field label="Nombre del alumno"><input value={nombre} onChange={e=>setNombre(e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field></div>}{advanced&&<div className="mt-4 grid gap-3"><Field label="Teléfono"><input value={telefono} onChange={e=>setTelefono(e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field><Field label="Email"><input value={email} onChange={e=>setEmail(e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field><button disabled={busy} onClick={saveContact} className="rounded-2xl border border-white/10 py-3 text-sm font-black">{isTreasuryOnly?'GUARDAR DATOS DEL ALUMNO':'GUARDAR CONTACTO'}</button></div>}<div className="mt-5 border-t border-white/10 pt-5">{message&&<p role="alert" className="mb-4 rounded-xl border border-amber-300/30 bg-amber-400/10 p-3 text-sm text-amber-100">{message}</p>}{membershipOwner&&<div className="mb-4 rounded-2xl border border-lime-300/25 bg-[#151a12] p-3"><p className="text-[10px] font-black uppercase tracking-widest text-lime-300">Membresía · {monthLabel(periodo)}</p>{requestedPlan&&<div className="mt-2 rounded-xl border border-cyan-300/25 bg-cyan-300/5 p-2.5"><p className="text-xs font-black text-cyan-200">Solicitó {requestedPlan.name}</p><p className="mt-1 text-xs text-white/80">{formatRequestedTurns(membershipRequest?.turns)}</p><p className="mt-1 text-[11px] text-white/65">Verificá el pago real y confirmá el grupo por separado.</p>{modalidad&&modalidad!==requestedPlan.id&&<p className="mt-1 text-xs font-bold text-amber-200">Elegiste otra modalidad. Confirmá con el alumno.</p>}</div>}{alreadyPaid||alreadyCovered?<div className="mt-2"><p className="font-bold">{due?.modalidad_2027?membershipPlan(due.modalidad_2027)?.name:'Sin modalidad acreditada'}</p>{due?.modalidad_2027&&<p className="mt-1 text-xs text-white/70">{membershipPlan(due.modalidad_2027)?.description}</p>}</div>:<><div role="group" aria-label="Modalidad de mensualidad" className="mt-2 grid gap-2">{MEMBERSHIP_PLANS.map(p=><button type="button" key={p.id} disabled={!membershipEnabled||busy} aria-pressed={modalidad===p.id} onClick={()=>chooseMembership(p.id)} className={'rounded-xl border px-3 py-2 text-left text-xs font-bold '+(modalidad===p.id?'border-lime-300 bg-lime-300/10 text-lime-200':'border-white/15 text-white/80')}><span className="block text-sm">{p.name} · {p.price?money(p.price):'Cuota habitual'}</span><span className="mt-1 block text-white/60">{p.description}</span></button>)}</div><p className="mt-2 text-xs text-white/60">{membershipEnabled?'La modalidad y el pago se acreditan juntos. Standard conserva el importe de la ficha; podés ajustarlo.':'Vista previa: disponible para pagos a partir de enero. No cambia diciembre.'}</p>{membershipEnabled&&!isTreasuryOnly&&profile.account_linked&&<button type="button" disabled={busy} onClick={()=>setFamilyMode('credit')} className="mt-3 w-full rounded-xl border border-cyan-300/30 bg-cyan-300/10 px-3 py-3 text-left text-sm font-black text-cyan-200"><span className="block">Familiar · vincular a otro alumno ↗</span><span className="mt-1 block text-xs font-normal text-white/75">Dos cuentas adultas · descuento acordado · un cobro confirmado.</span></button>}</>}</div>}{familyPayment&&<div className="mb-3 rounded-xl border border-cyan-300/25 bg-cyan-300/10 p-3 text-xs font-bold text-cyan-200">Núcleo familiar acreditado. Cada integrante conserva su plan e importe individual.{isAdmin&&<> Cualquier corrección debe conciliar ambas mensualidades.</>}</div>}<Field label="Importe pagado"><input type="number" value={monto} readOnly={familyPayment||membershipEnabled&&Boolean(plan)&&plan.price!==null} onChange={e=>setMonto(e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-xl font-black" placeholder="Ej. 1500"/></Field><div className="mt-3"><Field label="Método"><select value={metodo} onChange={e=>setMetodo(e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"><option>Transferencia Claudio</option><option>Transferencia Lucía</option><option>Mercado Pago</option><option>Efectivo</option><option>Otro</option></select></Field></div>{advanced&&<div className="mt-3"><Field label="Observación"><input value={observacion} onChange={e=>setObservacion(e.target.value)} placeholder="Opcional" className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field></div>}<div className="mt-4 grid grid-cols-2 gap-2"><button disabled={busy||alreadyPaid||alreadyCovered||(membershipEnabled&&!validMembershipAmount(modalidad,monto))} onClick={()=>onPay(profile,{monto,metodo,observacion,modalidad:membershipEnabled?modalidad:null})} className="col-span-2 rounded-xl bg-emerald-500 py-3 font-black text-black disabled:cursor-not-allowed disabled:opacity-40">{alreadyPaid?'YA PAGADO':alreadyCovered?'MENSUALIDAD CUBIERTA':busy?'GUARDANDO…':'REGISTRAR PAGO'}</button>{isAdmin&&alreadyPaid&&familyPayment&&due?.family_payment_id&&<button type="button" disabled={busy} onClick={()=>setFamilyMode('correct')} className="col-span-2 rounded-xl border border-amber-300/30 bg-amber-300/10 px-3 py-3 text-sm font-black text-amber-200">Corregir núcleo familiar ↗</button>}{isAdmin&&alreadyPaid&&!familyPayment&&<div className="col-span-2 space-y-2 rounded-xl border border-orange-400/25 bg-orange-500/5 p-3"><p className="text-xs font-bold text-orange-200">Corregir pago ya registrado (con historial)</p><Field label="Motivo de la corrección"><input value={motivo} onChange={e=>setMotivo(e.target.value)} className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2" /></Field><button disabled={busy} onClick={()=>onCorrect(profile,due,{monto,metodo,motivo})} className="w-full rounded-xl bg-orange-500 py-3 font-black text-black disabled:opacity-40">{busy?'GUARDANDO…':'GUARDAR CORRECCIÓN DEL PAGO'}</button></div>}{advanced&&<button disabled={busy||alreadyPaid} onClick={()=>onSpecial(profile,'bonificado')} className="rounded-2xl border border-sky-400/20 bg-sky-500/10 py-3 font-black text-sky-200">BONIFICADO</button>} {advanced&&isAdmin&&<button disabled={busy||alreadyPaid} onClick={()=>onSpecial(profile,'acuerdo',gracia||null)} className="rounded-2xl border border-violet-400/20 bg-violet-500/10 py-3 font-black text-violet-200" >ACUERDO</button>} {advanced&&<button disabled={busy} onClick={()=>profile.estado==='Pausado'?onResume(profile):onPause(profile)} className="rounded-2xl border border-white/10 py-3 font-black">{profile.estado==='Pausado'?'REANUDAR':'PAUSAR'}</button>}</div>{advanced&&isAdmin&&<div className="mt-3"><Field label="Gracia / acuerdo hasta"><input type="date" value={gracia} onChange={e=>setGracia(e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field></div>}{advanced&&isAdmin&&<button disabled={busy} onClick={()=>onExclude(profile,!isExcluded)} className="mt-4 w-full rounded-2xl border border-amber-400/20 bg-amber-500/10 py-3 font-black text-amber-200">{isExcluded?'RESTAURAR FICHA EN TESORERÍA':'QUITAR FICHA DUPLICADA DE TESORERÍA'}</button>}{advanced&&isAdmin&&isTreasuryOnly&&<button disabled={busy} onClick={()=>onDelete(profile)} className="mt-4 w-full rounded-2xl border border-red-400/20 bg-red-500/10 py-3 font-black text-red-300">QUITAR FICHA DE TESORERÍA</button>}{isAdmin&&<button onClick={()=>setAdvanced(x=>!x)} className="mt-4 w-full rounded-xl border border-white/15 py-2.5 text-sm font-bold text-white/70">{advanced?'Ocultar opciones avanzadas':'Más opciones · contacto, acuerdos y pausa'}</button>}</div></Sheet>
}

function ExpenseSheet({onClose,onSave,busy,message,isAdmin,initial}){const [f,setF]=useState(initial?{fecha:initial.fecha,categoria:initial.categoria||'otro',concepto:initial.concepto||'',monto:initial.monto,metodo:initial.metodo||'Efectivo',observacion:initial.observacion||''}:{fecha:today(),categoria:'pista',concepto:'',monto:'',metodo:'Transferencia',observacion:''});const set=(k,v)=>setF(x=>({...x,[k]:v}));return <Sheet label={initial?"Editar gasto":"Registrar gasto"} onClose={onClose} busy={busy}><div className="flex items-center justify-between"><h2 className="text-2xl font-black">{initial?"Editar gasto":"Registrar gasto"}</h2><button onClick={onClose} className="rounded-xl border border-white/10 px-3 py-2">✕</button></div><div className="mt-4 grid gap-3">{message&&<p role="status" className="text-sm text-amber-100">{message}</p>}<Field label="Fecha"><input type="date" min={isAdmin?undefined:currentPeriod()} max={isAdmin?undefined:today()} value={f.fecha} onChange={e=>set('fecha',e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field><Field label="Categoría"><select value={f.categoria} onChange={e=>set('categoria',e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"><option value="pista">Alquiler de pista</option><option>equipamiento</option><option>publicidad</option><option>mantenimiento</option><option>eventos</option><option>materiales</option><option>servicios</option><option>transporte</option><option>honorarios</option><option value="otro">Otros</option></select></Field><Field label="Concepto"><input value={f.concepto} onChange={e=>set('concepto',e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field><Field label="Monto"><input type="number" value={f.monto} onChange={e=>set('monto',e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field><Field label="Método"><input value={f.metodo} onChange={e=>set('metodo',e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field><Field label="Observación"><input value={f.observacion} onChange={e=>set('observacion',e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field><div className="grid grid-cols-2 gap-2"><button onClick={onClose} className="rounded-2xl border border-white/10 py-3 font-black">Cancelar</button><button disabled={busy} onClick={()=>onSave(f)} className="rounded-2xl bg-white py-3 font-black text-black disabled:opacity-40">{busy?"Guardando…":"Guardar gasto"}</button></div></div></Sheet>}

function TreasuryStudentSheet({busy,onClose,onSave}){const [f,setF]=useState({nombre:'',monto:'',telefono:'',email:''});const set=(k,v)=>setF(x=>({...x,[k]:v}));return <Sheet label="Alumno solo Tesorería" onClose={onClose} busy={busy}><div className="flex items-center justify-between"><h2 className="text-2xl font-black">Alumno solo Tesorería</h2><button onClick={onClose} className="rounded-xl border border-white/10 px-3 py-2">✕</button></div><p className="mt-2 text-sm text-white/40">Se crea únicamente para llevar su mensualidad. No tendrá acceso a la plataforma.</p><div className="mt-4 grid gap-3"><Field label="Nombre"><input value={f.nombre} onChange={e=>set('nombre',e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field><Field label="Monto mensual"><input type="number" value={f.monto} onChange={e=>set('monto',e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field><Field label="Teléfono"><input value={f.telefono} onChange={e=>set('telefono',e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field><Field label="Email"><input type="email" value={f.email} onChange={e=>set('email',e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3"/></Field><div className="grid grid-cols-2 gap-2"><button onClick={onClose} className="rounded-2xl border border-white/10 py-3 font-black">Cancelar</button><button disabled={busy} onClick={()=>onSave(f)} className="rounded-2xl bg-violet-500 py-3 font-black text-black">Crear alumno</button></div></div></Sheet>}

const treasuryVisualStyles = `
.pr-treasury-hero{background:radial-gradient(ellipse at 94% 5%,#25435a 0%,transparent 58%),linear-gradient(122deg,#0b1325 0%,#211c41 58%,#0a302f 100%);border-color:#d2c4ff32;box-shadow:0 20px 60px #05071080,inset 0 1px 0 #ffffff13}
.pr-treasury-aurora{position:absolute;inset:-45%;background:radial-gradient(ellipse at 70% 35%,#7955d33b,transparent 34%),radial-gradient(ellipse at 66% 68%,#28d9b53d,transparent 33%);animation:pr-treasury-drift 10s ease-in-out infinite alternate;pointer-events:none}
.pr-treasury-grid{position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(#d9d4ff0b 1px,transparent 1px),linear-gradient(90deg,#d9d4ff0b 1px,transparent 1px);background-size:24px 24px;mask-image:linear-gradient(90deg,transparent 28%,#000)}
.pr-treasury-sweep{position:absolute;inset:-40%;pointer-events:none;background:linear-gradient(115deg,transparent 41%,#9bf8dc0d 48%,#e2c8ff12 51%,transparent 59%);transform:translateX(-80%);animation:pr-finance-sweep 9s ease-in-out infinite}
.pr-treasury-hero-layout{display:grid;grid-template-columns:minmax(0,1fr) clamp(96px,31%,190px);gap:8px;align-items:center;min-height:128px}
.pr-treasury-title{font-family:Georgia,'Times New Roman',serif;font-size:clamp(26px,7.7vw,54px);font-weight:700;letter-spacing:-.05em;line-height:1.05;animation:pr-treasury-reveal .55s ease-out both;text-shadow:0 3px 24px #c3b6ff22}
.pr-treasury-title span{color:#e2d5ff}
.pr-finance-art{display:block;width:100%;height:auto;overflow:visible;filter:drop-shadow(0 12px 12px #04080d44);pointer-events:none}
.pr-finance-card-float{animation:pr-finance-float 5.8s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.pr-finance-coin-float{animation:pr-finance-coin 4.2s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.pr-finance-coin-small{animation:pr-finance-float 6s ease-in-out -2.1s infinite;transform-box:fill-box;transform-origin:center}
.pr-finance-spark{animation:pr-finance-twinkle 3s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.pr-finance-spark:nth-of-type(2n){animation-delay:-1.2s}
.pr-finance-reflection{animation:pr-finance-glint 5s ease-in-out infinite}
@keyframes pr-finance-sweep{0%,22%{transform:translateX(-80%)}65%,100%{transform:translateX(80%)}}
@keyframes pr-finance-float{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-6px) rotate(2deg)}}
@keyframes pr-finance-coin{0%,100%{transform:translateY(0) rotate(0deg)}50%{transform:translateY(-9px) rotate(7deg)}}
@keyframes pr-finance-twinkle{0%,100%{opacity:.25;transform:scale(.65)}50%{opacity:1;transform:scale(1.2)}}
@keyframes pr-finance-glint{0%,100%{opacity:.25}50%{opacity:.95}}
@media(min-width:640px){.pr-treasury-hero-layout{grid-template-columns:minmax(0,1fr) 190px;gap:24px;min-height:146px}}
@media(max-width:350px){.pr-treasury-hero-layout{grid-template-columns:minmax(0,1fr) 76px;gap:5px}.pr-treasury-title{font-size:25px}}
.pr-treasury-ring{animation:pr-treasury-reveal .6s ease-out both}
.pr-treasury-success{animation:pr-treasury-reveal .32s ease-out both}
@keyframes pr-treasury-drift{to{transform:translate(5%,3%) rotate(7deg)}}@keyframes pr-treasury-reveal{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
 .pr-treasury-sheet{animation:pr-treasury-reveal .22s ease-out both}
@media(prefers-reduced-motion:reduce){.pr-treasury-aurora,.pr-treasury-title,.pr-treasury-ring,.pr-treasury-sheet,.pr-treasury-success,.pr-treasury-sweep,.pr-finance-card-float,.pr-finance-coin-float,.pr-finance-coin-small,.pr-finance-spark,.pr-finance-reflection{animation:none!important}}
`

function TreasuryHeroArt(){
 return <svg className="pr-finance-art" viewBox="0 0 200 190" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
 <defs>
  <linearGradient id="pr-fin-card" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#668d9e"/><stop offset=".24" stopColor="#233f53"/><stop offset=".65" stopColor="#15243e"/><stop offset="1" stopColor="#1c4d4d"/></linearGradient>
  <linearGradient id="pr-fin-rim" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f3faff"/><stop offset=".35" stopColor="#98b8e7"/><stop offset=".7" stopColor="#65dfc8"/><stop offset="1" stopColor="#315b75"/></linearGradient>
  <linearGradient id="pr-fin-gold" x1=".08" y1="0" x2=".95" y2="1"><stop stopColor="#fff5c9"/><stop offset=".28" stopColor="#ffe0a2"/><stop offset=".52" stopColor="#c78e37"/><stop offset=".76" stopColor="#ffdd94"/><stop offset="1" stopColor="#b6792d"/></linearGradient>
  <linearGradient id="pr-fin-edge" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#a76423"/><stop offset=".48" stopColor="#ffe4aa"/><stop offset="1" stopColor="#7b481c"/></linearGradient>
  <radialGradient id="pr-fin-glow"><stop stopColor="#5bf6cd" stopOpacity=".28"/><stop offset="1" stopColor="#5bf6cd" stopOpacity="0"/></radialGradient>
  <linearGradient id="pr-fin-line"><stop stopColor="#c4fff0"/><stop offset="1" stopColor="#90e7c7" stopOpacity=".12"/></linearGradient>
 </defs>
 <ellipse cx="103" cy="111" rx="98" ry="76" fill="url(#pr-fin-glow)"/>
 <ellipse cx="110" cy="164" rx="66" ry="11" fill="#050c16" opacity=".42"/>
 <g className="pr-finance-card-float"><g transform="translate(21 38) rotate(-12 70 44)">
  <rect x="3" y="6" width="139" height="91" rx="16" fill="#0a1827" stroke="#325e70" strokeWidth="1.5"/>
  <rect width="139" height="91" rx="16" fill="url(#pr-fin-card)" stroke="url(#pr-fin-rim)" strokeWidth="1.4"/>
  <path d="M13 6H118Q132 6 132 20" stroke="#e4fff8" strokeOpacity=".48" strokeWidth="1.2" fill="none"/>
  <path className="pr-finance-reflection" d="M19 7H92L48 83H16Q7 83 7 72V29Z" fill="#e9ffff" opacity=".1"/>
  <rect x="16" y="18" width="26" height="22" rx="6" fill="#9bddcc" fillOpacity=".18" stroke="#c0ffe6" strokeOpacity=".8"/>
  <path d="m22 29 5 5 9-11" stroke="#b4ffe7" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
  <path d="M51 23H99M51 31H83" stroke="#d3e8f5" strokeOpacity=".68" strokeWidth="3.5" strokeLinecap="round"/>
  <path d="M17 62H37M17 72H52" stroke="#b7dae2" strokeOpacity=".6" strokeWidth="3.5" strokeLinecap="round"/>
  <path d="M113 62c7 0 12-5 12-12M116 69c10 0 17-7 17-17" stroke="#9cfbe3" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
  <text x="16" y="53" fill="#e5f9f7" fontSize="9" fontWeight="700" letterSpacing="2" fontFamily="Arial,sans-serif">PR</text>
 </g></g>
 <g transform="translate(119 132)">
  <path d="M0 9v18c0 7 15 12 32 12s32-5 32-12V9" fill="url(#pr-fin-edge)" stroke="#a97a42"/>
  {[14,22,30].map(y=><path key={y} d={`M1 ${y}c8 14 54 14 62 0`} fill="none" stroke="#81501d" strokeOpacity=".65" strokeWidth="1.4"/>)}
  <ellipse cx="32" cy="9" rx="32" ry="12" fill="url(#pr-fin-gold)" stroke="#ffe7b5" strokeWidth="1.3"/>
  <ellipse cx="32" cy="9" rx="24" ry="8" fill="none" stroke="#a16f2b" strokeOpacity=".7"/>
 </g>
 <g className="pr-finance-coin-float"><g transform="translate(137 104) rotate(15)">
  <circle cx="3.5" cy="4" r="36" fill="url(#pr-fin-edge)" stroke="#b88339" strokeWidth="1.4"/>
  <circle r="36" fill="url(#pr-fin-gold)" stroke="#fff0be" strokeWidth="1.7"/>
  <circle r="29" fill="#f5cd7c" fillOpacity=".3" stroke="#a87833" strokeWidth="1.5"/>
  <circle r="26" fill="none" stroke="#fff3c2" strokeOpacity=".65" strokeWidth=".8"/>
  <path d="M-21-21A29 29 0 0 1 17-24" stroke="#fff9de" strokeWidth="2.3" fill="none" strokeLinecap="round"/>
  <text x="0" y="1.5" textAnchor="middle" dominantBaseline="central" fill="#744516" stroke="#fff1b1" strokeWidth=".45" fontFamily="Georgia,serif" fontWeight="700" fontSize="45">$</text>
 </g></g>
 <g className="pr-finance-coin-small"><g transform="translate(45 133) rotate(-17)">
  <ellipse cx="3" cy="3" rx="18" ry="20" fill="url(#pr-fin-edge)"/>
  <ellipse rx="18" ry="20" fill="url(#pr-fin-gold)" stroke="#ffedb8" strokeWidth="1.2"/>
  <ellipse rx="13" ry="15" stroke="#ac7939" fill="none"/>
  <text x="0" y="1" textAnchor="middle" dominantBaseline="central" fontFamily="Georgia,serif" fontWeight="700" fontSize="24" fill="#81501f">$</text>
 </g></g>
 <g fill="#fdf0b8"><path className="pr-finance-spark" d="M170 34l3 9 9 3-9 3-3 9-3-9-9-3 9-3Z"/><path className="pr-finance-spark" d="M80 15l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/><path className="pr-finance-spark" d="M18 104l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/><path className="pr-finance-spark" d="M97 155l1.7 5.3 5.3 1.7-5.3 1.7-1.7 5.3-1.7-5.3-5.3-1.7 5.3-1.7Z"/></g>
 <g fill="#b7ffe9"><circle className="pr-finance-spark" cx="118" cy="19" r="2.5"/><circle className="pr-finance-spark" cx="185" cy="90" r="2"/><circle className="pr-finance-spark" cx="25" cy="65" r="1.9"/></g>
 </svg>
}

function OperationalSummary({snapshot}){
  const valid=v=>v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=0
  const hasTotal=valid(snapshot?.total)&&valid(snapshot?.otros)&&valid(snapshot?.claudio)&&valid(snapshot?.lucia)&&Math.abs(Number(snapshot.total)-Number(snapshot.claudio)-Number(snapshot.lucia)-Number(snapshot.otros))<.005
  const total=hasTotal?Number(snapshot.total):null
  const items=[['Acreditado a Claudio',snapshot?.claudio,'#a78bfa'],['Acreditado a Lucía',snapshot?.lucia,'#34d399'],['Otros métodos',snapshot?.otros,'#60a5fa']]
  const amount=v=>valid(v)?money(v):'—'
  let offset=0
  const segments=hasTotal&&total>0?items.map(([label,value,color])=>{const start=offset;offset+=Number(value)/total*100;return color+' '+start+'% '+offset+'%'}):[]
  return <section className="space-y-3" aria-label="Resumen financiero mensual"><div className="grid grid-cols-2 gap-3"><div className="col-span-2 rounded-[24px] border border-emerald-300/25 bg-gradient-to-br from-emerald-400/15 to-[#132334] p-5"><p className="text-sm text-emerald-100/80">Total recaudado en mensualidades</p><p className="mt-1 text-3xl font-black tabular-nums"><AnimatedMoney value={total}/></p></div>{items.slice(0,2).map(([label,v,color])=><div key={label} className="rounded-[22px] border border-white/10 bg-[#151d31] p-4"><p className="text-xs text-white/70">{label}</p><p className="mt-2 text-xl font-black tabular-nums" style={{color}}><AnimatedMoney value={v}/></p></div>)}</div>
  {hasTotal?<div className="rounded-[26px] border border-white/10 bg-[#111827] p-5"><h3 className="text-base font-black">Distribución de mensualidades del mes</h3><div className="pr-treasury-ring relative mx-auto my-5 grid h-44 w-44 place-items-center rounded-full" style={{background:segments.length?'conic-gradient('+segments.join(',')+')':'#334155'}} role="img" aria-label={'Recaudación total '+money(total)}><div className="grid h-[77%] w-[77%] place-content-center rounded-full bg-[#111827] text-center"><span className="text-xs text-white/60">Total</span><strong className="text-xl tabular-nums">{money(total)}</strong></div></div><div className="space-y-2">{items.map(([label,v,color])=><div key={label} className="flex items-center gap-2 text-sm"><span className="h-2.5 w-2.5 rounded-full" style={{backgroundColor:color}}/><span className="flex-1">{label}</span><span className="tabular-nums">{money(v)} · {total>0?(Number(v)/total*100).toFixed(1):'0'}%</span></div>)}</div></div>:<p className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-white/65">El total y la gráfica requieren una respuesta financiera completa y validada del servidor.</p>}</section>
}

function AnimatedMoney({value}){
 const valid=value!==null&&value!==undefined&&Number.isFinite(Number(value))
 const [display,setDisplay]=useState(valid?Number(value):null)
 const last=useRef(display)
 useEffect(()=>{if(!valid){last.current=null;setDisplay(null);return}
 const end=Number(value),from=last.current??end
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||from===end){last.current=end;setDisplay(end);return}
 let frame;const start=performance.now();const tick=now=>{const t=Math.min(1,(now-start)/320);last.current=from+(end-from)*(1-Math.pow(1-t,3));setDisplay(last.current);if(t<1)frame=requestAnimationFrame(tick)};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)
 },[value,valid])
 return <span aria-label={valid?money(value):'No disponible'}>{valid?money(display??Number(value)):'—'}</span>
}
function PaymentHistory({isAdmin,rows,profiles}){
 const [expanded,setExpanded]=useState(true)
 const profilesById=new Map(profiles.map(p=>[p.id,p]))
 const list=Array.isArray(rows)?rows:[]
 return <section className="rounded-[26px] border border-white/10 bg-[#111827] p-4 sm:p-5" aria-label={isAdmin?'Movimientos de ingresos':'Mis cobros'}>
 <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-widest text-emerald-300">Movimientos confirmados</p><h3 className="text-lg font-black">{isAdmin?'Ingresos acreditados':'Mis cobros'}</h3></div><button onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded} className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold">{expanded?'Ocultar':Array.isArray(rows)?'Ver '+list.length:'Ver'}</button></div>
 {expanded&&<div className="mt-4 grid gap-2 lg:grid-cols-2">{!Array.isArray(rows)?<p className="text-sm text-white/60">Detalle no disponible. Actualizá Tesorería.</p>:!list.length?<p className="text-sm text-white/60">No hay cobros acreditados en este período.</p>:list.map(m=>{const p=profilesById.get(m.alumno_id);const name=[p?.nombre,p?.apellido].filter(Boolean).join(' ')||(isAdmin&&m.concepto)||'Alumno';return <article key={m.id} className="rounded-[20px] border border-emerald-300/15 bg-gradient-to-br from-[#1b3032] to-[#121b2b] p-3"><div className="flex items-center gap-3"><div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-emerald-400/10 font-black text-emerald-100">{p?.foto?<img src={p.foto} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover"/>:name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase()}</div><div className="min-w-0 flex-1"><h4 className="break-words font-bold">{name}</h4>{isAdmin&&<p className="text-xs font-bold text-emerald-200">{m.categoria==='cuponera'?'Cuponera PR FLEX':m.categoria==='mensualidad'?'Mensualidad':'Otro ingreso'}</p>}<p className="text-xs text-white/60">{m.fecha} · {m.metodo||'Método no informado'}</p></div><strong className="text-lg tabular-nums text-emerald-200">{money(m.monto)}</strong></div><div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-white/10 pt-2 text-xs"><span className="font-bold text-emerald-200">✓ Confirmado</span>{m.registrado_por_nombre&&<span className="text-white/65">Registrado por {m.registrado_por_nombre}</span>}</div></article>})}</div>}
 </section>
}

function FinanceAudit({audit}){
 const [open,setOpen]=useState(false)
 const payments=Array.isArray(audit?.payments)?audit.payments:[],expenses=Array.isArray(audit?.expenses)?audit.expenses:[]
 return <section className="rounded-[24px] border border-violet-300/15 bg-[#141d31] p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-widest text-violet-300">Dirección / auditoría</p><h3 className="text-lg font-black">Historial de correcciones</h3></div><button onClick={()=>setOpen(v=>!v)} aria-expanded={open} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold">{open?'Ocultar':audit?'Ver '+(payments.length+expenses.length):'Ver'}</button></div>{open&&<div className="mt-3 space-y-2">{!audit?<p className="text-sm text-white/55">Auditoría no disponible. Actualizá el módulo.</p>:!payments.length&&!expenses.length?<p className="text-sm text-white/55">Sin correcciones en este período.</p>:<>{payments.map(p=><article key={p.id} className="rounded-xl border border-white/10 bg-black/20 p-3"><div className="flex flex-wrap justify-between gap-2"><strong>{p.alumno||'Mensualidad'}</strong><span className="text-sm tabular-nums">{money(p.monto_anterior)} → {money(p.monto_nuevo)}</span></div><p className="mt-1 text-xs text-white/65">{p.metodo_anterior||'—'} → {p.metodo_nuevo||'—'}</p><p className="mt-1 break-words text-xs text-white/60">{p.motivo}</p><p className="mt-1 text-[10px] text-white/50">{new Date(p.fecha).toLocaleString('es-UY',{timeZone:PR_TIME_ZONE})}</p></article>)}{expenses.map(e=><article key={e.id} className="rounded-xl border border-white/10 bg-black/20 p-3"><p className="font-bold">{e.concepto||'Gasto'} · {e.tipo==='DELETE'?'Eliminado':'Editado'}</p><p className="text-sm tabular-nums">{money(e.monto_anterior)} → {e.monto_nuevo==null?'Anulado':money(e.monto_nuevo)}</p><p className="mt-1 text-[10px] text-white/50">{new Date(e.fecha).toLocaleString('es-UY',{timeZone:PR_TIME_ZONE})}</p></article>)}</>}</div>}</section>
}
