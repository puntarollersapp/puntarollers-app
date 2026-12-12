import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins=new Set(["https://puntarollers.com","https://www.puntarollers.com"]);
function headers(req:Request){
  const origin=req.headers.get("Origin")||"";
  return {
    "Access-Control-Allow-Origin":allowedOrigins.has(origin)?origin:"https://www.puntarollers.com",
    "Vary":"Origin",
    "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods":"POST, OPTIONS",
    "Content-Type":"application/json"
  };
}

Deno.serve(async(req:Request)=>{
  const h=headers(req);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:h});
  if(req.method!=="POST")return new Response(JSON.stringify({error:"method_not_allowed"}),{status:405,headers:h});

  const url=Deno.env.get("SUPABASE_URL")!;
  const anon=Deno.env.get("SUPABASE_ANON_KEY")!;
  const auth=req.headers.get("Authorization")||"";

  const uc=createClient(url,anon,{global:{headers:{Authorization:auth}}});
  const {data:{user}}=await uc.auth.getUser();
  if(!user)return new Response(JSON.stringify({error:"unauthorized"}),{status:401,headers:h});

  const {data:financeRole,error:roleError}=await uc.rpc("pr_finance_role");
  if(roleError||!["director","operator"].includes(financeRole))return new Response(JSON.stringify({error:"forbidden"}),{status:403,headers:h});
  const body=await req.json().catch(()=>null);
  if(!body||typeof body!=="object"||Array.isArray(body))return new Response(JSON.stringify({error:"invalid_body"}),{status:400,headers:h});
  const action=body.action??"create";
  if(action==="delete"){
    if(financeRole!=="director")return new Response(JSON.stringify({error:"admin_only"}),{status:403,headers:h});
    const id=String(body.id||"").trim();
    if(!id.startsWith("tesoreria_"))return new Response(JSON.stringify({error:"treasury_only"}),{status:400,headers:h});
    const {error}=await uc.rpc("pr_tesoreria_excluir",{p_profile_id:id,p_excluir:true});
    if(error)return new Response(JSON.stringify({error:"exclusion_failed"}),{status:409,headers:h});
    return new Response(JSON.stringify({ok:true,excluded:true,id}),{status:200,headers:h});
  }
  const nombre=String(body.nombre||"").trim();
  const telefono=String(body.telefono||"").trim()||null;
  const email=String(body.email||"").trim()||null;
  const monto=Number(body.monto||0);
  const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"America/Montevideo",year:"numeric",month:"2-digit"}).formatToParts(new Date()).map(p=>[p.type,p.value]));
  const currentMonth=parts.year+"-"+parts.month+"-01";
  const periodo=body.periodo??currentMonth;
  if(typeof periodo!=="string"||!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(periodo))return new Response(JSON.stringify({error:"invalid_period"}),{status:400,headers:h});
  if(financeRole!=="director"&&periodo!==currentMonth)return new Response(JSON.stringify({error:"period_not_allowed"}),{status:403,headers:h});

  if(!nombre)return new Response(JSON.stringify({error:"name_required"}),{status:400,headers:h});
  if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return new Response(JSON.stringify({error:"invalid_email"}),{status:400,headers:h});
  if(!Number.isFinite(monto)||monto<=0)return new Response(JSON.stringify({error:"invalid_amount"}),{status:400,headers:h});

  if(action!=="create")return new Response(JSON.stringify({error:"invalid_action"}),{status:400,headers:h});
  const {data,error}=await uc.rpc("pr_finance_create_unpaid_student",{p_nombre:nombre,p_monto:monto,p_periodo:periodo,p_telefono:telefono,p_email:email});
  if(error)return new Response(JSON.stringify({error:"student_create_failed"}),{status:400,headers:h});
  return new Response(JSON.stringify({...data,nombre,monto}),{status:200,headers:h});
});