import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mergeClipPages, closestClipIndex, titleFromFilename, clipUuidFromDigest } from '../src/lib/rclipDiscovery.js'
import { centerNoticeTarget } from '../src/lib/prNoticeCenter2027.js'
test('pages append without duplicate slides or reordering active clips',()=>assert.deepEqual(mergeClipPages([{id:'a'},{id:'b'}],[{id:'b'},{id:'c'},{id:'c'}]).map(x=>x.id),['a','b','c']))
test('swipe selects nearest snap',()=>assert.equal(closestClipIndex([{offsetTop:10},{offsetTop:710},{offsetTop:1410}],690,10),1))
test('batch titles are derived from file names, and stable upload ID is valid',()=>{
 assert.equal(titleFromFilename('Día_de_pista.mp4'),'Día de pista')
 assert.equal(clipUuidFromDigest(new Uint8Array(32)), '00000000-0000-4000-8000-000000000000')
})
test('featured notifications deep link to the clip',()=>assert.equal(centerNoticeTarget({source:'social',entity_type:'rclip',entity_id:'abc'},()=>'/'),' /app/actividad?rclips=1&clip=abc'.trim()))
