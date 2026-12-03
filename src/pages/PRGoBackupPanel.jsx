import {useRef,useState} from 'react'
import PRGoBackupVerify from './PRGoBackupVerify'
import {pngReceipt,backupManifestDigest,readOriginalPng,validateMetadata} from './pr-go-backup-verify.mjs'
export function catalogBackup(catalog,now=new Date()){
 if(!Array.isArray(catalog?.rows)||!catalog.back)throw Error('No se pudo verificar el catálogo.')
 const rows=catalog.rows.map(r=>({kind:r.kind,id:r.id,revision:r.revision,entry:r.entry}))
 const manifest=rows.flatMap(r=>[{id:r.id,slot:'front',filename:r.id+'.png',revision:r.revision,storageKey:r.entry.imageKey||null},...(r.kind==='item'?[{id:r.id,slot:'reference',filename:r.id+'-reference.png',revision:r.revision,storageKey:r.entry.referenceImageKey||null}]:[])])
 manifest.push({id:'PR-ITEMS-BACK',slot:'front',filename:'PR-ITEMS-BACK.png',revision:catalog.back.revision,storageKey:catalog.back.imageKey||null})
 return {format:'prgo-catalog-backup-v1',environment:'staging',exportedAt:now.toISOString(),rows,universalBack:{id:catalog.back.id,revision:catalog.back.revision,imageKey:catalog.back.imageKey||null},manifest,notice:'Metadata only. Original PNG files and reference photos must be backed up separately. Contains private locations; keep securely. No authentication secrets or signed URLs.'}
}
const campaignAssets=plans=>plans.map(r=>({id:'CAMPAIGN-'+r.id,slot:'front',filename:'CAMPAIGN-'+r.id+'.png',revision:r.revision,storageKey:r.banner_key||null}))
export default function PRGoBackupPanel({call,errorText}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[snapshot,setSnapshot]=useState(null),[progress,setProgress]=useState(null),[failed,setFailed]=useState([])
 const lock=useRef(false),manifest=snapshot?.manifest??null
 async function readSnapshot(){
  const c=await call('/backup',{action:'snapshot'}),b=catalogBackup(c,new Date(c.snapshot_at))
  b.campaignPlans=c.campaignPlans;b.manifest.push(...campaignAssets(c.campaignPlans));b.preparation=c.preparation
  validateMetadata(b)
  return b
 }
 function saveMetadata(b){
  saveBlob(new Blob([JSON.stringify(b,null,2)],{type:'application/json'}),'PR-GO-catalogo-privado-'+b.exportedAt.slice(0,10)+'.json')
  setNotice('Archivo preparado: '+b.rows.length+' registros, planes de eventos y el inventario de imágenes. Verificá que se haya descargado.')
 }
 async function download(){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');setFailed([]);setProgress(null)
  try{const b=await readSnapshot();setSnapshot(b);saveMetadata(b)}
  catch(e){setError(errorText(e))}finally{lock.current=false;setBusy(false)}
 }
 async function listFiles(){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');setFailed([]);setProgress(null)
  try{setSnapshot(await readSnapshot())}
  catch(e){setError(errorText(e))}finally{lock.current=false;setBusy(false)}
 }
 async function fetchAsset(a){const p=await call('/preview',{id:a.id,slot:a.slot,revision:a.revision});const url=new URL(p.url);if(url.protocol!=='https:'||url.hostname!=='nvrapvbbenyojkjgxfkj.supabase.co'||!url.pathname.startsWith('/storage/v1/object/sign/prgo-catalog-art/'))throw Error('URL de imagen no válida.');const r=await fetch(url.href,{cache:'no-store',credentials:'omit',redirect:'error'});if(!r.ok)throw Error('No se pudo descargar '+a.filename);return readOriginalPng(r)}
 function saveBlob(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500)}
 async function one(a){if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');try{saveBlob(await fetchAsset(a),a.filename);setNotice('Descarga preparada: '+a.filename+'. Verificá el archivo en tu dispositivo.')}catch(e){setError(errorText(e))}finally{lock.current=false;setBusy(false)}}
 async function folder(){if(lock.current||!manifest)return;const assets=manifest.filter(a=>a.storageKey);if(!assets.length)return;if(!window.confirm('Se descargarán '+assets.length+' imágenes originales. Usá Wi-Fi si podés. Elegí una carpeta privada nueva para no reemplazar archivos anteriores.'))return;lock.current=true;setBusy(true);setError('');setNotice('');setFailed([]);setProgress({done:0,total:assets.length});let failed=[];let done=0;const receipts=[];
  try{const parent=await window.showDirectoryPicker({mode:'readwrite'});const manifestSha256=await backupManifestDigest(manifest);const dir=await parent.getDirectoryHandle('PR-GO-originales-'+new Date().toISOString().replace(/[:.]/g,'-'),{create:true});for(const a of assets){try{const blob=await fetchAsset(a);const receipt=await pngReceipt(blob,a.filename);const handle=await dir.getFileHandle(a.filename,{create:true});const writer=await handle.createWritable();try{await writer.write(blob);await writer.close()}catch(e){await writer.abort().catch(()=>{});throw e}receipts.push(receipt);done++;}catch(e){failed.push(a.filename+' · '+errorText(e))}setProgress({done:done+failed.length,total:assets.length})}const receiptHandle=await dir.getFileHandle('PR-GO-originales-recibo.json',{create:true});const receiptWriter=await receiptHandle.createWritable();await receiptWriter.write(JSON.stringify({format:'prgo-originals-receipt-v2',manifestSha256,createdAt:new Date().toISOString(),files:receipts,failed},null,2));await receiptWriter.close();setNotice(done+' de '+assets.length+' originales guardados con recibo SHA-256.');setFailed(failed)}catch(e){if(e.name!=='AbortError')setError(errorText(e))}finally{lock.current=false;setBusy(false)}}
 const assets=(manifest||[]).filter(a=>a.storageKey)
 return <section className="prgcc-panel"><div className="prgcc-head"><div><p className="prgcc-kicker">SEGURIDAD / COPIA LOCAL</p><h3>Respaldo del catálogo</h3><p>Descargá una copia de tus configuraciones y del inventario de imágenes. No modifica ni elimina registros.</p></div><button className="prgcc-primary" disabled={busy} onClick={download}>{busy?'Preparando…':'Descargar respaldo JSON'}</button></div><div className="prgcc-explainer"><strong>¿Qué incluye?</strong><p>Los 50 Items, 17 premios, descripciones, coordenadas privadas, pistas, fechas, costes, stock previsto, revisiones y referencias de los archivos. Incluye también los planes de eventos, tesoros, zonas propuestas, notificaciones y versiones. El JSON no incluye los archivos PNG en sí, las cuentas de alumnos, las claves ni los pagos.</p></div><p>Guardalo en un lugar privado junto con tus originales PNG y fotografías. No lo compartas en redes: contiene ubicaciones de stickers. No sustituye las copias completas de Supabase ni PITR.</p><div className="prgcc-editor-block"><h3>Descargar imágenes originales</h3><p>Consultá las imágenes realmente cargadas. Podés descargar cada PNG por separado, o todos a una carpeta nueva en navegadores de escritorio compatibles. Cada archivo se descarga desde la revisión consultada. Conservá el JSON de ese mismo inventario para comprobar que no falten originales. La descarga utiliza el tráfico normal de Storage; no es automática.</p><div className="prgcc-actions"><button disabled={busy} onClick={listFiles}>Consultar archivos guardados</button>{snapshot&&<button disabled={busy} onClick={()=>saveMetadata(snapshot)}>Descargar JSON de este inventario</button>}{typeof window.showDirectoryPicker==='function'&&<button className="prgcc-primary" disabled={busy||!assets.length} onClick={folder}>Guardar todos en una carpeta</button>}</div>{manifest&&<p>{assets.length} imágenes disponibles de {manifest.length} posibles (incluye premios y fotos de lugares).</p>}{progress&&<p>Procesados: {progress.done}/{progress.total}</p>}{assets.length>0&&<div className="prgcc-list">{assets.map(a=><article key={a.filename}><div><strong>{a.filename}</strong><small>{a.slot==='reference'?'Foto privada del lugar':'Diseño original'}</small></div><button disabled={busy} onClick={()=>one(a)}>Descargar PNG</button></article>)}</div>}{failed.length>0&&<details><summary>{failed.length} descargas fallidas</summary>{failed.map(t=><p key={t}>{t}</p>)}</details>}</div><PRGoBackupVerify/>{notice&&<p className="prgcc-notice" role="status">{notice}</p>}{error&&<p className="prgcc-error" role="alert">{error}</p>}</section>
}
