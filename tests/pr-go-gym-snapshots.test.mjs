import test from 'node:test'
import assert from 'node:assert/strict'
import { gymSnapshots, gymSnapshotMembership } from '../src/pages/pr-go-gym-snapshots.mjs'
const beta = {namespace:'test-beta-20261129',snapshot_exists:true,revision:501,players:2,unassigned:0,
  updated_at:'2026-11-30T04:38:05.225294+00:00',gym_counts:{blue:1,green:0,pink:1}}
const mobile = {namespace:'test-mobile-outings-20261130',snapshot_exists:true,revision:26,players:2,unassigned:0,
  updated_at:'2026-12-01T22:10:13.207737+00:00',gym_counts:{blue:1,green:1,pink:0}}
test('keeps the two environments, revisions and GREEN counts separate',()=>{
  const [b,m]=gymSnapshots({...beta,gym_snapshots:{[beta.namespace]:beta,[mobile.namespace]:mobile}})
  assert.equal(b.revision,501)
  assert.equal(m.revision,26)
  assert.equal(b.gymCounts.green,0)
  assert.equal(m.gymCounts.green,1)
  assert.notEqual(b.updatedAt,m.updatedAt)
  assert.equal(gymSnapshotMembership(b,'green').leader,'not_in_gym_snapshot')
  assert.equal(gymSnapshotMembership(m,'green').leader,'identity_unavailable')
})
test('legacy responses never misattribute the beta to mobile',()=>{
  const [b,m]=gymSnapshots(beta)
  assert.equal(b.gymCounts.blue,1)
  assert.equal(m.available,false)
  assert.equal(gymSnapshotMembership(m,'blue').members,null)
})
test('total members are never used as a student count or personal verification',()=>{
  const [b]=gymSnapshots(beta)
  assert.deepEqual(gymSnapshotMembership(b,'pink'),{members:1,students:null,leader:'identity_unavailable'})
  assert.deepEqual(gymSnapshotMembership(b,'green'),{members:0,students:0,leader:'not_in_gym_snapshot'})
})
test('missing, malformed or wrong-source results are unavailable, not zero',()=>{
  const [b,m]=gymSnapshots({...beta,gym_snapshots:{[beta.namespace]:mobile,[mobile.namespace]:{...mobile,updated_at:'bad',gym_counts:{green:'0',blue:-1}}}})
  assert.equal(b.available,false)
  assert.equal(m.updatedAt,null)
  assert.equal(m.gymCounts.green,null)
  assert.equal(m.gymCounts.blue,null)
  assert.equal(gymSnapshotMembership(null,'green').leader,'snapshot_unavailable')
})
