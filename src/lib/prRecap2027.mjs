const TZ='America/Montevideo'
const unavailable=()=>({status:'unavailable'})
const ymd=d=>new Intl.DateTimeFormat('sv-SE',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).format(d)
const step=(day,n)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
// Convert local midnight into UTC using actual timezone offset; never use device TZ.
export function montevideoMidnight(day){
 const nominal=Date.parse(day+'T00:00:00Z');let ts=nominal
 const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
 for(let i=0;i<3;i++){const p=Object.fromEntries(fmt.formatToParts(new Date(ts)).map(x=>[x.type,x.value]));const represented=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);ts+=nominal-represented}
 return new Date(ts).toISOString()
}
export function recapPeriod(mode,now=new Date()){
 const today=ymd(now),month=today.slice(0,7)+'-01',noon=new Date(today+'T12:00:00Z'),monday=step(today,-((noon.getUTCDay()+6)%7)),next=new Date(month+'T12:00:00Z');next.setUTCMonth(next.getUTCMonth()+1)
 return {start:mode==='month'?month:monday,end:mode==='month'?next.toISOString().slice(0,10):step(monday,7),month,today}
}
export function summarizeHomework(data){
 if(data?.status!=='ready'||!Array.isArray(data.duties)||!Array.isArray(data.extra_duties))return {...unavailable(),completed:null,assigned:null}
 const rows=[...data.duties,...data.extra_duties];if(rows.some(r=>!r?.assignment_duty_id))return {...unavailable(),completed:null,assigned:null}
 const unique=new Map(rows.map(r=>[r.assignment_duty_id,r]))
 return {status:'ok',assigned:unique.size,completed:[...unique.values()].filter(r=>r.latest_status==='approved').length}
}
export function summarizeAttendance(data,period,mode){
 if(mode==='month'){const n=data?.[0]?.attendance_count;return data?.[0]?.month_key===period.month.slice(0,7)&&n!==null&&n!==undefined&&Number.isInteger(Number(n))&&Number(n)>=0?{status:'ok',count:Number(n)}:{...unavailable(),count:null}}
 if(!Array.isArray(data)||data.length>=100||data.some(r=>!Number.isFinite(Date.parse(r.starts_at))))return {...unavailable(),count:null}
 const start=Date.parse(montevideoMidnight(period.start)),end=Date.parse(montevideoMidnight(period.end))
 return {status:'ok',count:data.filter(r=>Date.parse(r.starts_at)>=start&&Date.parse(r.starts_at)<end).length}
}
export function summarizeStrava(connection,rows){
 if(connection?.conectado!==true)return {status:connection==null||connection.conectado===false?'not_connected':'unavailable',km:null}
 if(!connection.ultima_sincronizacion||connection.ultimo_error||!Array.isArray(rows)||rows.some(r=>r.distancia_metros===null||r.distancia_metros===undefined||!Number.isFinite(Number(r.distancia_metros))||Number(r.distancia_metros)<0))return {...unavailable(),km:null}
 return {status:'ok',km:rows.reduce((n,r)=>n+Number(r.distancia_metros),0)/1000}
}
