// Presentation-only rollout. The flag is deliberately absent/off by default.
// Never use this selector to authorize server resources, pilots, payments or admin actions.
export const EDITION_2027_START = Date.parse('2027-01-01T00:02:00-03:00')
// Public artwork only. This does not grant any member, owner or server entitlement.
export function publicEdition2027Released({enabled,now=Date.now()}) {
  return enabled===true && Number.isFinite(now) && now>=EDITION_2027_START
}
const eligibleRoles = new Set(['alumno', 'profesor', 'admin'])
export function memberEdition2027({user, sessionAuthId, loading, enabled, now = Date.now()}) {
  return publicEdition2027Released({enabled,now}) && loading === false && Boolean(user?.id && user?.authUserId && sessionAuthId===user.authUserId) &&
    eligibleRoles.has(user?.role) && user?.accesoHabilitado !== false
}
export function visualEditionStatus({ownerStatus, ownerAuthId, user, memberActive}) {
  // A failed/unconfirmed owner check cannot grant owner privileges. After the
  // public date that same account may independently use ordinary member UI.
  if(memberActive) return {status:'allowed', authId:user.authUserId}
  return {status:ownerStatus, authId:ownerAuthId}
}

// Native PR GO acceptance is independent from the visual renewal. This only
// selects the presentation; the member endpoint separately enforces authorization.
export function prGoMemberOverviewActive({owner,memberActive,overviewEnabled}) {
  return owner===true || (memberActive===true && overviewEnabled===true)
}
