import {useState} from 'react'
export function catalogBackup(catalog,now=new Date()){
 if(!Array.isArray(catalog?.rows)||!catalog.back)throw Error('No se pudo verificar el catálogo.')
 const rows=catalog.rows.map(r=>({kind:r.kind,id:r.id,revision:r.revision,entry:r.entry}))
 const manifest=rows.flatMap(r=>[{id:r.id,slot:'front',filename:r.id+'.png',storageKey:r.entry.imageKey||null},...(r.kind==='item'?[{id:r.id,slot:'reference',filename:r.id+'-reference.png',storageKey:r.entry.referenceImageKey||null}]:[])])
 manifest.push({id:'PR-ITEMS-BACK',slot:'front',filename:'PR-ITEMS-BACK.png',storageKey:catalog.back.imageKey||null})
 return {format:'prgo-catalog-backup-v1',environment:'staging',exportedAt:now.toISOString(),rows,universalBack:{id:catalog.back.id,revision:catalog.back.revision,imageKey:catalog.back.imageKey||null},manifest,notice:'Metadata only. Original PNG files and reference photos must be backed up separately. Contains private locations; keep securely. No authentication secrets or signed URLs.'}
}
export default function PRGoBackupPanel({call,errorText}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 async function download(){if(busy)return;setBusy(true);setError('');setNotice('');try{
  const c=await call('/catalog',{action:'list'}),b=catalogBackup(c),blob=new Blob([JSON.stringify(b,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a')
  a.href=url;a.download='PR-GO-catalogo-privado-'+b.exportedAt.slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('Archivo preparado: '+b.rows.length+' registros y el inventario de imágenes. Verificá que se haya descargado.')
 }catch(e){setError(errorText(e))}finally{setBusy(false)}}
 return <section className="prgcc-panel"><div className="prgcc-head"><div><p className="prgcc-kicker">SEGURIDAD / COPIA LOCAL</p><h3>Respaldo del catálogo</h3><p>Descargá una copia de tus configuraciones y del inventario de imágenes. No modifica ni elimina registros.</p></div><button className="prgcc-primary" disabled={busy} onClick={download}>{busy?'Preparando…':'Descargar respaldo JSON'}</button></div><div className="prgcc-explainer"><strong>¿Qué incluye?</strong><p>Los 50 Items, 17 premios, descripciones, coordenadas privadas, pistas, fechas, costes, stock previsto, revisiones y referencias de los archivos. No incluye los archivos PNG en sí, las cuentas de alumnos, las claves ni los pagos.</p></div><p>Guardalo en un lugar privado junto con tus originales PNG y fotografías. No lo compartas en redes: contiene ubicaciones de stickers. No sustituye las copias completas de Supabase ni PITR.</p>{notice&&<p className="prgcc-notice" role="status">{notice}</p>}{error&&<p className="prgcc-error" role="alert">{error}</p>}</section>
}
