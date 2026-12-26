// Reuse a single formatter when processing large activity histories.
const uyDate=new Intl.DateTimeFormat('en-US',{timeZone:'America/Montevideo',year:'numeric',month:'2-digit',day:'2-digit'})
const ecosystemDayKey=value=>{const d=new Date(value);if(!Number.isFinite(d.getTime()))return '';const parts=uyDate.formatToParts(d);return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-')}

// Calendar periods are based on Uruguay dates, not the browser timezone.
// Inputs have already been validated and deduplicated by existing data readers.
const dayDate = key => new Date(key+'T12:00:00Z')
export function dateOffset(key,offset){
 const d=dayDate(key);d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)
}
export function ecosystemPeriod(rows,days,now=new Date()){
 const end=ecosystemDayKey(now),start=dateOffset(end,1-days)
 const buckets=Array.from({length:days},(_,i)=>({key:dateOffset(start,i),meters:0,count:0}))
 const byDay=new Map(buckets.map(b=>[b.key,b]))
 for(const row of rows){const b=byDay.get(ecosystemDayKey(row.fecha_inicio));if(b){b.meters+=Number(row.distancia_metros)||0;b.count++}}
 return {start,end,buckets,meters:buckets.reduce((n,b)=>n+b.meters,0),count:buckets.reduce((n,b)=>n+b.count,0),activeDays:buckets.filter(b=>b.count>0).length}
}
export function ecosystemMonths(rows,now=new Date(),length=6){
 const today=ecosystemDayKey(now),[year,month]=today.split('-').map(Number)
 const months=Array.from({length},(_,i)=>({key:new Date(Date.UTC(year,month-length+i,1)).toISOString().slice(0,7),meters:0,count:0,days:0,dateKeys:new Set()}))
 const map=new Map(months.map(m=>[m.key,m]))
 for(const row of rows){const key=ecosystemDayKey(row.fecha_inicio),m=map.get(key.slice(0,7));if(m){m.meters+=Number(row.distancia_metros)||0;m.count++;m.dateKeys.add(key)}}
 return months.map(({dateKeys,...m})=>({...m,days:dateKeys.size,current:m.key===today.slice(0,7)}))
}
export function comparableMonthTrend(rows,now=new Date()){
 const today=ecosystemDayKey(now),[y,m,d]=today.split('-').map(Number)
 const previous=new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,7)
 const current=today.slice(0,7),prevLast=new Date(Date.UTC(y,m-1,0)).getUTCDate(),cutoff=Math.min(d,prevLast)
 const sums={current:0,previous:0}
 for(const r of rows){const key=ecosystemDayKey(r.fecha_inicio);if(Number(key.slice(8,10))>cutoff)continue;const mo=key.slice(0,7);if(mo===current)sums.current+=Number(r.distancia_metros)||0;if(mo===previous)sums.previous+=Number(r.distancia_metros)||0}
 return {...sums,cutoff,percent:sums.previous>0?(sums.current-sums.previous)/sums.previous*100:null}
}
