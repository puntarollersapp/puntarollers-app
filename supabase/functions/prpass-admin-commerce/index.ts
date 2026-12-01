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
  const {data:allowed,error:permissionError}=await db.rpc('prpass_is_admin',{p_actor:identity.user.id})
  if(permissionError)return json({error:'Unavailable'},503)
  if(allowed!==true)return json({error:'Forbidden'},403)
  if(req.headers.get('content-type')?.includes('multipart/form-data')){
   const declared=Number(req.headers.get('content-length')||0)
   if(declared>1100000)return json({error:'File too large'},413)
   const form=await req.formData(),merchant=form.get('commerce'),benefit=Number(form.get('benefit')),file=form.get('logo')
   if(!uuid(merchant)||!Number.isSafeInteger(benefit)||benefit<=0||!(file instanceof File)||file.type!=='image/png'||file.size<33||file.size>1048576)return json({error:'Invalid logo'},400)
   const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer)
   if(![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)||String.fromCharCode(...bytes.slice(12,16))!=='IHDR'||view.getUint32(16)<1||view.getUint32(20)<1||view.getUint32(16)>1024||view.getUint32(20)>1024)return json({error:'Invalid PNG'},400)
   const objectPath=merchant+'/'+crypto.randomUUID()+'.png'
   const bucket=db.storage.from('prpass-commerce-logos')
   const {error:uploadError}=await bucket.upload(objectPath,bytes,{contentType:'image/png',cacheControl:'0',upsert:false})
   if(uploadError)return json({error:'Upload unavailable'},503)
   const {data:changed,error:changeError}=await db.rpc('prpass_admin_logo',{p_actor:identity.user.id,p_commerce:merchant,p_benefit:benefit,p_path:objectPath})
   if(changeError||changed?.status!=='ok'){await bucket.remove([objectPath]);return json({error:'Logo not saved'},409)}
   if(changed.old_path&&changed.old_path!==objectPath)await bucket.remove([changed.old_path])
   return json({status:'ok'})
  }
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
    db.from('prpass_commerce_benefits').select('commerce_id,benefit_id,public_visible,valid_from,valid_until,logo_path').limit(1000),
    db.from('prcard_benefits').select('id,commerce,title,active').order('commerce').limit(1000),
    db.from('prpass_lookup_log').select('id,commerce_id,created_at,event,outcome,masked_document').order('created_at',{ascending:false}).limit(200),
    db.from('prpass_lookup_log').select('id',{head:true,count:'exact'}).eq('event','lookup').gte('created_at',new Date(Date.now()-86400000).toISOString()),
    db.from('prpass_lookup_log').select('id',{head:true,count:'exact'}).in('event',['login_locked','rate_limited']).gte('created_at',new Date(Date.now()-86400000).toISOString())
   ])
   if([config,merchants,links,catalog,logs,counts,incidents].some(x=>x.error))return json({error:'Unavailable'},503)
   const safeLinks=await Promise.all((links.data||[]).map(async l=>{const {logo_path,...rest}=l;if(!logo_path)return {...rest,logo:null};const {data:signed}=await db.storage.from('prpass-commerce-logos').createSignedUrl(logo_path,120);return {...rest,logo:signed?.signedUrl??null}}))
   return json({config:config.data,merchants:merchants.data,links:safeLinks,catalog:catalog.data,logs:logs.data,lookups24h:counts.count,incidents24h:incidents.count})
  }
  if(action==='disclosure'){
   if(typeof body.document!=='string'||!(/^[0-9. -]{7,20}$/).test(body.document)||!['inspect','grant','revoke'].includes(body.operation))return json({error:'Invalid request'},400)
   if(body.operation==='grant'&&(!['adult_self','verified_guardian'].includes(body.kind)||typeof body.evidence!=='string'||!(/^[A-Za-z0-9_-]{8,80}$/).test(body.evidence)||!date(body.expires)||!body.expires))return json({error:'Invalid request'},400)
   const {data,error}=await db.rpc('prpass_admin_disclosure',{p_actor:identity.user.id,p_document:body.document,p_action:body.operation,p_kind:body.kind??null,p_evidence:body.evidence??null,p_expires:body.expires??null})
   if(error)return json({error:'Unavailable'},503)
   if(data?.status==='not_found')return json({status:'not_found'})
   if(data?.status!=='ok')return json({error:'Invalid or unauthorized disclosure operation'},409)
   return json(data)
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
