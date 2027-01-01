import {useEffect,useState} from 'react'
import {supabase} from './supabase'
import {membershipPlan} from './membership2027'

// Data belongs to the current verified profile/session only. A network failure
// is displayed as unavailable, never fabricated as a paid or unpaid status.
export function useMembershipChoice2027({enabled,profileId,authId}){
 const [state,setState]=useState(null),[revision,setRevision]=useState(0)
 const retry=()=>setRevision(v=>v+1)
 const own=enabled&&state?.authId===authId&&state?.profileId===profileId?state:null
 useEffect(()=>{
  setState(previous=>enabled&&previous?.authId===authId&&previous?.profileId===profileId?previous:null)
  if(!enabled||!profileId||!authId)return
  const controller=new AbortController()
  let pending=false
  async function refresh(){
   if(pending||controller.signal.aborted||document.visibilityState==='hidden')return
   pending=true
   try{
    const {data:session,error:sessionError}=await supabase.auth.getSession()
    if(sessionError||session?.session?.user?.id!==authId){
     if(!controller.signal.aborted)setState(null)
     return
    }
    const {data,error}=await supabase.rpc('pr_membership_choice_2027').abortSignal(controller.signal)
    if(controller.signal.aborted)return
    if(error)throw error
    if(data!==null&&(
     data?.eligible!==true||String(data.profile_id)!==String(profileId)||
     !/^\d{4}-(0[1-9]|1[0-2])-01$/.test(data.periodo||'')||data.periodo<'2027-01-01'||
     !String(data.today||'').startsWith(data.periodo.slice(0,7)+'-')||
     (data.request&&String(data.request.alumno_id)!==String(profileId))||
     (data.due&&data.due.periodo!==data.periodo)
    ))throw new Error('No se pudo verificar el estado de membresía.')
    setState({authId,profileId,data,status:'ready'})
   }catch{
    if(!controller.signal.aborted)setState({authId,profileId,data:null,status:'error'})
   }finally{pending=false}
  }
  void refresh()
  const timer=window.setInterval(refresh,20000)
  window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh)
  return()=>{controller.abort();clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
 },[enabled,profileId,authId,revision])
 async function submit(form){
  if(!own?.data?.can_request||!membershipPlan(form.plan))throw new Error('Revisá el estado de tu mensualidad antes de cambiar la solicitud.')
  const {data:session,error:sessionError}=await supabase.auth.getSession()
  if(sessionError||session?.session?.user?.id!==authId)throw new Error('Sesión no verificada. Volvé a ingresar.')
  const {data,error}=await supabase.rpc('pr_membership_choice_submit_2027',{
   p_plan:form.plan,p_monday:form.plan==='standard'?null:form.monday_id,
   p_wednesday:form.wednesday_id,p_saturday:form.saturday_id
  })
  if(error)throw error
  if(!data||String(data.alumno_id)!==String(profileId)||data.periodo!==own.data.periodo||data.plan!==form.plan)throw new Error('No se pudo confirmar la solicitud.')
  const {data:current}=await supabase.auth.getSession()
  if(current?.session?.user?.id!==authId)throw new Error('La sesión cambió.')
  setState(previous=>previous?.authId===authId&&previous?.profileId===profileId&&previous.data?{...previous,data:{...previous.data,request:data}}:previous)
  // Refresh the authoritative payment state after the request.
  retry()
  return data
 }
 return {data:own?.data||null,status:own?.status||(enabled?'loading':'off'),retry,submit}
}
