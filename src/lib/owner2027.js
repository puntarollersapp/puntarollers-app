export function isOwner2027Layout(verifiedOwner, params) {
  return verifiedOwner === true && params.get('vista') !== 'clasica'
}

export function isEdition2027Route(path) {
  return path==='/app' || path.startsWith('/app/') ||
    path==='/admin' || path.startsWith('/admin/') ||
    ['/tesoreria','/ranking-semanal','/pr-awards'].includes(path)
}

// Cache only selects a neutral loading screen. Never grants the edition or data.
export function isCachedOwnerCandidate(storage) {
  try {
    const cached=JSON.parse(storage?.getItem('pr_user')||'null')
    return cached?.id==='admin-claudio' && cached?.role==='admin'
  } catch { return false }
}

export function editionGate({editionRoute,classic,loading,cachedOwner,status}) {
  if (!editionRoute || classic) return 'normal'
  if ((loading && cachedOwner) || status==='checking') return 'checking'
  return status==='unavailable' ? 'unavailable' : 'normal'
}
