// CANDIDATE ONLY. Not deployed. Validate role helpers, staging CORS and existing campaign behavior before release.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://puntarollers.com","https://www.puntarollers.com"]);
function headers(req: Request){
  const origin=req.headers.get("Origin")||"";
  return {
    "Access-Control-Allow-Origin": allowedOrigins.has(origin)?origin:"https://www.puntarollers.com",
    "Vary":"Origin",
    "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods":"POST, OPTIONS",
    "Content-Type":"application/json",
  };
}
function previousPeriod(periodo:string){
  const d=new Date(periodo+"T12:00:00Z");
  d.setUTCMonth(d.getUTCMonth()-1);
  return d.toISOString().slice(0,7)+"-01";
}
function inPromoWindow(periodo:string, startsMonth:string, monthsTotal:number){
  const p=new Date(periodo+"T12:00:00Z");
  const s=new Date(startsMonth+"T12:00:00Z");
  const end=new Date(s); end.setUTCMonth(end.getUTCMonth()+Number(monthsTotal||0));
  return p>=s && p<end;
}
Deno.serve(async(req:Request)=>{
  const h=headers(req);
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers:h});
  if(req.method!=="POST") return new Response(JSON.stringify({error:"method_not_allowed"}),{status:405,headers:h});
  const url=Deno.env.get("SUPABASE_URL")!;
  const anon=Deno.env.get("SUPABASE_ANON_KEY")!;
  const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const auth=req.headers.get("Authorization")||"";
  const uc=createClient(url,anon,{global:{headers:{Authorization:auth}}});
  const {data:{user}}=await uc.auth.getUser();
  if(!user) return new Response(JSON.stringify({error:"unauthorized"}),{status:401,headers:h});
  const db=createClient(url,service);
  // Validate the caller against the database's role predicates, not client metadata.
  const [{data:isAdmin,error:adminError},{data:isTreasurer,error:treasurerError}]=await Promise.all([uc.rpc("soy_admin"),uc.rpc("soy_tesoreria")]);
  if(adminError||treasurerError||(!isAdmin&&!isTreasurer)) return new Response(JSON.stringify({error:"forbidden"}),{status:403,headers:h});
  const body=await req.json().catch(()=>null);
  if(!body||typeof body!=="object"||Array.isArray(body))return new Response(JSON.stringify({error:"invalid_body"}),{status:400,headers:h});
  const action=body.action??"sync";
  if(action!=="sync"&&action!=="set")return new Response(JSON.stringify({error:"invalid_action"}),{status:400,headers:h});
  const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"America/Montevideo",year:"numeric",month:"2-digit"}).formatToParts(new Date()).map(p=>[p.type,p.value]));
  const current=parts.year+"-"+parts.month+"-01";
  const periodo=body.periodo??current;
  if(typeof periodo!=="string"||!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(periodo))return new Response(JSON.stringify({error:"invalid_period"}),{status:400,headers:h});
  if((!isAdmin||action==="sync")&&periodo!==current)return new Response(JSON.stringify({error:"period_not_allowed"}),{status:403,headers:h});
  if(action==="sync"){
    const {error:ensureError}=await uc.rpc("pr_asegurar_mensualidades",{p_periodo:periodo});
    if(ensureError)return new Response(JSON.stringify({error:"sync_failed"}),{status:500,headers:h});
  }

  if(action==="set"){
    // El RPC valida la identidad, la cuota pendiente y el bloqueo de pagos acreditados.
    const alumnoId=String(body.alumno_id||"");
    const monto=Number(body.monto);
    if(!alumnoId || !Number.isFinite(monto) || monto<=0) return new Response(JSON.stringify({error:"invalid_amount"}),{status:400,headers:h});
    const {error}=await uc.rpc("pr_finance_set_unpaid_amount",{p_alumno_id:alumnoId,p_periodo:periodo,p_monto:monto});
    if(error) return new Response(JSON.stringify({error:"amount_not_updated"}),{status:409,headers:h});
    return new Response(JSON.stringify({ok:true,alumno_id:alumnoId,monto}),{status:200,headers:h});
  }

  const prev=previousPeriod(periodo);
  const [{data:current,error:ce},{data:previous,error:pe},{data:profiles,error:pre},{data:benefits,error:be}]=await Promise.all([
    db.from("pr_mensualidades").select("id,alumno_id,monto,estado").eq("periodo",periodo),
    db.from("pr_mensualidades").select("alumno_id,monto").eq("periodo",prev),
    db.from("profiles").select("id,email"),
    db.from("pr_campaign_benefits").select("email,campaign_code,discount_percent,starts_month,months_total,active,base_amount,modalidad").eq("campaign_code","ROLLERWEENPR").eq("active",true),
  ]);
  if(ce||pe||pre||be) return new Response(JSON.stringify({error:"sync_failed"}),{status:500,headers:h});

  const prevMap=new Map((previous||[]).map((r:any)=>[r.alumno_id,Number(r.monto||0)]));
  const emailById=new Map((profiles||[]).map((r:any)=>[String(r.id),String(r.email||"").trim().toLowerCase()]));
  const benefitByEmail=new Map((benefits||[]).map((r:any)=>[String(r.email||"").trim().toLowerCase(),r]));
  const copied:any[]=[];
  const promoApplied:any[]=[];

  for(const row of current||[]){
    if(!["pendiente","vencido"].includes(String(row.estado||"").toLowerCase())) continue;
    const email=emailById.get(String(row.alumno_id))||"";
    const benefit:any=benefitByEmail.get(email);
    if(benefit && inPromoWindow(periodo,String(benefit.starts_month).slice(0,10),Number(benefit.months_total||0))){
      const base=Number(benefit.base_amount||0);
      const pct=Number(benefit.discount_percent||10);
      if(base>0){
        const promoAmount=Math.round(base*(1-pct/100));
        const {error}=await db.from("pr_mensualidades").update({monto:promoAmount,observacion:"RollerWeen · ROLLERWEENPR · 10% OFF"}).eq("id",row.id).in("estado",["pendiente","vencido"]).is("fecha_pago",null).eq("monto",row.monto);
        if(!error) promoApplied.push({alumno_id:row.alumno_id,monto:promoAmount});
        continue;
      }
    }
    if(Number(row.monto||0)>0) continue;
    const prior=Number(prevMap.get(row.alumno_id)||0);
    if(prior<=0) continue;
    const {error}=await db.from("pr_mensualidades").update({monto:prior}).eq("id",row.id).in("estado",["pendiente","vencido"]).is("fecha_pago",null).eq("monto",row.monto);
    if(!error) copied.push({alumno_id:row.alumno_id,monto:prior});
  }
  return new Response(JSON.stringify(isAdmin?{ok:true,copied_count:copied.length,promo_applied_count:promoApplied.length}:{ok:true}),{status:200,headers:h});
});