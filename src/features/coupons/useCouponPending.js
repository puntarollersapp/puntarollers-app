import {useEffect,useState} from 'react'
import {supabase} from '../../lib/supabase'
// Reuses the existing Admin bell without exposing card or contact data.
export function useCouponPending(enabled){
 const [count,setCount]=useState(null)
 useEffect(()=>{
  setCount(null)
  if(!enabled)return
  let live=true,sequence=0
  async function refresh(){
   if(document.visibilityState==='hidden')return
   const seq=++sequence
   try{const {data,error}=await supabase.rpc('pr_coupon27_pending_count');if(live&&seq===sequence)setCount(!error&&Number.isInteger(data)&&data>=0?data:null)}catch{if(live&&seq===sequence)setCount(null)}
  }
  void refresh()
  const timer=window.setInterval(refresh,15000)
  window.addEventListener('focus',refresh);window.addEventListener('pr-coupon-pending-changed',refresh);document.addEventListener('visibilitychange',refresh)
  return()=>{live=false;window.clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('pr-coupon-pending-changed',refresh);document.removeEventListener('visibilitychange',refresh)}
 },[enabled])
 return enabled?count:null
}
