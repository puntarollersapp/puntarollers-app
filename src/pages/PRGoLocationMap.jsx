import {useEffect,useRef,useState} from 'react'
const SIZE=256,MAX_LAT=85.05112878,MIN_Z=5,MAX_Z=19
const defaultCenter={lat:-34.91,lon:-54.95}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const wrap=lon=>((lon+180)%360+360)%360-180
export function project(lat,lon,z){const world=SIZE*2**z,s=Math.sin(clamp(lat,-MAX_LAT,MAX_LAT)*Math.PI/180);return {x:(lon+180)/360*world,y:(0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*world}}
export function unproject(x,y,z){const world=SIZE*2**z;return {lat:clamp(Math.atan(Math.sinh(Math.PI*(1-2*clamp(y,0,world)/world)))*180/Math.PI,-MAX_LAT,MAX_LAT),lon:wrap(x/world*360-180)}}
function valid(lat,lon){return lat!==''&&lon!==''&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lon))&&Math.abs(Number(lat))<=MAX_LAT&&Math.abs(Number(lon))<=180}
export default function PRGoLocationMap({lat,lon,onPick,disabled}){
 const [open,setOpen]=useState(false),[center,setCenter]=useState(defaultCenter),[zoom,setZoom]=useState(13),[size,setSize]=useState({w:0,h:0}),[failed,setFailed]=useState(false),[offset,setOffset]=useState({x:0,y:0})
 const box=useRef(null),drag=useRef(null)
 useEffect(()=>{if(!open||!box.current)return;const el=box.current;const measure=()=>setSize({w:el.clientWidth,h:el.clientHeight});measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect()},[open])
 const selected=valid(lat,lon),p=project(center.lat,center.lon,zoom),world=SIZE*2**zoom,tiles=[]
 if(open&&size.w&&size.h){const x0=Math.floor((p.x-size.w/2)/SIZE),x1=Math.floor((p.x+size.w/2)/SIZE),y0=Math.max(0,Math.floor((p.y-size.h/2)/SIZE)),y1=Math.min(2**zoom-1,Math.floor((p.y+size.h/2)/SIZE));for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const tx=((x%(2**zoom))+2**zoom)%2**zoom;tiles.push({key:zoom+'/'+x+'/'+y,url:'https://tile.openstreetmap.org/'+zoom+'/'+tx+'/'+y+'.png',left:x*SIZE-p.x+size.w/2,top:y*SIZE-p.y+size.h/2})}}
 let marker=null;if(selected){const m=project(Number(lat),Number(lon),zoom);let dx=m.x-p.x;if(dx>world/2)dx-=world;if(dx<-world/2)dx+=world;marker={x:size.w/2+dx+offset.x,y:size.h/2+m.y-p.y+offset.y}}
 const choose=(x,y)=>{if(disabled)return;const point=unproject(x,y,zoom);onPick(Number(point.lat.toFixed(6)),Number(point.lon.toFixed(6)))}
 const move=(dx,dy)=>{setCenter(unproject(p.x+dx,p.y+dy,zoom));setFailed(false)}
 function start(e){if(disabled||e.button!==0)return;drag.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId)}
 function motion(e){if(!drag.current)return;setOffset({x:e.clientX-drag.current.x,y:e.clientY-drag.current.y})}
 function finish(e){if(!drag.current)return;const dx=e.clientX-drag.current.x,dy=e.clientY-drag.current.y;drag.current=null;setOffset({x:0,y:0});if(Math.hypot(dx,dy)>6){move(-dx,-dy);return}const r=e.currentTarget.getBoundingClientRect();choose(p.x+e.clientX-r.left-r.width/2,p.y+e.clientY-r.top-r.height/2)}
 function key(e){const dirs={ArrowLeft:[-100,0],ArrowRight:[100,0],ArrowUp:[0,-100],ArrowDown:[0,100]};if(dirs[e.key]){e.preventDefault();move(...dirs[e.key])}else if(e.key==='Enter'){e.preventDefault();choose(p.x,p.y)}}
 return <div className="prgcc-map-block"><div className="prgcc-head"><strong>Ubicación en el mapa</strong><button type="button" disabled={disabled} onClick={()=>{setOpen(x=>!x);setFailed(false)}}>{open?'Cerrar mapa':'Abrir mapa'}</button></div>
 <small>El mapa es opcional: OpenStreetMap recibe las zonas de mapa consultadas, no el ID del Item ni el marcador exacto. No solicitamos tu GPS.</small>
 {open&&<><div className="prgcc-map-toolbar"><button type="button" onClick={()=>setZoom(z=>Math.max(MIN_Z,z-1))} disabled={zoom===MIN_Z}>−</button><button type="button" onClick={()=>setZoom(z=>Math.min(MAX_Z,z+1))} disabled={zoom===MAX_Z}>+</button><button type="button" onClick={()=>{setCenter(defaultCenter);setZoom(13);setFailed(false)}}>Maldonado / PDE</button><button type="button" disabled={!selected} onClick={()=>{setCenter({lat:Number(lat),lon:Number(lon)});setZoom(17);setFailed(false)}}>Centrar punto</button></div>
 <div className="prgcc-map" ref={box} tabIndex={0} role="region" aria-label="Mapa de ubicación: flechas para desplazar, Enter para seleccionar centro" onKeyDown={key} onPointerDown={start} onPointerMove={motion} onPointerUp={finish} onPointerCancel={()=>{drag.current=null;setOffset({x:0,y:0})}}>
 {tiles.map(t=><img key={t.key} src={t.url} alt="" draggable={false} referrerPolicy="strict-origin-when-cross-origin" onError={()=>setFailed(true)} style={{left:t.left+offset.x,top:t.top+offset.y}}/>)}
 <div className="prgcc-map-cross" aria-hidden="true">+</div>{marker&&<div className="prgcc-map-pin" style={{left:marker.x,top:marker.y}} aria-hidden="true"><span>●</span></div>}
 <a className="prgcc-map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" onPointerDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()}>© OpenStreetMap contributors</a>
 </div>{failed&&<p className="prgcc-error">Algunas imágenes del mapa no están disponibles. Podés ingresar coordenadas manualmente.</p>}
 <div className="prgcc-actions"><button type="button" disabled={disabled} onClick={()=>choose(p.x,p.y)}>Usar centro del mapa</button><button type="button" disabled={disabled||!selected} onClick={()=>onPick('','')}>Quitar ubicación</button></div><small>Arrastrá para navegar y tocá el lugar para marcarlo. El punto no se guarda hasta que confirmes el borrador.</small></>}
 </div>
}
