import { useEffect, useState } from 'react'
import { supabase } from './supabase'
export { PR_GO_LAUNCH_PATH, isPrGoOwnerCandidate } from './prGoLaunchAccess.js'
import { isPrGoOwnerCandidate, confirmPrGoLaunchOwner } from './prGoLaunchAccess.js'

export function usePrGoLaunchOwner(user, enabled) {
  const authId = isPrGoOwnerCandidate(user) && enabled ? user.authUserId : null
  const [confirmed, setConfirmed] = useState(null)
  useEffect(() => {
    setConfirmed(null)
    if (!authId) return
    const controller = new AbortController()
    let invalidated = false
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (session?.user?.id && session.user.id !== authId)) {
        invalidated = true
        setConfirmed(null)
      }
    })
    void confirmPrGoLaunchOwner({
      authId,
      getSession: () => supabase.auth.getSession(),
      signal: controller.signal,
    }).then(allowed => {
      if (allowed && !invalidated && !controller.signal.aborted) setConfirmed(authId)
    })
    return () => {
      controller.abort()
      listener?.subscription?.unsubscribe()
    }
  }, [authId])
  return Boolean(authId && confirmed === authId)
}
