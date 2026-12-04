// Pure isolated PR Training shadow. No application routes, awards, or database writes.
const kind = 'individual_gps';
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo', year:'numeric', month:'2-digit' });
const month = epoch => fmt.formatToParts(epoch).filter(p => p.type === 'year' || p.type === 'month').map(p => p.value).join('-');
const validEpoch = n => Number.isSafeInteger(n) && n >= 946684800000 && n < 4102444800000;
const measures = ['distance_m','moving_time_ms'];
const outcome = reason => ({ disposition: reason, credit:false });
const codePattern = /^PRT-[0-9A-F]{12}$/;
const trustedMetrics = 'verified_server';
const sources = ['strava','pr_move'];

/** Input context and assignments come from authenticated, server-side resolvers only.
 * The raw Alpha 3.2 row cannot produce verified_server. This function never grants credit.
 */
export function evaluateTrainingShadow({activity,access,assignments,now} = {}) {
  if (!access?.authorized || !access?.adult || !access?.active || !access?.profileId || access.profileId !== activity?.profileId)
    return outcome('ineligible_identity');
  if (!sources.includes(activity.source) || typeof activity.original_title !== 'string' || activity.original_title.length > 512)
    return outcome('unsupported');
  if (!Array.isArray(assignments)) return outcome('rules_unavailable');
  const title=activity.original_title.toUpperCase();
  const withCode=assignments.filter(a=>a.profileId===access.profileId&&codePattern.test(a.code)&&title.includes(a.code));
  if (withCode.length>1) return outcome('ambiguous');
  if (withCode.length===0) return outcome('no_assigned_code');
  const [assignment]=withCode;
  if (assignment.kind!==kind || !measures.includes(assignment.measure) || !Number.isSafeInteger(assignment.minimum) || assignment.minimum<=0)
    return outcome('requires_other_evidence');
  if (!validEpoch(now) || !validEpoch(activity.startedAtMs) || !validEpoch(activity.endedAtMs)
      || activity.endedAtMs<=activity.startedAtMs || activity.startedAtMs>now || activity.endedAtMs>now
      || assignment.cycleMonth!==month(activity.startedAtMs) || assignment.active!==true)
    return outcome('outside_window');
  if (activity.deleted===true || activity.exportApproved!==true || activity.discipline!=='inline_skate'
      || activity.interrupted!==false || activity.measurement!=='gps' || activity.validation!==trustedMetrics)
    return outcome('unverified_evidence');
  if (assignment.alreadyApproved === true) return outcome('already_approved');
  if (activity.duplicateState !== 'clear') return outcome('duplicate_review');
  const measurement=activity[assignment.measure];
  if (!Number.isSafeInteger(measurement)||measurement<0||measurement<assignment.minimum) return outcome('below_minimum');
  return {disposition:'eligible_shadow',assignmentId:assignment.id,credit:false};
}
