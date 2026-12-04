import test from 'node:test';
import assert from 'node:assert/strict';
import {openServerIngestionFixture} from './server-ingestion.mjs';
import {evaluateTrainingShadow} from './training-shadow.mjs';

const title='Rolleada PRT-0123456789AB de prueba';
const member={moveId:'move-fixture-a',schoolId:'school-fixture-a',linkId:'link-fixture-a',epoch:'one',
  active:true,adult:true,school:true,activitiesConsent:true};
const row={user_id:member.moveId,client_id:'workout-a',version:1,deleted_at:null,name:title,kind:'ruta',modality:'urbano',
  mode:'outdoor',started_at:'2026-12-04T14:00:00.000Z',ended_at:'2026-12-04T14:22:00.000Z',
  distance_m:5000,duration_s:1100,moving_s:1057};
const input={activityId:'workout-a',requestId:'message-a'};
const assign={id:'assigned-a',profileId:member.schoolId,code:'PRT-0123456789AB',cycleMonth:'2026-12',
  kind:'individual_gps',measure:'distance_m',minimum:5000,active:true};
const access={profileId:member.schoolId,authorized:true,adult:true,active:true};
function fixture(t){
  const ledger=openServerIngestionFixture({mode:'fixture',filename:':memory:',
    authorize:async ctx=>ctx==='S2S-fixture-only'?member:null,
    readActivity:async ({moveId,activityId})=>moveId===member.moveId&&activityId===row.client_id?row:null});
  t.after(()=>ledger.close());
  return ledger;
}
function event(ledger){
  const {activity}=ledger.inspectFixture(member.moveId,row.client_id);
  return {profileId:member.schoolId,source:'pr_move',original_title:activity.title,
    distance_m:Math.round(activity.distanceM), moving_time_ms:activity.movingSeconds*1000,
    startedAtMs:Date.parse(activity.startedAt),endedAtMs:Date.parse(activity.endedAt),
    exportApproved:true,discipline:'inline_skate',measurement:'gps',interrupted:false,
    validation:activity.validation,duplicateState:'clear'};
}
const now=Date.parse('2026-12-04T14:30:00.000Z');
test('server import preserves the Training title but does not raise device metrics to verified evidence',async t=>{
  const ledger=fixture(t);
  assert.equal((await ledger.ingest('S2S-fixture-only',input)).credit,false);
  const activity=event(ledger);
  assert.equal(activity.original_title,title);
  assert.deepEqual(evaluateTrainingShadow({activity,access,assignments:[assign],now}),{disposition:'unverified_evidence',credit:false});
});
test('reviewed duplicate of a matching Strava record cannot produce any credit',async t=>{
  const ledger=fixture(t);
  await ledger.ingest('S2S-fixture-only',input);
  // Synthetic positive validation here is injected to check the downstream boundary only.
  const activity={...event(ledger),validation:'verified_server',duplicateState:'overlap'};
  assert.deepEqual(evaluateTrainingShadow({activity,access,assignments:[assign],now}),{disposition:'duplicate_review',credit:false});
  assert.deepEqual(evaluateTrainingShadow({activity:{...activity,source:'strava',duplicateState:'clear'},access,assignments:[assign],now}),
    {disposition:'eligible_shadow',assignmentId:assign.id,credit:false});
});
