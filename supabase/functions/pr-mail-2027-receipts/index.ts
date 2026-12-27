import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
import {processReceipt} from "../_shared/pr-mail-2027-worker.mjs";

function equal(a:string,b:string){if(a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;}
Deno.serve(async req=>{
 const origin=req.headers.get('Origin')||'',allowed=new Set(['https://puntarollers.com','https://www.puntarollers.com']);
 const headers={'content-type':'application/json','cache-control':'no-store','access-control-allow-origin':allowed.has(origin)?origin:'https://www.puntarollers.com','access-control-allow-headers':'authorization,x-client-info,apikey,content-type','access-control-allow-methods':'POST,OPTIONS','vary':'Origin'};
 const answer=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(origin&&!allowed.has(origin))return answer({error:'origin'},403);
 if(req.method!=='POST')return answer({error:'method'},405);
 const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'',authorization=req.headers.get('Authorization')||'';
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),resend=Deno.env.get('RESEND_API_KEY');
 if(!url||!anon||!key||!resend)return answer({error:'not_configured'},503);
 const service=equal(authorization,'Bearer '+key);
 if(!service){
  try{
   const uc=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
   const {data:{user},error}=await uc.auth.getUser();if(error||!user)return answer({error:'unauthorized'},401);
   const {data:role,error:roleError}=await uc.rpc('pr_finance_role');
   if(roleError||!['director','operator'].includes(role))return answer({error:'forbidden'},403);
  }catch{return answer({error:'unauthorized'},401);}
 }
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 async function rpc(name:string,args:Record<string,unknown>){const {data,error}=await db.rpc(name,args);if(error)throw Error('rpc_failed');return data;}
 const io={
  source:(j:any)=>rpc('pr_mail_2027_receipt_source',{p_id:j.id,p_token:j.lease_token}),
  prepare:(j:any,message:any)=>rpc('pr_mail_2027_prepare',{p_id:j.id,p_token:j.lease_token,p_message:message}),
  complete:(j:any,state:string,provider:string|null,reason:string|null)=>rpc('pr_mail_2027_complete',{p_id:j.id,p_token:j.lease_token,p_state:state,p_provider:provider,p_reason:reason}),
  send:async (m:any,idempotency:string)=>{
    const resp=await fetch('https://api.resend.com/emails',{method:'POST',headers:{authorization:'Bearer '+resend,'content-type':'application/json','Idempotency-Key':idempotency},body:JSON.stringify({from:'Punta Rollers Tesorería <tesoreria@puntarollers.com>',to:[m.to],subject:m.subject,html:m.html,text:m.text}),signal:AbortSignal.timeout(12000)});
    if(!resp.ok)return {permanent:resp.status<500&&![408,409,429].includes(resp.status)};
    const result=await resp.json();
    return {id:typeof result.id==='string'&&result.id.length<=128?result.id:null};
  }
 };
 try{
  const jobs=await rpc('pr_mail_2027_claim_receipts',{p_limit:5});
  const counts:Record<string,number>={};
  for(const j of jobs||[]){const status=await processReceipt(j,io);counts[status]=(counts[status]||0)+1;}
  // Never reveal delivery counts to the operator (payments registered by director are private).
  return answer(service?{counts}:{ok:true});
 }catch{return answer({error:'worker_unavailable'},503);}
});
