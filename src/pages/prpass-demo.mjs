// Local-only synthetic fixtures. No network, storage, real identity or credentials.
export const DEMO_CODE='pr-demo-2027'
export const DEMO_PIN='20272027'
export const DEMO_COMMERCE='PR Store · Comercio ficticio'
export const DEMO_CASES=[
 {document:'00000000',label:'Habilitada'},
 {document:'00000001',label:'Inhabilitada'},
 {document:'00000002',label:'No encontrada'},
 {document:'00000003',label:'Error de servicio'}
]
export function demoLogin(code,pin){return String(code).trim().toLowerCase()===DEMO_CODE&&pin===DEMO_PIN}
export function demoLookup(document){
 const d=String(document).trim().replace(/[. -]/g,'')
 if(d==='00000000')return {status:'enabled',name:'Titular ficticio PR',document:'****00',benefits:[{title:'15% de descuento (ejemplo)',description:'Beneficio ficticio. No es válido para compras ni canjes.'}]}
 if(d==='00000001')return {status:'disabled'}
 if(d==='00000003')return {status:'unavailable'}
 return {status:'not_found'}
}
