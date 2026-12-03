import {useState,useRef} from 'react'
import {validateReceipt,validateMetadata,verifyOriginals,verifyBackupPair} from './pr-go-backup-verify.mjs'

const copyStatus={
 no_metadata:'Coincidencia con el recibo solamente. Seleccioná también el respaldo JSON para comprobar la cobertura.',
 no_assets:'El JSON no tenía originales vinculados para comprobar.',
 mismatch:'El recibo y el JSON no corresponden al mismo inventario o revisión.',
 legacy:'El recibo anterior no identifica la revisión del respaldo. Podés comprobar los PNG, no confirmar una copia completa.',
 incomplete:'La copia no está completa: revisá los archivos faltantes, fallidos o distintos.',
 verified:'Todos los originales del inventario coinciden con el recibo de ese respaldo.',
}
const fileStatus={missing:'Falta',duplicate:'Duplicado',changed:'Contenido distinto',invalid:'PNG inválido'}

export default function PRGoBackupVerify(){
 const [receipt,setReceipt]=useState(null),[metadata,setMetadata]=useState(null)
 const [report,setReport]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[progress,setProgress]=useState('')
 const lock=useRef(false)
 async function read(file,kind){
  if(!file||lock.current)return
  lock.current=true;setBusy(true);setProgress('Leyendo JSON…');setError('');setReport(null)
  try{
   if(file.size>16*1024*1024)throw Error('El archivo JSON supera el límite de 16 MB.')
   let j
   try{j=JSON.parse(await file.text())}catch{throw Error('El archivo no contiene un JSON válido.')}
   if(kind==='receipt'){validateReceipt(j);setReceipt(j)}else setMetadata(validateMetadata(j))
  }catch(e){if(kind==='receipt')setReceipt(null);else setMetadata(null);setError(e.message)}
  finally{lock.current=false;setBusy(false)}
 }
 async function check(files){
  if(!receipt||lock.current)return
  lock.current=true;setBusy(true);setProgress('Verificando originales…');setError('');setReport(null)
  try{
   const local=await verifyOriginals(receipt,Array.from(files),(n,t)=>setProgress('Verificando '+n+'/'+t+'…'))
   const pair=await verifyBackupPair(metadata,receipt,local)
   setReport({...local,pair})
  }catch(e){setError(e.message)}
  finally{lock.current=false;setBusy(false)}
 }
 return <div className="prgcc-editor-block">
  <p className="prgcc-kicker">RECOVERY / OFFLINE CHECK</p><h3>Comprobar una copia local</h3>
  <p>Seleccioná el respaldo JSON, el recibo y los PNG de la misma descarga. La verificación es local: no se sube ni se restaura nada.</p>
  <label className="prgcc-file-button">Comprobar respaldo JSON<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{read(e.target.files?.[0],'metadata');e.target.value=''}}/></label>
  {metadata&&<p className="prgcc-notice">Manifiesto coherente: {metadata.records} registros, {metadata.originals} imágenes vinculadas, {metadata.plans} planes. Aún no se comprobaron los originales.</p>}
  <label className="prgcc-file-button">Seleccionar recibo de originales<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{read(e.target.files?.[0],'receipt');e.target.value=''}}/></label>
  {receipt&&<><p>{receipt.files.length} archivos con huella SHA-256 · {receipt.failed.length} fallos de descarga informados.</p>
   <label className="prgcc-file-button">Verificar PNG locales<input type="file" multiple accept=".png,image/png" disabled={busy} onChange={e=>{check(e.target.files);e.target.value=''}}/></label>
   {!receipt.files.length&&<button type="button" disabled={busy} onClick={()=>check([])}>Comprobar cobertura del recibo</button>}
  </>}
  {busy&&<p role="status">{progress}</p>}{error&&<p className="prgcc-error" role="alert">{error}</p>}
  {report&&<div aria-live="polite">
   <p className={['incomplete','mismatch'].includes(report.pair.status)?'prgcc-error':'prgcc-notice'}>{copyStatus[report.pair.status]}</p>
   <p>{report.results.filter(r=>r.status==='ok').length}/{report.results.length} coinciden con el recibo.</p>
   {report.pair.missing.length>0&&<details><summary>{report.pair.missing.length} originales esperados sin recibo</summary><ul>{report.pair.missing.map(name=><li key={name}>{name}</li>)}</ul></details>}
   {report.pair.extra.length>0&&<p>{report.pair.extra.length} archivos del recibo no figuran en este inventario.</p>}
   {report.results.filter(r=>r.status!=='ok').map(r=><p key={r.filename}>{r.filename} · {fileStatus[r.status]}</p>)}
   {report.extra.length>0&&<p>{report.extra.length} archivos locales adicionales no incluidos en el recibo.</p>}
  </div>}
 </div>
}
