export const PR_GO_LAUNCH_PATH = '/app/pr-go?vista=lanzamiento'

export function isPrGoOwnerCandidate(user) {
  return user?.id === 'admin-claudio' && user.role === 'admin' && Boolean(user.authUserId)
}

export async function confirmPrGoLaunchOwner({ authId, getSession, signal, request = fetch }) {
  if (!authId || signal?.aborted) return false
  try {
    const { data, error } = await getSession()
    const session = data?.session
    if (error || !session?.access_token || session?.user?.id !== authId || signal?.aborted) return false
    const response = await request('/api/pr-go-launch-preview', {
      headers: { Authorization: 'Bearer ' + session.access_token },
      signal,
      cache: 'no-store',
    })
    if (!response.ok || signal?.aborted) return false
    const result = await response.json()
    return !signal?.aborted && result?.allowed === true
  } catch {
    return false
  }
}
