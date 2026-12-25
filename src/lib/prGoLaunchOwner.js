import { createContext, createElement, useContext, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { useAuth } from './auth'
export { PR_GO_LAUNCH_PATH, isPrGoOwnerCandidate } from './prGoLaunchAccess.js'
import { isPrGoOwnerCandidate, readPrGoLaunchOwnerStatus } from './prGoLaunchAccess.js'

const OwnerContext = createContext({authId:null,status:'denied',retry:()=>{}})

// Verify the current account once at the app boundary, never on individual routes.
// A new user/login invalidates the previous decision synchronously.
export function PrGoLaunchOwnerProvider({children}) {
  const {user} = useAuth()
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
  return createElement(OwnerContext.Provider,{value:{authId,status,retry}},children)
}

export function usePrGoOwnerEdition() { return useContext(OwnerContext) }

export function usePrGoLaunchOwner(user, enabled) {
  const {authId,status} = usePrGoOwnerEdition()
  return Boolean(enabled && isPrGoOwnerCandidate(user) && authId && user.authUserId===authId && status==='allowed')
}
