// Only document-local, known PR navigation entries. Never walk blindly back
// into a login redirect, another tab's history, or an external website.
export function createPrBackHistory(){
 const entries=new Map()
 let owner=null
 return {
  record(authId,index,path,action){
   if(owner!==authId){entries.clear();owner=authId}
   if(!authId||!Number.isInteger(index)||index<0)return
   if(action==='PUSH')for(const key of entries.keys())if(key>=index)entries.delete(key)
   entries.set(index,path)
   if(entries.size>100)entries.delete(entries.keys().next().value)
  },
  previous(authId,index){
   if(!authId||authId!==owner||!Number.isInteger(index)||index<1)return null
   const path=entries.get(index-1)
   return typeof path==='string'&&path.startsWith('/')&&!path.startsWith('//')&&!/^\/(?:login|app\/strava\/callback)(?:[/?#]|$)/.test(path)?path:null
  }
 }
}
export const prBackHistory=createPrBackHistory()
export function prBackFallback(path){
 if(path.startsWith('/app/ecosistema/'))return '/app/ecosistema'
 if(path.startsWith('/app/comunidad/perfil/'))return '/app/comunidad'
 if(path.startsWith('/app/rollermap/lugar/'))return '/app/rollermap'
 if(path.startsWith('/admin/alumnos/'))return '/admin/alumnos'
 if(path.startsWith('/admin/')||path==='/tesoreria')return '/admin'
 if(path==='/app/actividad')return '/app/perfil'
 if(path==='/app/qr-id')return '/app/mi-pr'
 if(path==='/app/perfil'||path==='/admin')return '/app/actividad'
 return '/app/perfil'
}
// These routes have their own frame instead of AppLayout, including public
// pages visited from an authenticated owner session.
const standalone=new Set(['/kids','/pr-awards','/app/qr-id','/app/conversometro','/admin/conversometro','/admin/somos-pr','/admin/smart-pass','/admin/equipamiento','/admin/inscripciones-2026','/admin/kids-solicitudes','/admin/nuevos-accesos','/admin/tesoreria','/tesoreria','/admin/personalizadas','/admin/emails','/admin/emails/rollerween','/admin/pr-awards','/somos-pr','/prcard-demo','/pr-pass','/pr-pass/comercios','/rollerfeed','/inscripciones-2027','/inscripciones-kids-2027','/clinica-miguel-septiembre','/clinica-septiembre-2026','/clinica-septiembre-2026/diploma','/clinica-septiembre-2026/resultados','/clinica-miguel-octubre','/personalizadas','/bienvenido','/alianza','/cuponeras','/pasaporte-kids','/club-sellos-kids','/uniformes','/tracking','/terminos','/rollermap'])
export const hasStandaloneOwnerBar=path=>standalone.has(path)||path.startsWith('/rollermap/lugar/')||path.startsWith('/t/')||path.startsWith('/pass/')
