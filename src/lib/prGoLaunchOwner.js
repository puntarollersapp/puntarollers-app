import { createContext, createElement, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { useAuth } from './auth'
export { PR_GO_LAUNCH_PATH, isPrGoOwnerCandidate } from './prGoLaunchAccess.js'
import { isPrGoOwnerCandidate, readPrGoLaunchOwnerStatus } from './prGoLaunchAccess.js'
import {EDITION_2027_START,memberEdition2027,visualEditionStatus,publicEdition2027Released} from './edition2027Access.js'

const OwnerContext = createContext({authId:null,status:'denied',retry:()=>{},edition:{authId:null,status:'denied'},memberActive:false,publicReleased:false})
const MEMBER_FLAG = import.meta.env.VITE_PR_EDITION_2027_PUBLIC === '1'

// Verify the current account once at the app boundary, never on individual routes.
// A new user/login invalidates the previous decision synchronously.
export function PrGoLaunchOwnerProvider({children}) {
  const {user,loading} = useAuth()
  const [now,setNow] = useState(Date.now)
  const [memberSessionId,setMemberSessionId]=useState(null)
  useEffect(()=>{
    if(!MEMBER_FLAG||loading||!user?.authUserId){setMemberSessionId(null);return}
    let live=true
    const remember=session=>{if(live)setMemberSessionId(session?.access_token?session.user?.id||null:null)}
    supabase.auth.getSession().then(({data,error})=>remember(error?null:data?.session)).catch(()=>remember(null))
    const {data:listener}=supabase.auth.onAuthStateChange((event,session)=>remember(event==='SIGNED_OUT'?null:session))
    return()=>{live=false;listener?.subscription?.unsubscribe()}
  },[loading,user?.authUserId])
  useEffect(()=>{
    if(!MEMBER_FLAG)return
    const refresh=()=>setNow(Date.now())
    const delay=EDITION_2027_START-Date.now()
    const boundary=delay>0?setTimeout(refresh,Math.min(2147483647,delay)):null
    const timer=setInterval(refresh,15000)
    window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh)
    return()=>{clearTimeout(boundary);clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
  },[])
  const authId = isPrGoOwnerCandidate(user) ? user.authUserId : null
  const [decision,setDecision] = useState(null)
  const [attempt,setAttempt] = useState(0)
  const retry = () => { setDecision(null); setAttempt(value=>value+1) }
  useEffect(() => {
    if (!authId) { setDecision(null); return }
    const controller = new AbortController()
    let invalidated = false
    const timeout = window.setTimeout(() => {
      if (!invalidated && !controller.signal.aborted) {
        setDecision({authId,status:'unavailable'})
        controller.abort()
      }
    },10000)
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (session?.user?.id && session.user.id !== authId)) {
        invalidated = true
        controller.abort()
        setDecision({authId,status:'denied'})
      }
    })
    void readPrGoLaunchOwnerStatus({
      authId,
      getSession: () => supabase.auth.getSession(),
      signal: controller.signal
    }).then(status => {
      window.clearTimeout(timeout)
      if (!invalidated && !controller.signal.aborted) setDecision({authId,status})
    })
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
      listener?.subscription?.unsubscribe()
    }
  }, [authId,attempt])
  const status = !authId ? 'denied' : decision?.authId===authId ? decision.status : 'checking'
  const memberActive=memberEdition2027({user,sessionAuthId:memberSessionId,loading,enabled:MEMBER_FLAG,now})
  const publicReleased=publicEdition2027Released({enabled:MEMBER_FLAG,now})
  const edition=visualEditionStatus({ownerStatus:status,ownerAuthId:authId,user,memberActive})
  return createElement(OwnerContext.Provider,{value:{authId,status,retry,edition,memberActive,publicReleased}},children)
}

export function usePrGoOwnerEdition() { return useContext(OwnerContext) }

export function useEdition2027() {
  const {edition,retry,memberActive,publicReleased}=useContext(OwnerContext)
  return {...edition,retry,memberActive,publicReleased}
}

export function usePrGoLaunchOwner(user, enabled) {
  const {authId,status} = usePrGoOwnerEdition()
  return Boolean(enabled && isPrGoOwnerCandidate(user) && authId && user.authUserId===authId && status==='allowed')
}
