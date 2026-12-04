import test from 'node:test';
import assert from 'node:assert/strict';
import {parseShadowOperation} from './alpha31-wire.mjs';
const activity={started_at_ms:1796390000000,ended_at_ms:1796390061000,distance_m:305,active_time_ms:60000,
  moving_time_ms:57000,environment:'outdoor',distance_method:'gps',algorithm_version:'alpha31.gps.1'};
const up=(a=activity)=>({operation_id:'00000000-0000-4000-8000-000000000001',activity_id:'00000000-0000-4000-8000-000000000002',
  base_revision:0,operation:'upsert',activity:a});
test('normalizes server-derived duration, source and shadow status',()=> {
  const r=parseShadowOperation(up()).operation;
  assert.equal(r.activity.total_time_ms,61000); assert.equal(r.activity.paused_time_ms,1000);
  assert.equal(r.source,'pr_move'); assert.equal(r.activity.validation_state,'shadow_pending'); assert.equal(r.credit,false);
});
test('distinguishes absent distance from measured zero',()=> {
  const unknown={...activity,environment:'track',distance_method:'none',distance_m:null,moving_time_ms:null};
  assert.equal(parseShadowOperation(up(unknown)).operation.activity.distance_m,null);
  assert.equal(parseShadowOperation(up({...activity,distance_m:0})).operation.activity.distance_m,0);
  assert.equal(parseShadowOperation(up({...unknown,distance_m:0})).accepted,false);
});
test('keeps estimated track metrics separate from GPS moving time',()=> {
  const track={...activity,environment:'track',distance_method:'track_laps',moving_time_ms:null};
  assert.equal(parseShadowOperation(up(track)).accepted,true);
  assert.equal(parseShadowOperation(up({...track,moving_time_ms:57000})).accepted,false);
});
test('requires distinct stable and operation IDs plus a base revision',()=> {
  const req=up();
  assert.equal(parseShadowOperation({...req,operation_id:req.activity_id}).accepted,false);
  assert.equal(parseShadowOperation({...req,base_revision:-1}).accepted,false);
});
test('rejects fields reserved for server-derived identity and routing',()=> {
  for(const key of ['linked_identity','user_id','source'])
    assert.equal(parseShadowOperation({...up(),[key]:'reserved'}).accepted,false);
});
test('rejects raw data and client-issued validation',()=> {
  for(const key of ['points','validation_status','max_speed_kmh_validated'])
    assert.equal(parseShadowOperation(up({...activity,[key]:'reserved'})).accepted,false);
});
test('checks duration ordering and meter precision',()=> {
  assert.equal(parseShadowOperation(up({...activity,moving_time_ms:60001})).accepted,false);
  assert.equal(parseShadowOperation(up({...activity,distance_m:2.5})).accepted,false);
  assert.equal(parseShadowOperation(up({...activity,ended_at_ms:activity.started_at_ms})).accepted,false);
});
test('accepts versioned delete shape but no activity payload or award',()=> {
  const {activity:a,...base}=up();
  const request={...base,operation:'delete',base_revision:7};
  assert.equal(parseShadowOperation(request).operation.credit,false);
  assert.equal(parseShadowOperation({...request,activity:a}).accepted,false);
});
