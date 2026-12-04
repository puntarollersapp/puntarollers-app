import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openServerIngestionFixture, SOURCE_COLUMNS } from './server-ingestion.mjs';

const started='2026-12-04T14:00:00.000Z';
const ended='2026-12-04T14:22:00.000Z';
const originalName='  Vuelta por la rambla • PR-A7B9  ';
const member={ moveId:'move-fixture-a',schoolId:'school-fixture-a',linkId:'link-fixture-a',epoch:'one',
  active:true,adult:true,school:true,activitiesConsent:true };
const reference=(requestId='message-a', activityId='activity-a')=>({ activityId, requestId });
const activity=(override={})=>({ user_id:member.moveId,client_id:'activity-a',version:1,deleted_at:null,
  name:originalName,kind:'ruta',modality:'urbano',mode:'outdoor',
  started_at:started,ended_at:ended,distance_m:1750.1,duration_s:1100,moving_s:1057,
  data:{ route:[[1,1],[2,2]], photos:['fixture-file'], notes:'private memo', weight:58 },
  avatar_path:'fixture-avatar',...override });
function setup(t,filename=':memory:') {
  let role=member, next=activity(), failAfterRead=false, hit=0;
  const open=()=>openServerIngestionFixture({ mode:'fixture', filename,
    authorize: async ctx => ctx === 'trusted-server-fixture' ? role : null,
    readActivity: async (keys, columns) => {
      assert.equal(columns,SOURCE_COLUMNS);
      assert.ok(columns.includes('name'));
      assert.ok(!columns.includes('data'));
      hit++;
      assert.deepEqual(keys,{moveId:member.moveId,activityId:next?.client_id ?? 'activity-a'});
      if(failAfterRead) role={...role,epoch:'two'};
      return next;
    },
  });
  const ledger=open();
  t.after(()=>ledger.close());
  return {open,ledger, ingest:(input=reference())=>ledger.ingest('trusted-server-fixture',input),
    setRole:r=>role=r, setRow:r=>next=r, revokeRace:()=>failAfterRead=true, hits:()=>hit};
}

test('requires server authorization, present SCHOOL/adult and separate transfer consent, fails before read', async t=>{
  const s=setup(t);
  assert.equal((await s.ledger.ingest('unknown',reference())).reason,'not_authorized');
  for(const field of ['active','adult','school','activitiesConsent']){
    s.setRole({...member,[field]:false});
    assert.equal((await s.ingest()).reason,'not_authorized');
  }
  s.setRole(member);
  assert.equal((await s.ingest({...reference(), userId:member.moveId})).reason,'invalid_request');
  assert.equal(s.hits(),0);
});
test('re-checks authorization epoch after source await before writing',async t=>{
  const s=setup(t);s.revokeRace();
  assert.equal((await s.ingest()).reason,'authorization_changed');
  assert.equal(s.ledger.inspectFixture(member.moveId,'activity-a'),null);
});
test('preserves original title; only flat allowed columns, never raw location or extras',async t=>{
  const s=setup(t);
  assert.equal((await s.ingest()).credit,false);
  assert.deepEqual(s.ledger.inspectFixture(member.moveId,'activity-a'),{revision:1,state:'shadow_pending',activity:{
    title:originalName,kind:'ruta',modality:'urbano',mode:'outdoor',startedAt:started,endedAt:ended,
    distanceM:1750.1,activeSeconds:1100,movingSeconds:1057,validation:'device_unverified',
  }});
  assert.equal(s.ledger.inspectFixture('another-school-or-account','activity-a'),null);
});
test('fails closed for missing row, wrong owner, unusable revision or contradictory metrics',async t=>{
  const s=setup(t);
  s.setRow(null); assert.equal((await s.ingest()).reason,'activity_not_found');
  s.setRow(activity({user_id:'other'})); assert.equal((await s.ingest()).reason,'source_identity_mismatch');
  s.setRow(activity({version:undefined})); assert.equal((await s.ingest()).reason,'source_revision_required');
  s.setRow(activity({duration_s:3000})); assert.equal((await s.ingest()).reason,'invalid_source_activity');
  s.setRow(activity({deleted_at:'someday'})); assert.equal((await s.ingest()).reason,'invalid_tombstone');
});
test('exact retried or duplicate event stays one row; old or contradictory revisions fail closed',async t=>{
  const s=setup(t);
  assert.equal((await s.ingest()).replay,false);
  assert.equal((await s.ingest()).replay,true);
  assert.equal((await s.ingest(reference('message-b'))).replay,true);
  s.setRow(activity({name:'different same revision'}));
  assert.equal((await s.ingest()).reason,'idempotency_conflict');
  assert.equal((await s.ingest(reference('message-c'))).reason,'revision_conflict');
  s.setRow(activity({version:2,name:'edited'}));
  assert.equal((await s.ingest(reference('message-c'))).revision,2);
  s.setRow(activity());
  assert.equal((await s.ingest(reference('message-d'))).reason,'stale_revision');
  assert.equal((await s.ingest()).currentRevision,2);
  s.setRole({...member,schoolId:'someone-else'});
  assert.equal((await s.ingest(reference('message-e'))).reason,'link_identity_conflict');
});
test('tombstone arrives before first upsert, erases projection and prevents old or later recreation',async t=>{
  const s=setup(t);
  s.setRow(activity({version:3,deleted_at:ended}));
  assert.equal((await s.ingest()).state,'deleted');
  assert.equal(s.ledger.inspectFixture(member.moveId,'activity-a').activity,null);
  s.setRow(activity({version:2}));
  assert.equal((await s.ingest(reference('late-v2'))).reason,'stale_revision');
  s.setRow(activity({version:4}));
  assert.equal((await s.ingest(reference('later-v4'))).reason,'tombstone');
});
test('adapter failure response never includes private content or exception details',async t=>{
  const ledger=openServerIngestionFixture({mode:'fixture',filename:':memory:',
    authorize: async context => {
      if(context==='auth-error') throw Error(originalName);
      return member;
    },
    readActivity: async ()=>{ throw Error(originalName); },
  });
  t.after(()=>ledger.close());
  assert.deepEqual(await ledger.ingest('auth-error',reference()),{outcome:'rejected',reason:'authorization_unavailable'});
  assert.deepEqual(await ledger.ingest('trusted-server-fixture',reference()),{outcome:'rejected',reason:'source_unavailable'});
});
test('persists projection and receipt, then tombstone, through independent SQLite handles',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'pr-move-intake-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const s=setup(t,join(dir,'intake.fixture.sqlite'));
  await s.ingest();
  const second=s.open();
  try {
    assert.equal((await second.ingest('trusted-server-fixture',reference())).replay,true);
    assert.equal(second.inspectFixture(member.moveId,'activity-a').activity.title,originalName);
    s.setRow(activity({version:3,deleted_at:ended}));
    assert.equal((await second.ingest('trusted-server-fixture',reference('erase'))).state,'deleted');
  } finally { second.close(); }
  const third=s.open();
  try {
    assert.equal(third.inspectFixture(member.moveId,'activity-a').activity,null);
    assert.equal(third.inspectFixture(member.moveId,'activity-a').revision,3);
  } finally { third.close(); }
});
