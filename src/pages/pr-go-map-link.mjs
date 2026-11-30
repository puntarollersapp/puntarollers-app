const pair='(-?\\d+(?:\\.\\d+)?)\\s*,\\s*(-?\\d+(?:\\.\\d+)?)'
function point(lat,lon,source){lat=Number(lat);lon=Number(lon);if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('Coordenadas fuera de rango.');return {lat,lon,source}}
export function parseMapsPoint(input){
 const raw=String(input||'').trim();if(!raw||raw.length>8192)throw Error('Pegá un enlace o coordenadas válidas.');
 const plain=raw.match(new RegExp('^'+pair+'$'));if(plain)return point(plain[1],plain[2],'coordinates');
 let url;try{url=new URL(raw)}catch{throw Error('Pegá el enlace completo de Google Maps.')}
 if(url.protocol!=='https:'||url.username||url.password)throw Error('Usá un enlace HTTPS de Google Maps.');
 const host=url.hostname.toLowerCase();
 if(host==='maps.app.goo.gl'||host==='goo.gl')throw Error('Es un enlace corto. Abrilo en el navegador y copiá la dirección completa, o usá el GPS de este dispositivo.');
 if(!/^(?:(?:www|maps)\.)?google\.(?:com|com\.uy|com\.ar|es)$/.test(host))throw Error('El enlace debe pertenecer a Google Maps.');
 if(!host.startsWith('maps.')&&!url.pathname.startsWith('/maps'))throw Error('El enlace no corresponde a Google Maps.');
 for(const k of ['query','q','ll','destination']){const m=(url.searchParams.get(k)||'').trim().match(new RegExp('^'+pair+'$'));if(m)return point(m[1],m[2],'pin')}
 const path=decodeURIComponent(url.pathname);
 const pin=path.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);if(pin)return point(pin[1],pin[2],'pin');
 const center=path.match(new RegExp('@'+pair+'(?:,|/|$)'));if(center)return point(center[1],center[2],'center');
 throw Error('No encontré coordenadas en el enlace. Usá un enlace con un pin, el GPS o el mapa manual.');
}
