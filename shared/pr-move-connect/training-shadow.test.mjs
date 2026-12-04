import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateTrainingShadow as evaluate} from './training-shadow.mjs';
const code='PRT-DEADBEEF0001';
const started=Date.parse('2026-12-01T03:01:00Z');
const now=Date.parse('2026-12-02T03:00:00Z');
const access={authorized:true,adult:true,active:true,profileId:'profile-a'};
const activity={source:'pr_move',profileId:'profile-a',original_title:` sortie ${code.toLowerCase()} `,startedAtMs:started,
  endedAtMs:started+900000,deleted:false,exportApproved:true,interrupted:false,discipline:'inline_skate',
  measurement:'gps',validation:'verified_server',distance_m:5000,moving_time_ms:900000,duplicateState:'clear'};
const a={id:'synthetic-a',code,profileId:'profile-a',cycleMonth:'2026-12',kind:'individual_gps',
  measure:'distance_m',minimum:5000,active:true};
const run=(act={},who={},assignments=[a])=>evaluate({activity:{...activity,...act},access:{...access,...who},assignments,now});
test('same existing case-insensitive substring works for synthetics from both sources, never credits',()=>{
  for(const source of ['pr_move','strava'])
    assert.deepEqual(run({source,original_title:'ride-x'+code.toLowerCase()+'-late'}),{disposition:'eligible_shadow',assignmentId:a.id,credit:false});
});
test('no title, incorrect code, and code assigned to a different pupil do not count',()=>{
  for(const original_title of ['', 'PRT-BEEFDEAD0001'])
    assert.equal(run({original_title}).disposition,'no_assigned_code');
  assert.equal(run({}, {}, [{...a,profileId:'profile-b'}]).disposition,'no_assigned_code');
});
test('authorization, adult age and active access fail closed',()=>{
  for(const who of [{authorized:false},{adult:false},{active:false},{profileId:'profile-b'}])
    assert.equal(run({},who).disposition,'ineligible_identity');
});
test('accepts exact distance and time boundaries, rejects just below',()=>{
  assert.equal(run({distance_m:4999}).disposition,'below_minimum');
  const time = [{...a,measure:'moving_time_ms',minimum:900000}];
  assert.equal(run({}, {}, time).disposition,'eligible_shadow');
  assert.equal(run({moving_time_ms:899999}, {}, time).disposition,'below_minimum');
});
test('timezone cutoff, expired assignment and future timestamps',()=>{
  assert.equal(run({startedAtMs:started-120000}).disposition,'outside_window');
  assert.equal(run({}, {}, [{...a,active:false}]).disposition,'outside_window');
  assert.equal(run({startedAtMs:now,endedAtMs:now+2000}).disposition,'outside_window');
});
test('unverified, interrupted, manual, hidden and deleted do not count',()=>{
  for(const act of [{validation:'device_valid'},{measurement:'manual'},{interrupted:true},{exportApproved:false},{deleted:true},{discipline:'running'}])
    assert.equal(run(act).disposition,'unverified_evidence');
});
test('possible across-source duplicate and unknown status are quarantined',()=>{
  for(const duplicateState of ['overlap', 'already_claimed', undefined])
    assert.equal(run({duplicateState}).disposition,'duplicate_review');
});
test('video, multiple activities and Dúo are routed outside individual rules',()=>{
  for (const kind of ['video','multi','duo'])
    assert.equal(run({}, {}, [{...a,kind}]).disposition,'requires_other_evidence');
});
test('ambiguous titles cannot choose between two owned assignments',()=>{
  const other={...a,id:'b',code:'PRT-DEADBEEF0002'};
  assert.equal(run({original_title:code+' '+other.code}, {},[a,other]).disposition,'ambiguous');
});
test('an approved assignment cannot be counted again',()=> {
  assert.equal(run({}, {}, [{...a,alreadyApproved:true}]).disposition,'already_approved');
});
