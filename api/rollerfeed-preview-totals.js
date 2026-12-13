import { ownerPreviewStatus } from './la-vuelta-preview.js'

const origin = 'https://ycgxnzeaihuwlwfwalom.supabase.co'
const from = '2026-09-25'
const dateUY = (stamp = new Date()) => new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Montevideo',year:'numeric',month:'2-digit',day:'2-digit'}).format(stamp)
const snapshot = {students:67,kilometers:2815.406,asOf:'2026-12-13'}

export async function queryNumbers({authorization,apiKey,request=fetch,today=dateUY()}){
 const headers={apikey:apiKey,Authorization:authorization}
 const options={headers,cache:'no-store',redirect:'error'}
 const [studentData,kmData]=await Promise.allSettled([
  (async()=>{
   const result=await request(origin+'/rest/v1/profiles?select=id&role=eq.alumno&estado=eq.Activo&auth_user_id=not.is.null',{...options,method:'HEAD',headers:{...headers,Prefer:'count=exact',Range:'0-0'},signal:AbortSignal.timeout(4500)})
   const total=result.headers.get('content-range')?.match(/\/(\d+)$/)?.[1]
   return result.ok&&total!==undefined?Number(total):null
  })(),
  (async()=>{
   const result=await request(origin+'/rest/v1/rpc/pr_get_inline_ranking?select=km',{...options,method:'POST',headers:{...headers,'Content-Type':'application/json',Range:'0-499'},body:JSON.stringify({p_start_date:from,p_end_date:today}),signal:AbortSignal.timeout(4500)})
   if(!result.ok)return null
   const rows=await result.json()
   if(!Array.isArray(rows)||rows.length>=500||rows.some(row=>row?.km==null||!Number.isFinite(Number(row.km))||Number(row.km)<0))return null
   return rows.reduce((n,row)=>n+Number(row.km),0)
  })(),
 ])
 const students=studentData.status==='fulfilled'?studentData.value:null
 const kilometers=kmData.status==='fulfilled'?kmData.value:null
 return {
  from,students:students??snapshot.students,kilometers:kilometers??snapshot.kilometers,
  studentsAsOf:students===null?snapshot.asOf:today,kilometersAsOf:kilometers===null?snapshot.asOf:today,
  latest:students!==null&&kilometers!==null
 }
}
export async function serveRollerFeedNumbers(req,res,{guard=ownerPreviewStatus,query=queryNumbers}={}){
 res.setHeader('Cache-Control','private, no-store, max-age=0')
 res.setHeader('CDN-Cache-Control','no-store')
 res.setHeader('Vary','Authorization')
 res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive')
 const authorization=req.headers?.authorization,apiKey=process.env.VITE_SUPABASE_ANON_KEY
 const status=await guard({method:req.method,authorization,apiKey})
 if(status===405)res.setHeader('Allow','GET')
 if(status!==200)return res.status(status).json({error:'Contadores no disponibles.'})
 return res.status(200).json(await query({authorization,apiKey}))
}
export default async function handler(req,res){return serveRollerFeedNumbers(req,res)}
