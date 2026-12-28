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

test('preloads exactly the next full video and next metadata while keeping previous buffer',async()=>{
 const {clipWarmRole,clipViewportIndex}=await import('../src/lib/rclipDiscovery.js')
 assert.deepEqual(Array.from({length:8},(_,i)=>clipWarmRole(i,3)),['none','none','previous','active','next','lookahead','none','none'])
 assert.equal(clipWarmRole(4,3,{saveData:true}),'lookahead')
 assert.equal(clipWarmRole(5,3,{saveData:true}),'none')
 assert.equal(clipWarmRole(4,3,{effectiveType:'2g'}),'lookahead')
 assert.equal(clipViewportIndex(370,700,10),1)
 assert.equal(clipViewportIndex(0,700,10),0)
 assert.equal(clipViewportIndex(90000,700,10),9)
})
test('the prefetched video remains the same DOM element across activation and never plays in background',async()=>{
 const {readFileSync}=await import('node:fs')
 const code=readFileSync(new URL('../src/components/RollerClipsPreview.jsx',import.meta.url),'utf8')
 assert.match(code,/warm&&play.src\?<video/)
 assert.match(code,/preload=\{role==='lookahead'\|\|role==='previous'\?'metadata':'auto'\}/)
 assert.match(code,/autoPlay=\{active\} muted=\{!active\|\|!sound\}/)
 assert.match(code,/\[warm,clip.media_path,retry,shared\]/)
 assert.match(code,/if\(!activeRef.current\)\{event.currentTarget.pause\(\);return\}/)
 assert.match(code,/requestAnimationFrame\(\(\)=>\{/)
 assert.match(code,/const ClipSlide=memo/)
 assert.match(code,/prior.pause\(\);prior.removeAttribute\('src'\);prior.load\(\)/)
})
