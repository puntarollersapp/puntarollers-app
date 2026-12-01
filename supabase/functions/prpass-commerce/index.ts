import { createClient } from 'npm:@supabase/supabase-js@2.57.0'
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'apikey, content-type, x-prpass-session','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'private, no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'}
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:cors})
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
 if(req.method!=='POST')return json({status:'unavailable'},405)
 if(!req.headers.get('content-type')?.includes('application/json'))return json({status:'unavailable'},415)
 const url=Deno.env.get('SUPABASE_URL'),secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
 if(!url||!secret)return json({status:'unavailable'},503)
 try {
  const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:config,error:configError}=await db.from('prpass_config').select('login_enabled,validation_enabled').eq('singleton',true).single()
  if(configError)return json({status:'unavailable'},503)
  // Keep all identity-bearing operations closed until the release gate is independently approved.
  if(config?.login_enabled!==true)return json({status:'unavailable'})
  const raw=await req.text()
  if(raw.length>1024)return json({status:'unavailable'},413)
  let body
  try{body=JSON.parse(raw)}catch{return json({status:'unavailable'},400)}
  if(!body||typeof body!=='object'||Array.isArray(body))return json({status:'unavailable'},400)
  if(body.action==='status')return json({status:'ready',validation_enabled:config.validation_enabled===true})
  const token=req.headers.get('x-prpass-session')
  let rpc:string,args:Record<string,unknown>
  if(body.action==='login'){
   if(typeof body.code!=='string'||typeof body.pin!=='string'||body.code.length>64||body.pin.length>12)return json({status:'denied'})
   rpc='prpass_login_limited';args={p_code:body.code,p_pin:body.pin}
  }else{
   if(!token||!(/^[0-9a-f]{64}$/).test(token))return json({status:'denied'})
   if(body.action==='session'){rpc='prpass_session';args={p_token:token}}
   else if(body.action==='logout'){rpc='prpass_logout';args={p_token:token}}
   else if(body.action==='validate'){
    if(config.validation_enabled!==true)return json({status:'unavailable'})
    if(typeof body.document!=='string'||body.document.length>20)return json({status:'not_found'})
    rpc='prpass_validate';args={p_token:token,p_document:body.document}
   }else return json({status:'unavailable'},400)
  }
  const {data,error}=await db.rpc(rpc,args)
  if(error)return json({status:'unavailable'},503)
  if(body.action==='logout')return json({status:'ok'})
  return json(data??{status:'unavailable'})
 }catch{return json({status:'unavailable'},503)}
})
