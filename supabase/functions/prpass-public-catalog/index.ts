import { createClient } from 'npm:@supabase/supabase-js@2.57.0'
const headers = { 'Access-Control-Allow-Origin':'*', 'Access-Control-Allow-Headers':'apikey, content-type', 'Access-Control-Allow-Methods':'GET, OPTIONS', 'Cache-Control':'no-store', 'Content-Type':'application/json; charset=utf-8', 'X-Content-Type-Options':'nosniff' }
const json = (value: unknown, status=200) => new Response(JSON.stringify(value),{status,headers})
Deno.serve(async(req:Request)=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
  if(req.method!=='GET')return json({error:'Method not allowed'},405)
  const url=Deno.env.get('SUPABASE_URL'), secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if(!url||!secret)return json({available:false,benefits:[]},503)
  try{
    const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}})
    const {data:config,error:configError}=await db.from('prpass_config').select('catalog_enabled').eq('singleton',true).single()
    if(configError)return json({available:false,benefits:[]},503)
    if(config?.catalog_enabled!==true)return json({available:false,benefits:[]})
    const {data,error}=await db.rpc('prpass_catalog')
    if(error||!Array.isArray(data))return json({available:false,benefits:[]},503)
    const benefits=await Promise.all(data.map(async b=>{
      let logo=typeof b.logo==='string'&&b.logo.startsWith('https://')?b.logo:null
      if(b.logo_path){const {data:signed}=await db.storage.from('prpass-commerce-logos').createSignedUrl(b.logo_path,600);logo=signed?.signedUrl??null}
      return {id:b.id,commerce:b.commerce,title:b.title,description:b.description,category:b.category,logo,until:b.until}
    }))
    return json({available:true,benefits})
  }catch{return json({available:false,benefits:[]},503)}
})
