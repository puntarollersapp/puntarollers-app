import { ownerPreviewStatus } from './la-vuelta-preview.js'

const origin = 'https://ycgxnzeaihuwlwfwalom.supabase.co'
const from = '2026-09-25'
const dateUY = (stamp = new Date()) => new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Montevideo',year:'numeric',month:'2-digit',day:'2-digit'}).format(stamp)
const snapshot = {kilometers:2815.406,asOf:'2026-12-13'}

export async function queryNumbers({authorization,apiKey,request=fetch,today=dateUY()}){
 const headers={apikey:apiKey,Authorization:authorization}
 const options={headers,cache:'no-store',redirect:'error'}
 let kilometers=null
 try{
  const result=await request(origin+'/rest/v1/rpc/pr_get_inline_ranking?select=km',{...options,method:'POST',headers:{...headers,'Content-Type':'application/json',Range:'0-499'},body:JSON.stringify({p_start_date:from,p_end_date:today}),signal:AbortSignal.timeout(4500)})
  if(result.ok){
   const rows=await result.json()
   if(Array.isArray(rows)&&rows.length<500&&rows.every(row=>row?.km!=null&&Number.isFinite(Number(row.km))&&Number(row.km)>=0))kilometers=rows.reduce((n,row)=>n+Number(row.km),0)
  }
 }catch{}
 return {from,kilometers:kilometers??snapshot.kilometers,kilometersAsOf:kilometers===null?snapshot.asOf:today,latest:kilometers!==null}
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
