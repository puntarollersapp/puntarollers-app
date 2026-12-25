export const PR_GO_LAUNCH_PATH = '/app/pr-go?vista=lanzamiento'

export function isPrGoOwnerCandidate(user) {
  return user?.id === 'admin-claudio' && user.role === 'admin' && Boolean(user.authUserId)
}

export async function readPrGoLaunchOwnerStatus({ authId, getSession, signal, request = fetch }) {
  if (!authId || signal?.aborted) return 'denied'
  try {
    const { data, error } = await getSession()
    const session = data?.session
    if (error) return 'unavailable'
    if (!session?.access_token || session?.user?.id !== authId || signal?.aborted) return 'denied'
    const response = await request('/api/pr-go-launch-preview', {
      headers: { Authorization: 'Bearer ' + session.access_token },
      signal,
      cache: 'no-store',
    })
    if (signal?.aborted) return 'denied'
    if (response.status === 401 || response.status === 403) return 'denied'
    if (!response.ok) return 'unavailable'
    const result = await response.json()
    return signal?.aborted ? 'denied' : result?.allowed === true ? 'allowed' : 'denied'
  } catch {
    return signal?.aborted ? 'denied' : 'unavailable'
  }
}

// Keep old callers fail-closed; only the new app-level gate distinguishes downtime.
export async function confirmPrGoLaunchOwner(options) {
  return (await readPrGoLaunchOwnerStatus(options)) === 'allowed'
}
