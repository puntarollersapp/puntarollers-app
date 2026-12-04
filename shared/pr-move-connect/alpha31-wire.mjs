// Alpha 3.1 wire shape preview. No auth, database, credit or network access.
const isUUID = x => typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const int = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;
const one = (v, ...set) => set.includes(v);
const only = (o, keys) => o && Object.getPrototypeOf(o) === Object.prototype
  && Reflect.ownKeys(o).length === keys.length
  && keys.every(k => { const d = Object.getOwnPropertyDescriptor(o,k); return d?.enumerable && Object.hasOwn(d,'value'); });
const bad = reason => ({ accepted:false, reason });
const minTime = Date.UTC(2000,0,1), maxTime = Date.UTC(2100,0,1);
const base = ['operation_id','activity_id','base_revision','operation'];
const metrics = ['started_at_ms','ended_at_ms','distance_m','active_time_ms','moving_time_ms',
  'environment','distance_method','algorithm_version'];

export function parseShadowOperation(input) {
  const effectiveOp = Object.getOwnPropertyDescriptor(input ?? {},'operation')?.value;
  if (!one(effectiveOp,'upsert','delete') || !only(input,effectiveOp === 'upsert' ? [...base,'activity'] : base))
    return bad('invalid_operation');
  const {operation_id,activity_id,base_revision,operation} = input;
  if (!isUUID(operation_id)||!isUUID(activity_id)||operation_id===activity_id||!int(base_revision,0,Number.MAX_SAFE_INTEGER-1))
    return bad('invalid_identifiers');
  const normalized = {operation_id,activity_id,base_revision,operation,source:'pr_move',credit:false};
  if (operation==='delete') return {accepted:true,operation:normalized};
  const a=input.activity;
  if (!only(a,metrics)) return bad('invalid_metrics');
  const {started_at_ms,ended_at_ms,distance_m,active_time_ms,moving_time_ms,environment,distance_method,algorithm_version}=a;
  if (!int(started_at_ms,minTime,maxTime)||!int(ended_at_ms,minTime,maxTime)) return bad('out_of_bounds');
  const elapsed=ended_at_ms-started_at_ms;
  if (!int(elapsed,1,86400000)
     ||!int(active_time_ms,0,elapsed)
     ||!(moving_time_ms===null||int(moving_time_ms,0,active_time_ms))
     ||!(distance_m===null||int(distance_m,0,1000000))
     ||!one(environment,'indoor','outdoor','track')||!one(distance_method,'gps','track_laps','manual','none')
     ||(!(typeof algorithm_version==='string'&& /^[a-zA-Z0-9._-]{1,48}$/.test(algorithm_version))))
    return bad('out_of_bounds');
  if ((distance_method==='none')!==(distance_m===null)
      ||(distance_method==='gps'&&environment==='indoor')
      ||(distance_method==='track_laps'&&environment!=='track')
      ||(distance_method!=='gps'&&moving_time_ms!==null))
    return bad('inconsistent_measurement');
  return {accepted:true,operation:{...normalized,activity:{started_at_ms,ended_at_ms,distance_m,active_time_ms,
    moving_time_ms,environment,distance_method,algorithm_version,total_time_ms:elapsed,
    paused_time_ms:elapsed-active_time_ms,validation_state:'shadow_pending'}}};
}
