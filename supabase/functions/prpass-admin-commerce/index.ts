import { createClient } from 'npm:@supabase/supabase-js@2.57.0'
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'private, no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'}
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:cors})
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
const date=(v:unknown)=>v===null||(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v))
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
 if(req.method!=='POST')return json({error:'Method not allowed'},405)
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
 if(!token)return json({error:'Unauthorized'},401)
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
 if(!url||!anon||!secret)return json({error:'Unavailable'},503)
 try{
  const auth=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:identity,error:identityError}=await auth.auth.getUser(token)
  if(identityError||!identity.user)return json({error:'Unauthorized'},401)
  const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:profiles,error:profileError}=await db.from('profiles').select('role,acceso_habilitado').eq('auth_user_id',identity.user.id).limit(2)
  if(profileError)return json({error:'Unavailable'},503)
  if(profiles?.length!==1||profiles[0].role!=='admin'||profiles[0].acceso_habilitado===false)return json({error:'Forbidden'},403)
  if(!req.headers.get('content-type')?.includes('application/json'))return json({error:'Invalid request'},415)
  const raw=await req.text()
  if(raw.length>4096)return json({error:'Invalid request'},413)
  let body
  try{body=JSON.parse(raw)}catch{return json({error:'Invalid request'},400)}
  if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Invalid request'},400)
  const action=body.action
  if(action==='list'){
   const [config,merchants,links,catalog,logs,counts,incidents]=await Promise.all([
    db.from('prpass_config').select('catalog_enabled,validation_enabled').eq('singleton',true).single(),
    db.from('prpass_commerce_access').select('id,code,name,state,locked_until,created_at').order('name').limit(500),
    db.from('prpass_commerce_benefits').select('commerce_id,benefit_id,public_visible,valid_from,valid_until').limit(1000),
    db.from('prcard_benefits').select('id,commerce,title,active').order('commerce').limit(1000),
    db.from('prpass_lookup_log').select('id,commerce_id,created_at,event,outcome,masked_document').order('created_at',{ascending:false}).limit(200),
    db.from('prpass_lookup_log').select('id',{head:true,count:'exact'}).eq('event','lookup').gte('created_at',new Date(Date.now()-86400000).toISOString()),
    db.from('prpass_lookup_log').select('id',{head:true,count:'exact'}).in('event',['login_locked','rate_limited']).gte('created_at',new Date(Date.now()-86400000).toISOString())
   ])
   if([config,merchants,links,catalog,logs,counts,incidents].some(x=>x.error))return json({error:'Unavailable'},503)
   return json({config:config.data,merchants:merchants.data,links:links.data,catalog:catalog.data,logs:logs.data,lookups24h:counts.count,incidents24h:incidents.count})
  }
  if(action==='create_benefit'){
   if(!uuid(body.id)||typeof body.title!=='string'||!body.title.trim()||body.title.length>200||typeof body.description!=='string'||body.description.length>2000||typeof body.category!=='string'||body.category.length>120)return json({error:'Invalid request'},400)
   const {data,error}=await db.rpc('prpass_admin_create_benefit',{p_actor:identity.user.id,p_commerce:body.id,p_title:body.title,p_description:body.description,p_category:body.category})
   if(error)return json({error:'Unavailable'},503)
   return data?.status==='ok'?json(data):json({error:'Invalid operation'},409)
  }
  if(!['create','rename','state','rotate','revoke','unlock','benefit'].includes(action))return json({error:'Invalid request'},400)
  if(action!=='create'&&!uuid(body.id))return json({error:'Invalid request'},400)
  if(['create','rename'].includes(action)&&(typeof body.name!=='string'||!body.name.trim()||body.name.length>160))return json({error:'Invalid request'},400)
  if(action==='state'&&!['enabled','paused','retired'].includes(body.state))return json({error:'Invalid request'},400)
  if(body.benefit!==undefined&&body.benefit!==null&&(!Number.isSafeInteger(body.benefit)||body.benefit<=0))return json({error:'Invalid request'},400)
  if(action==='benefit'&&(!Number.isSafeInteger(body.benefit)||typeof body.visible!=='boolean'||!date(body.from??null)||!date(body.until??null)))return json({error:'Invalid request'},400)
  const {data,error}=await db.rpc('prpass_admin_manage',{p_actor:identity.user.id,p_action:action,p_id:body.id??null,p_name:body.name??null,p_state:body.state??null,p_benefit:body.benefit??null,p_visible:body.visible??null,p_from:body.from??null,p_until:body.until??null})
  if(error)return json({error:'Operation unavailable'},503)
  if(data?.status!=='ok')return json({error:data?.status==='conflict'?'Benefit already linked':data?.status==='denied'?'Forbidden':'Invalid operation'},data?.status==='denied'?403:409)
  return json(data)
 }catch{return json({error:'Unavailable'},503)}
})
