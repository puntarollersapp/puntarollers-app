import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { PUBLISHED_ART, FIRST_BATCH, SECOND_BATCH, THIRD_BATCH, FOURTH_BATCH, frontFor, officialBack, albumSlots, visualRarity } from '../src/lib/prCollectiblesArt.js'
import { PR_COLLECTIBLES_CATALOG } from '../src/lib/prCollectiblesCatalog.js'
assert.equal(FIRST_BATCH.length,10)
assert.equal(SECOND_BATCH.length,10)
assert.equal(THIRD_BATCH.length,10)
assert.equal(FOURTH_BATCH.length,10)
assert.equal(PUBLISHED_ART.length,40)
assert.equal(new Set(PUBLISHED_ART).size,40)
assert.equal(PR_COLLECTIBLES_CATALOG.length,50)
const hashes=new Set()
for (const code of [...PUBLISHED_ART,'PR-BACK']) {
 const card=code==='PR-BACK'?officialBack:frontFor(code)
 assert(card,code)
 const file=readFileSync(new URL('../public'+card.split('?')[0],import.meta.url))
 assert.equal(file.subarray(0,8).toString('hex'),'89504e470d0a1a0a',code+' PNG')
 assert.equal(file.toString('ascii',12,16),'IHDR',code+' IHDR')
 const w=file.readUInt32BE(16),h=file.readUInt32BE(20)
 assert(w>=500&&h>=700&&Math.abs(w/h-5/7)<.025,code+' aspect ratio '+w+'x'+h)
 const hash=createHash('sha256').update(file).digest('hex')
 assert(!hashes.has(hash),code+' duplicate image')
 hashes.add(hash)
 if(code!=='PR-BACK')assert(PR_COLLECTIBLES_CATALOG.some(c=>c.code===code),code)
 console.log(code+' '+w+'x'+h)
}
console.log('PR Collectibles: 40 distinct PNG fronts and universal back verified')

// Even in a mixed collection, unpublished and locked positions never disappear or move.
const allNumbers=Array.from({length:50},(_,i)=>i+1)
const slots=PR_COLLECTIBLES_CATALOG.map(c=>({...c,category:visualRarity(c),upcoming:!frontFor(c.code),locked:true})).reverse()
assert.deepEqual(albumSlots(slots).map(c=>c.number),allNumbers)
assert.deepEqual(albumSlots(slots.map(c=>({...c,locked:false}))).map(c=>c.number),allNumbers)
assert.equal(albumSlots(slots).filter(c=>c.upcoming).length,10)
for(const category of ['plata','holo','oro','ruby','diamond','navidad']){
 assert.deepEqual(albumSlots(slots,category).map(c=>c.number),slots.filter(c=>c.category===category).map(c=>c.number).sort((a,b)=>a-b))
}
console.log('PR Collectibles: all 50 numbered album slots and rarity filters verified')
