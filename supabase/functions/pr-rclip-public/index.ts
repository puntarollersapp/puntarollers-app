// New public resource endpoint. The unguessable per-clip token is checked
// by a service-only RPC before the private object can receive a signed URL.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4'
const originSet=new Set(['https://www.puntarollers.com','https://puntarollers.com'])
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const keyNames=new Set(['heart','fire','skate','clap'])
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('origin')||''
 const headers:Record<string,string>={'Content-Type':'application/json','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Origin','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'}
 if(originSet.has(origin))headers['Access-Control-Allow-Origin']=origin
 const respond=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers})
 if(origin&&!originSet.has(origin))return respond({error:'Enlace no disponible'},403)
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 if(req.method!=='POST')return respond({error:'Método no disponible'},405)
 try{
  const reader=req.body?.getReader()
  if(!reader)return respond({error:'Solicitud no válida'},400)
  let size=0,raw='';const decoder=new TextDecoder()
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1024){await reader.cancel();return respond({error:'Solicitud no válida'},400)}raw+=decoder.decode(value,{stream:true})}
  raw+=decoder.decode()
  const b=JSON.parse(raw)
  if(typeof b?.token!=='string'||!uuid.test(b.token)||typeof b?.guest!=='string'||!uuid.test(b.guest)||!['load','view','react'].includes(b.action)|| (b.action==='react'&&b.reaction!==null&&!keyNames.has(b.reaction)))return respond({error:'Solicitud no válida'},400)
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const url=Deno.env.get('SUPABASE_URL')
  if(!key||!url)return respond({error:'Servicio no disponible'},503)
  // HMAC pseudonyms avoid retaining IP addresses or client IDs in the database.
  const secret=await crypto.subtle.importKey('raw',new TextEncoder().encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',secret,new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('')
  const network=(req.headers.get('x-real-ip')||req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()||'unknown').slice(0,100)
  const token=b.token.toLowerCase(),visitor=b.guest.toLowerCase()
  const [guest,ip]=await Promise.all([hash('rclip-guest:'+token+':'+visitor),hash('rclip-network:'+token+':'+network)])
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data,error}=await db.rpc('pr_rclips_guest_access',{p_token:token,p_guest:guest,p_network:ip,p_action:b.action,p_reaction:b.action==='react'?b.reaction:null})
  if(error)return respond({error:'No se pudo abrir el clip'},503)
  if(!data)return respond({error:'Enlace no disponible'},404)
  const {media_path,...publicData}=data
  if(b.action==='load'){
   if(data.limited)return respond({error:'Hay muchas solicitudes. Esperá un momento.'},429)
   if(typeof media_path!=='string')return respond({error:'Enlace no disponible'},404)
   const {data:signed,error:signError}=await db.storage.from('pr-social-videos').createSignedUrl(media_path,120)
   if(signError||!signed?.signedUrl)return respond({error:'Video no disponible'},404)
   return respond({...publicData,video_url:signed.signedUrl})
  }
  return respond(publicData)
 }catch{return respond({error:'Solicitud no válida'},400)}
})
