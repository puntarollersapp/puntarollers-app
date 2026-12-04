import test from 'node:test';
import assert from 'node:assert/strict';
import {createShadowLedger} from './shadow.mjs';

const a={ownerId:'actor-A'}, b={ownerId:'actor-B'};
const metrics={startedAtMs:Date.UTC(2026,11,4,10),endedAtMs:Date.UTC(2026,11,4,11),
 distanceM:6000,activeMs:3000000,movingMs:2800000,mode:'outdoor',evidence:'device_unverified'};
const up=(x={})=>({op:'upsert',activityId:'one',requestId:'req1',baseRevision:0,activity:{...metrics},...x});
const del=(x={})=>({op:'delete',activityId:'one',requestId:'req2',baseRevision:1,...x});
const fixture=()=>createShadowLedger({mode:'fixture'});
test('requires fixture mode and forbids production',()=>{
 assert.throws(()=>createShadowLedger());
 const old=process.env.NODE_ENV;try{process.env.NODE_ENV='production';assert.throws(fixture);}
 finally{if(old===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=old;}
});
test('always shadow, never credits',()=>{
 const l=fixture();assert.deepEqual(l.apply(a,up()),{outcome:'accepted',source:'pr_move',activityId:'one',revision:1,state:'shadow_pending',credit:false,replay:false,currentRevision:1});
});
test('reject missing actor, body ownership and coordinates',()=>{
 const l=fixture();assert.equal(l.apply(null,up()).reason,'actor_required');
 assert.equal(l.apply(a,up({ownerId:b.ownerId})).reason,'invalid_shape');
 assert.equal(l.apply(a,up({activity:{...metrics,coordinates:[]}})).reason,'invalid_activity');
});
test('activities and replays are isolated per owner',()=>{
 const l=fixture();l.apply(a,up());assert.equal(l.readFixture(b,'one'),null);
 assert.equal(l.apply(b,del()).reason,'revision_conflict');
 assert.equal(l.apply(b,up({activity:{...metrics,distanceM:1}})).replay,false);
 assert.equal(l.readFixture(a,'one').activity.distanceM,6000);
});
test('bounds and unverified indoor evidence',()=>{
 const l=fixture();
 for(const bad of [{startedAtMs:metrics.endedAtMs},{endedAtMs:metrics.startedAtMs+86400001},
  {distanceM:-1},{distanceM:0.1},{distanceM:1000001},{distanceM:Infinity},
  {movingMs:metrics.activeMs+1},{activeMs:3600001},{mode:'indoor'},{evidence:'verified'}]){
  assert.equal(l.apply(a,up({activity:{...metrics,...bad}})).reason,'invalid_activity');
 }
 assert.equal(l.apply(a,up({activity:{...metrics,mode:'indoor',evidence:'estimated'}})).credit,false);
});
test('exact repeats are idempotent; changed body conflicts',()=>{
 const l=fixture();l.apply(a,up());
 assert.equal(l.apply(a,up({activity:Object.fromEntries(Object.entries(metrics).reverse())})).replay,true);
 assert.equal(l.apply(a,up({activity:{...metrics,distanceM:1}})).reason,'idempotency_conflict');
 assert.equal(l.readFixture(a,'one').revision,1);
});
test('revision guard and detached read',()=>{
 const l=fixture();l.apply(a,up());
 assert.equal(l.apply(a,up({requestId:'edit'})).reason,'revision_conflict');
 assert.equal(l.apply(a,up({requestId:'edit',baseRevision:1})).revision,2);
 l.readFixture(a,'one').activity.distanceM=1;assert.equal(l.readFixture(a,'one').activity.distanceM,6000);
});
test('tombstone cannot be resurrected, including by an old retry',()=>{
 const l=fixture();l.apply(a,up());assert.equal(l.apply(a,del()).state,'deleted');
 assert.equal(l.apply(a,del()).replay,true);assert.equal(l.apply(a,up()).currentRevision,2);
 assert.equal(l.apply(a,up({requestId:'stale'})).reason,'tombstone');
 assert.equal(l.apply(a,up({requestId:'new',baseRevision:2})).reason,'tombstone');
 assert.equal(l.readFixture(a,'one').activity,null);
});
test('a tombstone first blocks a late create',()=>{
 const l=fixture();assert.equal(l.apply(a,del({baseRevision:0})).state,'deleted');
 assert.equal(l.apply(a,up()).reason,'tombstone');
});
