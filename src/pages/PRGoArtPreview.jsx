import {useEffect,useRef,useState} from 'react'
import {requestFront} from './pr-go-preview-batch.mjs'
export default function PRGoArtPreview({row,call,slot='front',label='Imagen sin cargar'}){
 const [url,setUrl]=useState(''),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0)
 const ref=useRef(null),key=slot==='reference'?row.entry.referenceImageKey:row.entry.imageKey
 useEffect(()=>{setUrl('');setFailed(false);if(!key)return;let alive=true,started=false;const load=async()=>{if(started)return;started=true;try{const r=slot==='front'?await requestFront(call,row.id):await call('/preview',{id:row.id,slot});if(alive)setUrl(r.url)}catch{if(alive)setFailed(true)}};let observer;if(typeof IntersectionObserver==='function'&&ref.current){observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){observer.disconnect();load()}},{rootMargin:'180px'});observer.observe(ref.current)}else load();return()=>{alive=false;observer?.disconnect()}},[row.id,key,slot,call,retry])
 return <div ref={ref} className="prgcc-art-preview">{key&&url&&!failed?<img src={url} alt={slot==='reference'?'Foto del lugar':row.entry.name} loading="lazy" onError={()=>setFailed(true)}/>:<div className="prgcc-art-placeholder"><span aria-hidden="true">{slot==='reference'?'◎':'◇'}</span><small>{key?(failed?'Vista no disponible':'Cargando imagen…'):label}</small>{failed&&<button type="button" onClick={()=>setRetry(n=>n+1)}>Reintentar vista</button>}</div>}</div>
}
