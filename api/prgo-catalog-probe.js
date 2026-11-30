// Preview only, fixed destination, read-only security smoke test; never forwards user credentials.
const endpoint='https://nvrapvbbenyojkjgxfkj.supabase.co/functions/v1/prgo-catalog-admin-staging'
const origin='https://www.puntarollers.com'
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Robots-Tag','noindex, nofollow')
 if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='feat/prgo-control-center-staging'||req.method!=='GET')return res.status(404).json({error:'not_found'})
 const cases=[
  ['anonymous_catalog','/catalog',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"action":"list"}'},401],
  ['anonymous_upload','/artwork',{method:'POST',headers:{'Content-Type':'image/png','X-Filename':'IT-001.png','X-Revision':'0'},body:new Uint8Array([1,2,3])},401],
  ['invalid_token','/catalog',{method:'POST',headers:{Authorization:'Bearer invalid-test-token','Content-Type':'application/json'},body:'{"action":"list"}'},401],
  ['foreign_origin','/catalog',{method:'OPTIONS',headers:{Origin:'https://not-authorized.invalid'}},403],
  ['allowed_preflight','/artwork',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type,x-filename,x-revision,x-replace'}},204],
  ['wrong_method','/catalog',{method:'GET'},405]
 ]
 const results=await Promise.all(cases.map(async([name,path,opts,expected])=>{try{const response=await fetch(endpoint+path,{...opts,signal:AbortSignal.timeout(8000),redirect:'error'});const acao=response.headers.get('access-control-allow-origin');const passed=response.status===expected&&(name!=='allowed_preflight'||acao===origin)&&(name!=='foreign_origin'||!acao);return{name,expected,actual:response.status,passed}}catch{return{name,expected,actual:null,passed:false,error:'upstream_unreachable'}}}))
 return res.status(200).json({scope:'preview-only',passed:results.filter(x=>x.passed).length,total:results.length,results})
}
