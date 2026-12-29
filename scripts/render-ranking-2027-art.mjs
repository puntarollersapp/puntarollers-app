import sharp from 'sharp'
import {mkdirSync} from 'node:fs'
import {routeX,routePalette} from '../src/features/la-vuelta/rankingMetrics.js'
// Static, data-independent artwork derived from the original relief and emblems.
// The browser draws only actual positions and connectors; no large SVG clipping,
// filter or continuously animated SVG layer is needed while scrolling.
const output=new URL('../public/ranking-2027/',import.meta.url)
mkdirSync(output,{recursive:true})
const points=Array.from({length:201},(_,i)=>[routeX(i/200),100-i/2])
const line=points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+','+y.toFixed(2)).join(' ')
const surface=line+' Q 75,-1 75,2 L 76,98 C 74,105 47,107 34,100 Z'
const contours=Array.from({length:155},(_,i)=>{
 const p=i/154,y=100-p*100,x=routeX(p),span=Math.max(0,76-x),bow=1.6+3.4*Math.sin(p*Math.PI)**2
 return `<path d="M ${x-1},${y} C ${x+span*.22},${y+bow*.45} ${x+span*.53},${y+bow} 76,${y+bow*.72}" fill="none" stroke="#17170c" stroke-opacity="${i%5===0?.39:.23}" stroke-width=".062"/>`
}).join('')
const stops=routePalette.map(([p,c])=>`<stop offset="${p}" stop-color="${c}"/>`).join('')
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="648" height="1400" viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="color" x1="0%" y1="100%" x2="0%" y2="0%">${stops}</linearGradient><linearGradient id="light" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0" stop-color="#090c08" stop-opacity=".01"/><stop offset=".38" stop-color="#fff" stop-opacity=".18"/><stop offset=".75" stop-color="#fff" stop-opacity=".025"/><stop offset="1" stop-color="#0c110e" stop-opacity=".38"/></linearGradient><clipPath id="clip"><path d="${surface}"/></clipPath></defs><path d="${surface}" fill="url(#color)"/><path d="${surface}" fill="url(#light)"/><g clip-path="url(#clip)">${contours}</g><path d="M75 2L76 98Q74 104 63 105" stroke="#101811" stroke-opacity=".29" stroke-width=".3" fill="none"/><path d="${line}" fill="none" stroke="#111411" stroke-width="2.1" stroke-linecap="round"/><path d="${line}" fill="none" stroke="url(#color)" stroke-width="1.5" stroke-linecap="round"/><path d="${line}" fill="none" stroke="#fff" stroke-opacity=".43" stroke-width=".22" stroke-linecap="round"/></svg>`
await sharp(Buffer.from(svg)).webp({quality:91,alphaQuality:100}).toFile(new URL('relief.webp',output).pathname)
const levels=[['#ffb35f','M13 2 4 14h7l-1 8 10-12h-7z'],['#c8ff59','M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z'],['#80e8f6','M5 22V3m0 0c5-3 9 3 15 0v12c-6 3-10-3-15 0']]
for(let i=0;i<levels.length;i++){
 const [color,icon]=levels[i]
 const badge=`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="318" viewBox="0 0 100 106"><defs><radialGradient id="halo"><stop offset=".65" stop-color="${color}" stop-opacity="0"/><stop offset=".82" stop-color="${color}" stop-opacity=".15"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><radialGradient id="core"><stop stop-color="#29382b"/><stop offset="1" stop-color="#0a100d"/></radialGradient><linearGradient id="metal" x2=".7" y2="1"><stop stop-color="#323d32"/><stop offset="1" stop-color="#111a15"/></linearGradient></defs><path d="M50 5 87 23 90 66 50 96 10 66 13 23Z" fill="url(#metal)" stroke="${color}" stroke-opacity=".85" stroke-width="1.2"/><path d="M50 12 80 27 83 63 50 88 17 63 20 27Z" fill="${color}" fill-opacity=".12" stroke="${color}" stroke-opacity=".35"/><path d="M5 38H16M5 46H13M84 38H95M87 46H95M33 91 50 103 67 91M50 5v6M13 23l5 3m69-3-5 3" stroke="${color}" stroke-opacity=".7" fill="none" stroke-width="1.5" stroke-linecap="round"/><circle cx="50" cy="49" r="39" fill="url(#halo)"/><circle cx="50" cy="49" r="30" stroke="${color}" stroke-opacity=".32" stroke-width="5" fill="none"/><circle cx="50" cy="49" r="22" fill="url(#core)" stroke="#101611"/><path d="${icon}" transform="translate(35.8 34.8) scale(1.18)" fill="none" stroke="${color}" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"/></svg>`
 await sharp(Buffer.from(badge)).webp({quality:95,alphaQuality:100}).toFile(new URL('badge-'+i+'.webp',output).pathname)
}
