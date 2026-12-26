import {ecosystemDayKey} from '../../lib/ecosystemActivity.js'
export function routeScale(rows){const n=Math.max(0,...rows.map(r=>Number(r.km)||0));if(!n)return 10;if(n<1)return 1;const magnitude=10**Math.floor(Math.log10(n/5));const step=([1,2,2.5,4,5,10].find(t=>t*magnitude>=n/5)||10)*magnitude;return 5*step}
// A smooth, deliberately non-geographical winding ribbon. The vertical position
// still depends solely on verified monthly kilometres.
export function routeX(p){
 const knots=[[0,34],[.10,46],[.24,57],[.35,61],[.46,71],[.54,66],[.65,49],[.77,34],[.85,43],[.94,61],[1,71]]
 const v=Math.max(0,Math.min(1,p))
 for(let i=1;i<knots.length;i++)if(v<=knots[i][0]){
  const [a,x]=knots[i-1],[b,y]=knots[i],t=(v-a)/(b-a),e=t*t*(3-2*t)
  return x+(y-x)*e
 }
 return 71
}
export const routePalette=[[0,'#ff3f1c'],[.23,'#ff7920'],[.43,'#ffdf24'],[.61,'#dfff00'],[.80,'#51eb9d'],[1,'#00c8ff']]
export function routeColor(p){
 const v=Math.max(0,Math.min(1,p))
 for(let i=1;i<routePalette.length;i++)if(v<=routePalette[i][0]){
  const [a,lo]=routePalette[i-1],[b,hi]=routePalette[i],t=(v-a)/(b-a)
  const channels=[1,3,5].map(j=>Math.round(parseInt(lo.slice(j,j+2),16)*(1-t)+parseInt(hi.slice(j,j+2),16)*t))
  return '#'+channels.map(c=>c.toString(16).padStart(2,'0')).join('')
 }
 return routePalette.at(-1)[1]
}
export function routeCallouts(rows,scale,expanded=false){
 const ordered=[...rows].sort((a,b)=>Number(a.km)-Number(b.km)||String(a.name).localeCompare(String(b.name),'es-UY'))
 // In the compact graph only group physically close labels; exact dots are
 // always rendered. The detailed view gives every normal class member a photo.
 const groups=[]
 for(const row of ordered){
  const group=groups.at(-1)
  if(!expanded&&group&&Math.abs(Number(row.km)-Number(group[0].km))/scale<.055)group.push(row)
  else groups.push([row])
 }
 const plotHeight=Math.max(expanded?640:530,Math.ceil(groups.length/2)*88+55),gap=86/plotHeight,pad=Math.max(.04,43/plotHeight)
 const lanes=[[],[]]
 groups.forEach((group,index)=>{
  const actual=Math.max(0,Math.min(1,Number(group[0].km)/scale))
  lanes[index%2].push({group,actual,display:actual,side:index%2})
 })
 for(const lane of lanes){
  for(let i=0;i<lane.length;i++)lane[i].display=Math.max(pad,lane[i].actual,i?lane[i-1].display+gap:0)
  for(let i=lane.length-1;i>=0;i--)lane[i].display=Math.min(1-pad,lane[i].display,i<lane.length-1?lane[i+1].display-gap:1)
 }
 return {plotHeight,markers:lanes.flat().sort((a,b)=>a.actual-b.actual||a.side-b.side)}
}
export function routeClusters(rows,scale){const sorted=[...rows].sort((a,b)=>Number(a.km)-Number(b.km)||String(a.name).localeCompare(String(b.name),'es-UY'));const groups=[];for(const r of sorted){const g=groups.at(-1);if(g&&Math.abs(Number(r.km)-Number(g[0].km))/scale<.095)g.push(r);else groups.push([r])}return groups}
export function personalSummary(rows,month){const sum=(r,k)=>r.reduce((s,a)=>s+(Number(a[k])||0),0);const m=rows.filter(r=>ecosystemDayKey(r.fecha_inicio).slice(0,7)===month);const c=m.filter(a=>a.calorias!=null&&Number.isFinite(Number(a.calorias))&&Number(a.calorias)>=0),t=m.filter(a=>a.tiempo_movimiento_segundos!=null&&Number.isFinite(Number(a.tiempo_movimiento_segundos))&&Number(a.tiempo_movimiento_segundos)>=0);return {totalKm:sum(rows,'distancia_metros')/1000,monthKm:sum(m,'distancia_metros')/1000,totalCount:rows.length,monthCount:m.length,calories:sum(c,'calorias'),calorieCount:c.length,minutes:sum(t,'tiempo_movimiento_segundos')/60,timeCount:t.length}}
