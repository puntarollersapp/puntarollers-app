import {test} from 'node:test'
import assert from 'node:assert/strict'
import {circleEntries} from '../src/components/community/communityEditionEntries.js'
const albums=[{id:'album',created_at:'2026-12-23'}]
const posts=[{id:'friend',visibility:'friends',created_at:'2026-12-25'},{id:'members',visibility:'members',created_at:'2026-12-26'},{id:'pending-tag',visibility:'members',my_pending_tag:true,created_at:'2026-12-24'}]
const ids=entries=>entries.map(e=>e.item.id)
test('2027 activity keeps authorized circle and pending tags exactly as classic',()=>{
 assert.deepEqual(ids(circleEntries(albums,posts,'feed',true)),['friend','pending-tag','album'])
 assert.deepEqual(ids(circleEntries(albums,posts,'feed',false)),['friend','pending-tag','album'])
 assert.deepEqual(ids(circleEntries(albums,posts,'legacy',false)),['album','friend','pending-tag'])
})
test('filters narrow but never expand server-returned community entries',()=>{
 assert.deepEqual(ids(circleEntries(albums,posts,'feed',true,'post')),['friend','pending-tag'])
 assert.deepEqual(ids(circleEntries(albums,posts,'feed',true,'album')),['album'])
 assert.deepEqual(ids(circleEntries(albums,posts,'feed',true,'unknown')),['friend','pending-tag','album'])
 assert.deepEqual(ids(circleEntries(albums,posts,'albums',true,'post')),['album'])
 assert.deepEqual(ids(circleEntries(albums,posts,'feed',false,'post')),['friend','pending-tag','album'])
 assert.deepEqual(circleEntries([],[],'feed',true,'album'),[])
})
