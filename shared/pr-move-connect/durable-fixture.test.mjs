import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDurableFixture,possibleDuplicate} from './durable-fixture.mjs';

const now0 = Date.UTC(2026,11,4);
const metrics = {startedAtMs: now0,endedAtMs:now0+180000,distanceM:1200,
  activeMs:180000,movingMs:160000,mode:'outdoor',evidence:'device_unverified'};
const op = {op:'upsert',activityId:'ride',requestId:'req',baseRevision:0,activity:metrics};
function setup(t,filename=':memory:') {
  let now=now0, status={version:1,adult:true,eligible:true,untilMs:now+1000000};
  const authority={
    move: ticket => ({'fixture-token-a':'fixture-a','fixture-token-b':'fixture-b'})[ticket],
    schoolProof: (proof,state) => proof?.state === state ? proof.identity : null,
    schoolStatus: () => status,
  };
  const open=()=>openDurableFixture({mode:'fixture',filename,authority,clock:()=>now});
  const db=open();
  t.after(()=>db.close());
  const a='fixture-token-a', b='fixture-token-b';
  function bind(token=a, subject='synthetic-01', adult=true, instance=db) {
    const {state}=instance.begin(token);
    return instance.complete(token,state,{state,identity:{subject,adult}},true);
  }
  function eligible() {bind(); db.refreshSchool(a);}
  return {a,b,db,bind,eligible,open,advance:n=>now+=n,update:s=>status=s};
}

test('guard and authorization: no caller-supplied owner or access without verified fixture session',t=>{
  const {db,a}=setup(t);
  assert.throws(()=>openDurableFixture({mode:'production',filename:':memory:'}));
  assert.equal(db.begin('fixture-a').reason,'unauthenticated');
  assert.equal(db.activity(a,op).reason,'link_required');
  assert.equal(db.activity(a,{...op,owner:'fixture-b'}).reason,'invalid_shape');
});
test('binding requires separate state-bound adult proof and consent, owned and single-use',t=>{
  const {db,a,b,advance}=setup(t);
  let {state}=db.begin(a);
  const identity={subject:'one',adult:true};
  assert.equal(db.complete(a,state,{state,identity},false).reason,'authorization_required');
  assert.equal(db.complete(b,state,{state,identity},true).reason,'invalid_state');
  assert.equal(db.complete(a,state,{state:'different',identity},true).reason,'invalid_proof');
  assert.equal(db.complete(a,state,{state,identity:{...identity,adult:false}},true).reason,'invalid_proof');
  assert.equal(db.complete(a,state,{state,identity},true).outcome,'accepted');
  assert.equal(db.complete(a,state,{state,identity},true).reason,'invalid_state');
  ({state}=db.begin(a)); advance(300000);
  assert.equal(db.complete(a,state,{state,identity},true).reason,'invalid_state');
});
test('immutable unique identity; neither another account nor another subject can steal link',t=>{
  const {db,a,b,bind}=setup(t);
  assert.equal(bind().outcome,'accepted');
  assert.equal(bind(b).reason,'identity_conflict');
  assert.equal(bind(a,'synthetic-02').reason,'identity_conflict');
  db.revoke(a);
  assert.equal(bind(b).reason,'identity_conflict');
  assert.equal(bind().outcome,'accepted');
});
test('SCHOOL only from authority, adult and effective, short TTL and monotonic source assertions',t=>{
  const {db,a,bind,advance,update}=setup(t);
  bind();
  assert.equal(db.activity(a,op).reason,'school_required');
  assert.equal(db.refreshSchool(a).school,true);
  advance(300000);
  assert.equal(db.school(a),false);
  assert.equal(db.refreshSchool(a).school,false);
  update({version:2,adult:false,eligible:true,untilMs:now0+1000000});
  assert.equal(db.refreshSchool(a).school,false);
  update({version:2,adult:true,eligible:true,untilMs:now0+1000000});
  assert.equal(db.refreshSchool(a).reason,'school_conflict');
  update({version:3,adult:true,eligible:true,untilMs:now0+1000000});
  assert.equal(db.refreshSchool(a).school,true);
  update({version:4,adult:true,eligible:false,untilMs:now0+1000000});
  assert.equal(db.refreshSchool(a).school,false);
  update({version:3,adult:true,eligible:true,untilMs:now0+1000000});
  assert.equal(db.refreshSchool(a).reason,'school_conflict');
});
test('revocation stops writes and invalidates outstanding callbacks without deleting history',t=>{
  const {db,a,b,eligible}=setup(t);eligible();
  db.activity(a,op);
  const {state}=db.begin(a);
  db.revoke(a);
  assert.equal(db.school(a),false);
  assert.equal(db.activity(a,op).reason,'link_required');
  assert.equal(db.readHistory(a,'ride').state,'shadow_pending');
  assert.equal(db.readHistory(b,'ride'),null);
  assert.equal(db.complete(a,state,{state,identity:{subject:'synthetic-01',adult:true}},true).reason,'invalid_state');
});
test('bounded shadow metrics, no coordinates, same ID can exist once for each owner',t=>{
  const {db,a,b,bind,eligible}=setup(t);eligible();bind(b,'synthetic-02');db.refreshSchool(b);
  assert.equal(db.activity(a,{...op,activity:{...metrics,route:[]}}).reason,'invalid_activity');
  assert.equal(db.activity(a,{...op,activity:{...metrics,activeMs:9999999}}).reason,'invalid_activity');
  assert.equal(db.activity(a,op).credit,false);
  assert.equal(db.readHistory(b,'ride'),null);
  assert.equal(db.activity(b,op).revision,1);
});
test('replays, concurrent stale revision semantics and tombstones',t=>{
  const {db,a,eligible}=setup(t);eligible();
  assert.equal(db.activity(a,op).revision,1);
  assert.equal(db.activity(a,op).replay,true);
  assert.equal(db.activity(a,{...op,activityId:'other'}).reason,'idempotency_conflict');
  assert.equal(db.activity(a,{...op,requestId:'other-request'}).reason,'revision_conflict');
  const deletion={op:'delete',activityId:'ride',requestId:'del',baseRevision:1};
  assert.equal(db.activity(a,deletion).revision,2);
  assert.equal(db.activity(a,op).currentRevision,2);
  assert.equal(db.activity(a,{...op,requestId:'resurrect',baseRevision:2}).reason,'tombstone');
  db.activity(a,{...deletion,activityId:'late',requestId:'early-tombstone',baseRevision:0});
  assert.equal(db.activity(a,{...op,activityId:'late',requestId:'late-create'}).reason,'tombstone');
});
test('cross-source candidate never conflates other identities, sources or estimated indoor records',()=>{
  const x={subject:'synthetic-01',source:'strava',metrics};
  const y={subject:'synthetic-01',source:'pr_move',metrics:{...metrics,distanceM:1150}};
  assert.equal(possibleDuplicate(x,y),true);
  assert.equal(possibleDuplicate(x,{...y,subject:'different'}),false);
  assert.equal(possibleDuplicate(x,{...y,source:'strava'}),false);
  assert.equal(possibleDuplicate(x,{...y,metrics:{...metrics,mode:'indoor',evidence:'estimated'}}),false);
  assert.equal(possibleDuplicate(x,{...y,metrics:{...metrics,distanceM:3000}}),false);
});
test('independent file handles persist links, SCHOOL, activity and replay across reopen',t=>{
  const dir=mkdtempSync(join(tmpdir(),'pr-move-connect-'));
  // Remove only this freshly created synthetic fixture after its handles have closed.
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const filename=join(dir,'connect.fixture.sqlite');
  const {a,db,open,eligible}=setup(t,filename);eligible();
  assert.equal(db.activity(a,op).revision,1);
  let other=open();
  try {
    assert.equal(other.school(a),true);
    assert.equal(other.activity(a,op).replay,true);
    assert.equal(other.activity(a,{...op,requestId:'stale'}).reason,'revision_conflict');
    other.activity(a,{op:'delete',activityId:'ride',requestId:'del',baseRevision:1});
    other.revoke(a);
  } finally { other.close(); }
  other=open();
  try {
    assert.equal(other.readHistory(a,'ride').state,'deleted');
    assert.equal(other.school(a),false);
    assert.equal(other.activity(a,op).reason,'link_required');
  } finally { other.close(); }
});
