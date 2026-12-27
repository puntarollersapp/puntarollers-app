import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
const allowed=new Set(['https://www.puntarollers.com','https://puntarollers.com']);
const encoder=new TextEncoder();
function code(){
 // unbiased 8-digit random value; no Math.random.
 const buf=new Uint32Array(1);let x:number;
 do{crypto.getRandomValues(buf);x=buf[0];}while(x>=4200000000);
 return String(x%100000000).padStart(8,'0');
}
async function hash(secret:string,user:string,id:string,c:string){
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return [...new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(user+':'+id+':'+c)))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
Deno.serve(async req=>{
 const origin=req.headers.get('Origin')||'';
 const headers={'content-type':'application/json','cache-control':'no-store','access-control-allow-origin':allowed.has(origin)?origin:'https://www.puntarollers.com','access-control-allow-headers':'authorization,x-client-info,apikey,content-type','access-control-allow-methods':'POST,OPTIONS','vary':'Origin'};
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST'||(origin&&!allowed.has(origin)))return reply({status:'unavailable'},405);
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),resend=Deno.env.get('RESEND_API_KEY');
 if(!url||!anon||!key||!resend)return reply({status:'disabled'});
 try{
 const client=createClient(url,anon,{global:{headers:{Authorization:req.headers.get('Authorization')||''}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await client.auth.getUser();
 if(error||!user)return reply({status:'unavailable'},401);
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 async function rpc(name:string,args:Record<string,unknown>){const {data,error}=await db.rpc(name,args);if(error)throw Error('rpc_failed');return data;}
 const {data:cfg,error:cfgError}=await db.from('pr_mail_2027_config').select('contact_verification_enabled,contact_hash_secret').eq('singleton',true).maybeSingle();
 if(cfgError||!cfg?.contact_verification_enabled||typeof cfg.contact_hash_secret!=='string'||cfg.contact_hash_secret.length<60)return reply({status:'disabled'});
 const secret=cfg.contact_hash_secret;
 const b=await req.json();
 if(b.action==='status'){const r=await rpc('pr_mail_2027_contact_profile',{p_user:user.id});return reply({status:r.status,email:r.email});}
 if(b.action==='start'){
  const c=code(),id=crypto.randomUUID(),digest=await hash(secret,user.id,id,c);
  const result=await rpc('pr_mail_2027_contact_start',{p_user:user.id,p_challenge:id,p_hash:digest});
  if(result.status!=='started')return reply({status:result.status});
  // No name, membership, payment, identity or private school data in this email.
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{authorization:'Bearer '+resend,'content-type':'application/json','Idempotency-Key':'pr-contact-2027/'+id},body:JSON.stringify({from:'Punta Rollers Tesorería <tesoreria@puntarollers.com>',to:[result.email],subject:'Confirmá tu correo',text:'Código de confirmación: '+c+'\nVence en 15 minutos. Si no solicitaste verificar este correo, ignorá este mensaje. Nunca compartas el código.'}),signal:AbortSignal.timeout(12000)});
  if(!response.ok)return reply({status:'unavailable'});
  return reply({status:'started',challenge:id});
 }
 if(b.action==='confirm'){
  if(typeof b.challenge!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(b.challenge)||typeof b.code!=='string'||!/^[0-9]{8}$/.test(b.code))return reply({status:'invalid'});
  const r=await rpc('pr_mail_2027_contact_confirm',{p_user:user.id,p_challenge:b.challenge,p_hash:await hash(secret,user.id,b.challenge,b.code)});
  // Verified contact can release a held receipt. No address or arbitrary payment ID passed.
  if(r.status==='verified') {
   try { await fetch(url+'/functions/v1/pr-mail-2027-receipts',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(12000)}); } catch {}
  }
  return reply({status:r.status});
 }
 return reply({status:'unavailable'},400);
 }catch{return reply({status:'unavailable'});}
});
