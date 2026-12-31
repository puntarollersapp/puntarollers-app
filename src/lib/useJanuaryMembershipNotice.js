import {useEffect,useState} from 'react'
import {supabase} from './supabase'
import {ownJanuaryMembership} from './membership2027'

// Read only; refresh the existing official due when Treasury credits payment.
// Never reuse another account's snapshot or show an obsolete warning on errors.
export function useJanuaryMembershipNotice({enabled,profileId,authId}){
 const [state,setState]=useState(null)
 useEffect(()=>{
  setState(null)
  if(!enabled||!profileId||!authId)return
  const controller=new AbortController()
  let pending=false
  async function refresh(){
   if(pending||controller.signal.aborted||document.visibilityState==='hidden')return
   pending=true
   try{
    const {data,error}=await supabase.rpc('pr_january_membership_notice').abortSignal(controller.signal)
    if(!controller.signal.aborted)setState(error?null:{authId,profileId,data:ownJanuaryMembership(data,profileId)})
   }catch{if(!controller.signal.aborted)setState(null)}
   finally{pending=false}
  }
  void refresh()
  const timer=window.setInterval(refresh,30000)
  window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh)
  return()=>{controller.abort();clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
 },[enabled,profileId,authId])
 return enabled&&state?.authId===authId&&state?.profileId===profileId?state.data:null
}
