import test from 'node:test'
import assert from 'node:assert/strict'
import {backupManifestDigest,pngReceipt,readOriginalPng,validateMetadata,
 validateReceipt,verifyBackupPair,verifyOriginals} from '../src/pages/pr-go-backup-verify.mjs'

const data=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jQ1sAAAAASUVORK5CYII=','base64')
const file=id=>new File([data],id+'.png',{type:'image/png'})
const base=()=>{
 const ids=[...Array.from({length:50},(_,i)=>'IT-'+String(i+1).padStart(3,'0')),...Array.from({length:17},(_,i)=>'STORE-2027-'+String(i+1).padStart(3,'0'))]
 const rows=ids.map(id=>({id,kind:id.startsWith('IT-')?'item':'product',revision:2,entry:{id,status:'draft'}}))
 const manifest=rows.flatMap(r=>[{id:r.id,slot:'front',filename:r.id+'.png',revision:2,storageKey:null},
   ...(r.kind==='item'?[{id:r.id,slot:'reference',filename:r.id+'-reference.png',revision:2,storageKey:null}]:[])])
 const universalBack={id:'PR-ITEMS-BACK',revision:2,imageKey:null}
 manifest.push({id:universalBack.id,slot:'front',filename:'PR-ITEMS-BACK.png',revision:2,storageKey:null})
 for(const id of ids.slice(0,2)){
  const key='catalog/'+id+'/art-test.png'
  rows.find(r=>r.id===id).entry.imageKey=key
  manifest.find(m=>m.filename===id+'.png').storageKey=key
 }
 return {format:'prgo-catalog-backup-v1',environment:'staging',rows,manifest,universalBack}
}
async function makeReceipt(metadata, originals, failed=[]){
 return {format:'prgo-originals-receipt-v2',manifestSha256:await backupManifestDigest(metadata.manifest),
  files:await Promise.all(originals.map(f=>pngReceipt(f,f.name))),failed}
}

test('rejects stale revision, mismatched slot, altered key, missing or unexpected manifest entries',()=>{
 for(const change of [
  b=>b.manifest[0].revision++,
  b=>b.manifest[0].slot='reference',
  b=>b.manifest[0].storageKey='catalog/IT-001/art-other.png',
  b=>b.manifest.pop(),
  b=>b.manifest.push({id:'CAMPAIGN-11111111-1111-1111-1111-111111111111',slot:'front',filename:'CAMPAIGN-11111111-1111-1111-1111-111111111111.png',revision:2,storageKey:null}),
  b=>{const m=b.manifest[0];m.storageKey='https://example.invalid/image.png';b.rows[0].entry.imageKey=m.storageKey},
 ]){const metadata=base();change(metadata);assert.throws(()=>validateMetadata(metadata),/manifiesto|Manifiesto|Referencia/)}
 assert.equal(validateMetadata(base()).originals,2)
})
test('same inventory verifies; another image revision does not, even when bytes are identical',async()=>{
 const metadata=validateMetadata(base()), originals=[file('IT-001'),file('IT-002')]
 const receipt=await makeReceipt(metadata,originals)
 assert.equal(await backupManifestDigest([...metadata.manifest].reverse()),receipt.manifestSha256)
 const report=await verifyOriginals(receipt,originals)
 assert.equal((await verifyBackupPair(metadata,receipt,report)).status,'verified')
 const updated=base()
 updated.rows[0].revision++
 updated.manifest.filter(m=>m.id==='IT-001').forEach(m=>m.revision++)
 assert.equal((await verifyBackupPair(validateMetadata(updated),receipt,report)).status,'mismatch')
 assert.equal((await verifyBackupPair(null,receipt,report)).status,'no_metadata')
})
test('a partial download never passes even if all files listed in its receipt match',async()=>{
 const metadata=validateMetadata(base()), originals=[file('IT-001')]
 const receipt=await makeReceipt(metadata,originals,['IT-002.png · download failed'])
 const report=await verifyOriginals(receipt,originals)
 assert.equal(report.results[0].status,'ok')
 const pair=await verifyBackupPair(metadata,receipt,report)
 assert.equal(pair.status,'incomplete')
 assert.deepEqual(pair.missing,['IT-002.png'])
})
test('changed bytes, duplicates and legacy receipts cannot certify a complete backup',async()=>{
 const metadata=validateMetadata(base()), originals=[file('IT-001'),file('IT-002')]
 const receipt=await makeReceipt(metadata,originals)
 const altered=Buffer.from(data);altered[altered.length-1]^=1
 const report=await verifyOriginals(receipt,[originals[0],originals[0],new File([altered],originals[1].name)])
 assert.deepEqual(report.results.map(x=>x.status),['duplicate','changed'])
 assert.equal((await verifyBackupPair(metadata,receipt,report)).status,'incomplete')
 assert.equal((await verifyBackupPair(metadata,{...receipt,format:'prgo-originals-receipt-v1'},report)).status,'legacy')
 assert.throws(()=>validateReceipt({...receipt,manifestSha256:'bad'}))
})
test('empty inventory does not claim that any image was verified',async()=>{
 const payload=base()
 for(const r of payload.rows)delete r.entry.imageKey
 for(const f of payload.manifest)f.storageKey=null
 const m=validateMetadata(payload),receipt=await makeReceipt(m,[])
 assert.equal((await verifyBackupPair(m,receipt,await verifyOriginals(receipt,[]))).status,'no_assets')
})
test('reads a valid PNG and cancels a stream that exceeds the limit without a length header',async()=>{
 assert.equal((await readOriginalPng(new Response(data))).size,data.length)
 await assert.rejects(readOriginalPng(new Response('not a png')),/PNG válido/)
 await assert.rejects(readOriginalPng(new Response(null,{headers:{'Content-Length':String(20*1024*1024+1)}})),/20 MiB/)
 let cancelled=false, chunks=0
 const rs=new ReadableStream({pull(controller){chunks++;controller.enqueue(new Uint8Array(1024*1024))},cancel(){cancelled=true}})
 await assert.rejects(readOriginalPng(new Response(rs)),/20 MiB/)
 assert.equal(cancelled,true)
 assert.ok(chunks<=22)
})
