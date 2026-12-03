const MAX=20*1024*1024
const pattern=/^(IT-(00[1-9]|0[1-4]\d|050)(-reference)?|PR-ITEMS-BACK|STORE-2027-(00[1-9]|01[0-7])|CAMPAIGN-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.png$/
export const pngSignature=b=>b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v)
export async function digest(blob){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')}
export async function pngReceipt(blob,filename){
 if(!pattern.test(filename)||blob.size<45||blob.size>MAX||!pngSignature(new Uint8Array(await blob.slice(0,8).arrayBuffer())))throw Error('PNG o nombre inválido: '+filename)
 return {filename,bytes:blob.size,sha256:await digest(blob)}
}
const isRevision = value => Number.isSafeInteger(value) && value >= 0
const isHash = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value)
const campaignId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const storageKey = value => value === undefined || value === null || value === '' ? null : value

// Fingerprint the linked entries only. No signed URLs, keys or coordinates appear in the receipt.
export function backupManifestDigest(manifest) {
 const links = manifest.filter(entry => typeof entry.storageKey === 'string' && entry.storageKey.length > 0).map(entry => [
  entry.filename, entry.id, entry.slot, entry.revision, entry.storageKey,
 ]).sort((a,b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)
 return digest(new Blob([JSON.stringify(links)]))
}

export function validateReceipt(r){
 if(!['prgo-originals-receipt-v1','prgo-originals-receipt-v2'].includes(r?.format)||
  (r.format==='prgo-originals-receipt-v2'&&!isHash(r.manifestSha256))||
  !Array.isArray(r.files)||r.files.length>618||!Array.isArray(r.failed)||r.failed.length>618||
  r.failed.some(e=>typeof e!=='string'))throw Error('Inventario de originales inválido.')
 const seen=new Set()
 for(const f of r.files){
  if(!f||typeof f.filename!=='string'||!pattern.test(f.filename)||seen.has(f.filename)||!Number.isSafeInteger(f.bytes)||
   f.bytes<45||f.bytes>MAX||!isHash(f.sha256))throw Error('Registro de archivo inválido.')
  seen.add(f.filename)
 }
 return r.files
}

export async function verifyOriginals(receipt,files,onProgress=()=>{}){
 const expected=validateReceipt(receipt),byName=new Map(),duplicate=new Set()
 const expectedNames=new Set(expected.map(e=>e.filename))
 for(const f of files){if(byName.has(f.name))duplicate.add(f.name);else byName.set(f.name,f)}
 const results=[]
 for(const e of expected){let status='missing';const file=byName.get(e.filename)
  if(duplicate.has(e.filename))status='duplicate'
  else if(file){try{const actual=await pngReceipt(file,e.filename);status=actual.bytes===e.bytes&&actual.sha256===e.sha256?'ok':'changed'}catch{status='invalid'}}
  results.push({filename:e.filename,status});onProgress(results.length,expected.length)
 }
 return {results,extra:[...byName.keys()].filter(n=>!expectedNames.has(n)&&n!=='PR-GO-originales-recibo.json')}
}

export function validateMetadata(b){
 if(b?.format!=='prgo-catalog-backup-v1'||b.environment!=='staging'||!Array.isArray(b.rows)||
  b.rows.length!==67||b.universalBack?.id!=='PR-ITEMS-BACK'||!isRevision(b.universalBack.revision)||
  !Array.isArray(b.manifest)||b.manifest.length>618||
  (b.campaignPlans!==undefined&&!Array.isArray(b.campaignPlans)))throw Error('Formato de respaldo incompatible.')
 const ids=new Set([...Array.from({length:50},(_,i)=>'IT-'+String(i+1).padStart(3,'0')),
  ...Array.from({length:17},(_,i)=>'STORE-2027-'+String(i+1).padStart(3,'0'))])
 const seen=new Set(), expected=new Map()
 function expect(id,slot,revision,keyValue){
  const filename=id+(slot==='reference'?'-reference':'')+'.png', key=storageKey(keyValue)
  const storageId=id==='PR-ITEMS-BACK'?'universal':id
  if(!pattern.test(filename)||expected.has(filename)||!isRevision(revision)||
   (key!==null&&(typeof key!=='string'||!key.startsWith('catalog/'+storageId+'/')||
    !/^[A-Za-z0-9_-]+\.png$/.test(key.slice(('catalog/'+storageId+'/').length)))))throw Error('Referencia de respaldo inválida.')
  expected.set(filename,{id,slot,filename,revision,storageKey:key})
 }
 for(const r of b.rows){
  if(!r||!ids.has(r.id)||seen.has(r.id)||r.entry?.id!==r.id||
   r.kind!==(r.id.startsWith('IT-')?'item':'product')||r.entry.status!=='draft'||!isRevision(r.revision))throw Error('Registro oficial inválido.')
  seen.add(r.id)
  expect(r.id,'front',r.revision,r.entry.imageKey)
  if(r.kind==='item')expect(r.id,'reference',r.revision,r.entry.referenceImageKey)
 }
 expect('PR-ITEMS-BACK','front',b.universalBack.revision,b.universalBack.imageKey)
 const plans=b.campaignPlans??[]
 for(const plan of plans){
  if(!plan||typeof plan.id!=='string'||!campaignId.test(plan.id))throw Error('Plan de respaldo inválido.')
  expect('CAMPAIGN-'+plan.id,'front',plan.revision,plan.banner_key)
 }
 const names=new Set()
 for(const item of b.manifest){
  const match=expected.get(item?.filename)
  if(!match||names.has(item.filename)||match.id!==item.id||match.slot!==item.slot||
   match.revision!==item.revision||match.storageKey!==storageKey(item.storageKey))throw Error('El manifiesto no coincide con las fichas del respaldo.')
  names.add(item.filename)
 }
 if(names.size!==expected.size)throw Error('Faltan entradas en el manifiesto.')
 const manifest=[...expected.values()]
 return {records:seen.size,originals:manifest.filter(x=>x.storageKey).length,plans:plans.length,manifest}
}

export async function verifyBackupPair(metadata,receipt,report){
 const recorded=new Set(validateReceipt(receipt).map(e=>e.filename))
 if(!metadata)return {status:'no_metadata',missing:[],extra:[]}
 const expected=new Set(metadata.manifest.filter(e=>e.storageKey).map(e=>e.filename))
 const missing=[...expected].filter(n=>!recorded.has(n)),extra=[...recorded].filter(n=>!expected.has(n))
 if(receipt.format==='prgo-originals-receipt-v1')return {status:'legacy',missing,extra}
 if(receipt.manifestSha256!==await backupManifestDigest(metadata.manifest))return {status:'mismatch',missing,extra}
 if(!expected.size&&!recorded.size&&!receipt.failed.length)return {status:'no_assets',missing,extra}
 const results=report?.results??[]
 const allChecked=results.length===recorded.size&&new Set(results.map(x=>x.filename)).size===recorded.size&&
  results.every(x=>recorded.has(x.filename)&&x.status==='ok')
 return {status:!missing.length&&!extra.length&&!receipt.failed.length&&allChecked?'verified':'incomplete',missing,extra}
}

export async function readOriginalPng(response){
 const length=response.headers.get('Content-Length')
 if(length!==null&&Number(length)>MAX)throw Error('La imagen supera 20 MiB.')
 const reader=response.body?.getReader()
 if(!reader)throw Error('La descarga no devolvió un PNG.')
 const chunks=[]
 let total=0
 try{
  for(;;){
   const {done,value}=await reader.read()
   if(done)break
   total+=value.byteLength
   if(total>MAX){
    await reader.cancel().catch(()=>{})
    throw Error('La imagen supera 20 MiB.')
   }
   chunks.push(value)
  }
 }finally{reader.releaseLock()}
 const blob=new Blob(chunks,{type:'image/png'})
 if(blob.size<45||!pngSignature(new Uint8Array(await blob.slice(0,8).arrayBuffer())))throw Error('La descarga no devolvió un PNG válido.')
 return blob
}
