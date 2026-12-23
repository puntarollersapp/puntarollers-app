// The learner may request an import for their own authenticated profile only.
// Keep the existing server-side DUO evaluator authoritative and idempotent.
export async function syncOwnDuoActivities(client, profileId) {
  if (!profileId) return false
  try {
    const {data,error} = await client.functions.invoke('strava-auth', {
      body: {action:'sync', profile_id:profileId},
    })
    return !error && data?.success === true
  } catch {
    return false
  }
}

export async function checkDuoActivities(client, profileId) {
  const synced = await syncOwnDuoActivities(client, profileId)
  // Even if Strava is unavailable, already-imported activities can be valid.
  const result = await client.rpc('pr_duo_refresh', {})
  return {...result, synced}
}

export function hasNewDuoCompletion(previous, next) {
  return Array.isArray(previous) && next.some(m =>
    m.status === 'completed' && previous.some(p => p.id === m.id && p.status !== 'completed'))
}
