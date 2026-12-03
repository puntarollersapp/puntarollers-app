import {useEffect,useRef,useState} from 'react'
import PRGoSetupGuide from './PRGoSetupGuide'
import {diagnosticError,diagnosticRequest,runDiagnosticChecks,validReadiness} from './pr-go-diagnostic.mjs'
const modules=[
 ['home','CENTRAL','Resumen','Control de preparación','grid'],
 ['items','GODEX','Colección 001','Diseños y fichas','gem'],
 ['planning','PR ITEMS','Ubicaciones','Stickers y apariciones','pin'],
 ['store','PR STORE','Premios','Stock y presupuesto','bag'],
 ['access','PLAYERS','Jugadores','Accesos individuales','users'],
 ['runtime','GYMS','Gimnasios','Estado de la beta','shield'],
 ['campaigns','EVENTS','Eventos y tesoros','Temporadas y Coin Hunt','flag'],
 ['backup','VAULT','Respaldos','Configuración y originales','download'],
 ['audit','SECURITY','Auditoría','Historial e integridad','activity'],
 ['zone','PR ZONES','Zonas','Referencias y propuestas','pin'],
 ['notification','COMMS','Notificaciones','Plantillas privadas','flag'],
 ['release','BUILDS','Versiones','Registro de candidatos','download'],
 ['connection','LINK','Conexión','Comprobaciones privadas','link']
]
const paths={grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',gem:'M3 8l4-5h10l4 5-9 13z M3 8h18 M7 3l5 18 5-18',pin:'M12 22s8-7 8-13a8 8 0 0 0-16 0c0 6 8 13 8 13z M12 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6',bag:'M4 8h16l1 13H3z M8 8V5a4 4 0 0 1 8 0v3',users:'M16 21v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2 M9.5 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M16 4a4 4 0 0 1 0 7 M18 15a5 5 0 0 1 3 4v2',shield:'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z M8 12l3 3 5-6',flag:'M5 22V3 M5 4c5-4 10 4 15 0v11c-5 4-10-4-15 0',download:'M12 3v12 M7 10l5 5 5-5 M4 17v4h16v-4',activity:'M3 12h4l3-8 4 16 3-8h4',link:'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2 M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2'}
export function PRGoIcon({name}){return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]||paths.grid}/></svg>}
export function PRGoNavigation({tab,onChange,busy}){return <nav className="prgcc-command-nav" aria-label="Módulos PR GO">{modules.map(([id,k,title,desc,icon])=><button key={id} type="button" disabled={busy&&id!==tab} aria-current={tab===id?'page':undefined} className={tab===id?'active':''} onClick={()=>onChange(id)}><span className="prgcc-command-icon"><PRGoIcon name={icon}/></span><span><small>{k}</small><strong>{title}</strong><span className="prgcc-command-desc">{desc}</span></span><span className="prgcc-command-arrow" aria-hidden="true">›</span></button>)}</nav>}
export function PRGoOverview({catalog,items,products,count,back,preparedCount,onChange,loading}){
 const complete=items.filter(r=>r.entry.description?.trim()).length,locations=items.filter(r=>r.entry.location).length,refs=items.filter(r=>r.entry.referenceImageKey).length,productArt=products.filter(r=>r.entry.imageKey).length
 const metrics=[['Diseños de colección',count+Number(back),51,'items'],['Descripciones de Items',complete,50,'items'],['Ubicaciones registradas',locations,50,'planning'],['Fotos de referencia',refs,50,'planning'],['Items preparados',preparedCount,50,'planning'],['Imágenes de premios',productArt,products.length||17,'store'],['Descripciones de premios',products.filter(r=>r.entry.description?.trim()).length,products.length||17,'store']]
 return <div className="prgcc-overview"><section className="prgcc-mission"><div><p className="prgcc-kicker">MISSION CONTROL / 2027</p><h2>El juego empieza acá.</h2><p>Prepará tu mundo, armá la colección y diseñá las experiencias de la temporada. Todo queda guardado en el espacio privado de preparación.</p><div className="prgcc-mission-actions"><button className="prgcc-primary" onClick={()=>onChange('items')} disabled={loading}>Abrir GoDex <span aria-hidden="true">›</span></button><button onClick={()=>onChange('connection')}>Comprobar conexión</button></div></div><div className="prgcc-mission-orbit" aria-hidden="true"><span>001</span><small>COLLECTION</small><div className="prgcc-orbit-ring"/><img src="/prgo-art/wheel.webp" alt="" loading="lazy"/></div></section>
 <PRGoSetupGuide catalog={catalog} onChange={onChange}/>
 <section className="prgcc-panel"><div className="prgcc-head"><div><p className="prgcc-kicker">PREPARACIÓN REAL</p><h3>Estado de la colección</h3><p>Indicadores de tus registros guardados, no de capturas de jugadores.</p></div></div><div className="prgcc-mission-metrics">{metrics.map(([label,value,total,id])=><button key={label} type="button" onClick={()=>onChange(id)}><span>{label}</span><strong>{catalog?value:'—'}<small> / {total}</small></strong><progress max={total} value={catalog?value:0}/><small>{catalog?Math.round(value/total*100)+'% preparado':'Sin datos verificados'} · Ver módulo ›</small></button>)}</div></section>
 <section className="prgcc-panel"><div className="prgcc-head"><div><p className="prgcc-kicker">RECOMPENSAS / REGLAS APROBADAS</p><h3>Rarezas GoDex</h3><p>Los multiplicadores se aplicarán solo al activar un Power Up en el juego integrado.</p></div></div><div className="prgcc-rarity-strip">{[['common','Común',18,50,'Permanente'],['rare','Raro',12,150,'Permanente'],['epic','Épico',10,350,'48 h · XP ×2'],['legendary','Legendario',6,750,'12 h · XP ×2 / Coins ×1,5'],['mythic','Mítico',4,1500,'2 h · XP ×2 / Coins ×2']].map(([rarity,name,n,xp,d])=><article key={rarity} data-rarity={rarity}><small>{n} ITEMS</small><strong>{name}</strong><b>{xp.toLocaleString('es-UY')} XP</b><span>{d}</span></article>)}</div></section>
 <section className="prgcc-panel prgcc-release-note"><div className="prgcc-head"><div><p className="prgcc-kicker">PREPARACIÓN → JUEGO</p><h3>Conexión con la aplicación</h3><p>Podés cargar ahora. La publicación requiere el contrato de juego y una validación de integración; no se activa al guardar.</p></div><button onClick={()=>onChange('connection')}>Ver estado ›</button></div></section></div>
}
export function PRGoConnectionPanel({call,catalog:currentCatalog,onEdit}){
 const [checks,setChecks]=useState([]),[busy,setBusy]=useState(false),[stamp,setStamp]=useState(null),[readiness,setReadiness]=useState(null),[scope,setScope]=useState('items'),[onlyMissing,setOnlyMissing]=useState(true)
 const live=useRef(true),active=useRef(null)
 useEffect(()=>{live.current=true;return()=>{live.current=false;active.current?.abort()}},[])
 async function run(){
  if(active.current)return
  const controller=new AbortController(),signal=controller.signal
  active.current=controller
  const current=()=>live.current&&!signal.aborted
  const add=(name,ok,detail)=>{if(current())setChecks(previous=>[...previous,{name,ok,detail}])}
  const read=(path,body)=>diagnosticRequest(call,path,body,signal)
  const check=(name,fn)=>async catalog=>{
   try{await fn(catalog)}catch(e){add(name,false,diagnosticError(e))}
  }
  setBusy(true);setStamp(null);setReadiness(null);setChecks([])
  try{
   await runDiagnosticChecks({signal,session:async()=>{
    const name='Sesión administrativa y catálogo'
    try{
     const catalog=await read('/catalog',{action:'list'})
     if(!Array.isArray(catalog?.rows)||catalog.rows.some(row=>!row||typeof row.id!=='string'))throw Error('invalid_catalog')
     const ids=catalog.rows.map(r=>r.id),items=catalog.rows.filter(r=>r.kind==='item'),products=catalog.rows.filter(r=>r.kind==='product')
     const ok=items.length===50&&products.length===17&&ids.length===67&&ids.length===new Set(ids).size&&catalog.back?.id==='PR-ITEMS-BACK'
     add(name,ok,items.length+' Items · '+products.length+' premios · '+(ok?'identificadores únicos':'revisar estructura'))
     return catalog
    }catch(e){add(name,false,diagnosticError(e));throw e}
   },checks:[
    check('Integridad de almacenamiento',async()=>{const a=await read('/audit',{action:'integrity'});add('Integridad de almacenamiento',a.bucket_private===true&&a.current_missing===0,(a.bucket_private?'Privado':'Privacidad no confirmada')+' · '+a.current_missing+' vínculos sin archivo · '+a.unclassified_objects+' por revisar')}),
    check('Lectura del entorno de pruebas',async()=>{
     const d=await read('/summary',{action:'read'})
     if(typeof d.snapshot_exists!=='boolean')throw Error('invalid_summary')
     const beta=d.snapshot_exists===true,mobile=d.gym_snapshots?.['test-mobile-outings-20261130']?.snapshot_exists
     add('Lectura del entorno de pruebas',beta&&mobile===true?true:null,'Beta: '+(beta?'disponible':'sin instantánea')+' · Móvil: '+(mobile===true?'disponible':'sin instantánea confirmada'))
    }),
    check('Planes de eventos y tesoros',async()=>{const p=await read('/campaigns',{action:'list'});add('Planes de eventos y tesoros',Array.isArray(p),Array.isArray(p)?p.length+' planes consultados':'Respuesta inválida')}),
    check('Compatibilidad con el catálogo oficial',async()=>{
     const d=await read('/readiness',{action:'read'})
     if(!validReadiness(d))throw Error('invalid_readiness')
     if(current())setReadiness(d)
     add('Compatibilidad con el catálogo oficial',d.catalogCompatible===true,d.items.total+' Items · '+d.products.total+' premios · '+d.issues.length+' diferencias de identidad o restricciones')
     add('Preparación para la integración',d.catalogCompatible===true&&d.items.total===50&&d.products.total===17&&d.items.ready===50&&d.products.ready===17?true:null,d.items.ready+'/'+d.items.total+' Items y '+d.products.ready+'/'+d.products.total+' premios con datos completos. Publicación no autorizada.')
    }),
    check('Respaldo consistente de metadatos',async()=>{const s=await read('/backup',{action:'snapshot'});add('Respaldo consistente de metadatos',s.rows?.length===67&&s.back?.id==='PR-ITEMS-BACK'&&Array.isArray(s.campaignPlans)&&['zone','notification','release'].every(k=>Array.isArray(s.preparation?.[k])),(s.rows?.length??0)+' registros · incluye nuevos módulos')}),
    check('Recuperación de una imagen guardada',async catalog=>{
     const name='Recuperación de una imagen guardada'
     const sample=catalog.rows.find(r=>r.entry?.imageKey)
     if(!sample){add(name,null,'Pendiente: cargá primero un diseño oficial.');return}
     const p=await read('/preview',{id:sample.id,slot:'front',revision:sample.revision})
     const u=new URL(p.url)
     if(u.protocol!=='https:'||u.hostname!=='nvrapvbbenyojkjgxfkj.supabase.co'||!u.pathname.startsWith('/storage/v1/object/sign/prgo-catalog-art/'))throw Error('invalid_artwork_url')
     const signature=await diagnosticRequest(async (_url,_body,{signal})=>{
      const r=await fetch(u.href,{method:'GET',headers:{Range:'bytes=0-7'},credentials:'omit',cache:'no-store',redirect:'error',signal})
      if(!r.ok)throw Error('artwork_unavailable')
      const reader=r.body?.getReader()
      if(!reader)throw Error('artwork_unavailable')
      const bytes=[]
      try{while(bytes.length<8){const {value,done}=await reader.read();if(done)break;bytes.push(...value.slice(0,8-bytes.length))}}
      finally{await reader.cancel().catch(()=>{})}
      return bytes.join(',')
     },null,null,signal)
     const ok=signature==='137,80,78,71,13,10,26,10'
     add(name,ok,ok?'Firma PNG verificada: '+sample.id+' · no equivale a un respaldo completo.':'Formato no reconocido')
    }),
   ]})
   if(current())setStamp(new Date().toISOString())
  }finally{active.current=null;if(current())setBusy(false)}
 }
 function report(){const b=new Blob([JSON.stringify({format:'prgo-admin-diagnostics-v1',timestamp:stamp,checks},null,2)],{type:'application/json'});const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='PR-GO-diagnostico-'+stamp.slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1200)}
 return <section className="prgcc-panel"><div className="prgcc-head"><div><p className="prgcc-kicker">LINK / DIAGNÓSTICO</p><h3>Comprobación de conexión</h3><p>Prueba desde tu sesión real. Solo lectura; no publica, no carga archivos ni cambia saldos. Sin comprobaciones automáticas en segundo plano.</p></div><button className="prgcc-primary" disabled={busy} onClick={run}>{busy?'Comprobando…':'Comprobar ahora'}</button></div><div className="prgcc-check-grid" aria-live="polite">{checks.map(c=><article key={c.name} data-state={c.ok===null?'pending':c.ok?'ok':'error'}><span>{c.ok===null?'○':c.ok?'✓':'!'}</span><div><strong>{c.name}</strong><small>{c.detail}</small></div></article>)}</div>{stamp&&<div className="prgcc-actions"><small>Última comprobación: {new Date(stamp).toLocaleString('es-UY',{timeZone:'America/Montevideo'})}</small><button disabled={busy} onClick={report}>Descargar diagnóstico</button></div>}{readiness&&<div className="prgcc-editor-block"><p className="prgcc-kicker">CHECKLIST / DATOS DEL SERVIDOR</p><h3>Qué falta cargar</h3><p>Resultado de la última comprobación, no se actualiza en segundo plano. Volvé a comprobar después de editar una ficha.</p><div className="prgcc-actions"><button className={scope==='items'?'prgcc-primary':''} onClick={()=>setScope('items')}>Items · {readiness.items.ready}/{readiness.items.total}</button><button className={scope==='products'?'prgcc-primary':''} onClick={()=>setScope('products')}>Premios · {readiness.products.ready}/{readiness.products.total}</button><label><input type="checkbox" checked={onlyMissing} onChange={e=>setOnlyMissing(e.target.checked)}/> Solo incompletos</label></div>{readiness.issues.length>0&&<p className="prgcc-error">{readiness.issues.length} diferencias de identidad o restricciones. Requieren revisión técnica.</p>}<div className="prgcc-list">{readiness[scope].records.filter(r=>!onlyMissing||!r.ready).map(r=>{const row=currentCatalog?.rows?.find(x=>x.id===r.id),labels={official_record:'Identidad o restricciones',record:'Registro ausente',name:'Nombre',description:'Descripción',front:'Diseño PNG',back:'Reverso universal',location:'Ubicación',location_confirmed:'Confirmar ubicación',reference:'Foto del lugar',hint:'Pista',schedule:'Ventana válida',price:'Precio',stock:'Stock mayor a cero',cost:'Coste real'};return <article key={r.id}><div><small>{r.id}</small><strong>{row?.entry.name||r.id}</strong><small>{r.ready?'Datos preparados':r.missing.map(k=>labels[k]||k).join(' · ')}</small></div><button disabled={!row||busy} onClick={()=>onEdit(row)}>Abrir ficha</button></article>})}</div><p>La disponibilidad de archivos se comprueba aparte en Auditoría. Esta lista no autoriza publicar.</p></div>}<div className="prgcc-explainer"><strong>Esto no verifica el juego publicado</strong><p>Una comprobación exitosa confirma que tu sesión consulta los registros de preparación. La sincronización de la APK, capturas, canjes y publicación se validan por separado.</p></div></section>
}
