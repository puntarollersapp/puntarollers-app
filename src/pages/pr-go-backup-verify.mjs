const MAX=20*1024*1024
const pattern=/^(IT-(00[1-9]|0[1-4]\d|050)(-reference)?|PR-ITEMS-BACK|STORE-2027-(00[1-9]|01[0-7])|CAMPAIGN-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.png$/
export const pngSignature=b=>b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v)
export async function digest(blob){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')}
export async function pngReceipt(blob,filename){
 if(!pattern.test(filename)||blob.size<45||blob.size>MAX||!pngSignature(new Uint8Array(await blob.slice(0,8).arrayBuffer())))throw Error('PNG o nombre inválido: '+filename)
 return {filename,bytes:blob.size,sha256:await digest(blob)}
}
export function validateReceipt(r){
 if(r?.format!=='prgo-originals-receipt-v1'||!Array.isArray(r.files)||r.files.length>618||!Array.isArray(r.failed))throw Error('Inventario de originales inválido.')
 const seen=new Set()
 for(const f of r.files){if(!pattern.test(f.filename)||seen.has(f.filename)||!Number.isSafeInteger(f.bytes)||f.bytes<45||f.bytes>MAX||typeof f.sha256!=='string'||!/^[0-9a-f]{64}$/.test(f.sha256))throw Error('Registro de archivo inválido.');seen.add(f.filename)}
 return r.files
}
export async function verifyOriginals(receipt,files,onProgress=()=>{}){
 const expected=validateReceipt(receipt),byName=new Map(),duplicate=new Set()
 for(const f of files){if(byName.has(f.name))duplicate.add(f.name);else byName.set(f.name,f)}
 const results=[]
 for(const e of expected){let status='missing';const file=byName.get(e.filename)
  if(duplicate.has(e.filename))status='duplicate'
  else if(file){try{const actual=await pngReceipt(file,e.filename);status=actual.bytes===e.bytes&&actual.sha256===e.sha256?'ok':'changed'}catch{status='invalid'}}
  results.push({filename:e.filename,status});onProgress(results.length,expected.length)
 }
 return {results,extra:[...byName.keys()].filter(n=>!expected.some(e=>e.filename===n)&&n!=='PR-GO-originales-recibo.json')}
}
export function validateMetadata(b){
 if(b?.format!=='prgo-catalog-backup-v1'||b.environment!=='staging'||!Array.isArray(b.rows)||b.rows.length!==67||b.universalBack?.id!=='PR-ITEMS-BACK'||!Array.isArray(b.manifest))throw Error('Formato de respaldo incompatible.')
 const expected=new Set([...Array.from({length:50},(_,i)=>'IT-'+String(i+1).padStart(3,'0')),...Array.from({length:17},(_,i)=>'STORE-2027-'+String(i+1).padStart(3,'0'))])
 const seen=new Set()
 for(const r of b.rows){if(!expected.has(r.id)||seen.has(r.id)||r.entry?.id!==r.id||r.kind!==(r.id.startsWith('IT-')?'item':'product')||r.entry.status!=='draft'||!Number.isSafeInteger(r.revision)||r.revision<0)throw Error('Registro oficial inválido.');seen.add(r.id)}
 const names=new Set();for(const f of b.manifest){if(!pattern.test(f.filename)||names.has(f.filename)||!Number.isSafeInteger(f.revision)||f.revision<0)throw Error('Manifiesto inválido.');names.add(f.filename)}
 for(const id of expected){if(!names.has(id+'.png')||id.startsWith('IT-')&&!names.has(id+'-reference.png'))throw Error('Faltan entradas en el manifiesto.')}
 if(!names.has('PR-ITEMS-BACK.png'))throw Error('Falta reverso universal.')
 return {records:seen.size,originals:b.manifest.filter(x=>x.storageKey).length,plans:Array.isArray(b.campaignPlans)?b.campaignPlans.length:0}
}
