import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'

// Public routes only. Descriptions are static and never include account or session data.
export const shareRoutes = [
  {
    "path": "/",
    "slug": "home",
    "title": "Punta Rollers | Escuela de patinaje",
    "description": "La app oficial de Punta Rollers. No es solo patinar. Es pertenecer. Maldonado y Punta del Este.",
    "alt": "Punta Rollers · Temporada 2027 · Escuela de patinaje"
  },
  {
    "path": "/inscripciones-2026",
    "slug": "adultos",
    "title": "Inscripciones de adultos | Punta Rollers",
    "description": "Conocé las modalidades de patinaje para adultos, horarios y disponibilidad en Maldonado y Punta del Este.",
    "alt": "Inscripciones de adultos · Punta Rollers · 2027"
  },
  {
    "path": "/inscripciones-kids-2026",
    "slug": "kids",
    "title": "Inscripciones PR Kids | Punta Rollers",
    "description": "Descubrí las clases de patinaje para niños de Punta Rollers y consultá cómo inscribirte.",
    "alt": "PR Kids · Inscripciones · Punta Rollers · 2027"
  },
  {
    "path": "/personalizadas",
    "slug": "personalizadas",
    "title": "Clases personalizadas | Punta Rollers",
    "description": "Entrenamiento de patinaje a tu medida. Consultá los turnos y reservá tu clase individual.",
    "alt": "Clases personalizadas · Punta Rollers · 2027"
  }
]
const host='https://www.puntarollers.com'
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const tag=(kind,key,value)=>`<meta ${kind}="${key}" content="${escape(value)}" />`
export function shareHtml(base,route,{canonical=true}={}){
  const image=host+'/share-2027/'+route.slug+'.jpg'
  const metadata=[
    tag('name','description',route.description),
    tag('property','og:type','website'),
    tag('property','og:site_name','Punta Rollers'),
    tag('property','og:title',route.title),
    tag('property','og:description',route.description),
    tag('property','og:url',host+route.path),
    tag('property','og:image',image),
    tag('property','og:image:secure_url',image),
    tag('property','og:image:type','image/jpeg'),
    tag('property','og:image:width','1200'),
    tag('property','og:image:height','630'),
    tag('property','og:image:alt',route.alt),
    tag('name','twitter:card','summary_large_image'),
    tag('name','twitter:title',route.title),
    tag('name','twitter:description',route.description),
    tag('name','twitter:image',image),
    tag('name','twitter:image:alt',route.alt),
    canonical?`<link rel="canonical" href="${host+route.path}" />`:'',
    `<title>${escape(route.title)}</title>`,
  ].filter(Boolean).join('\n    ')
  // Replace the authored generic metadata while retaining Vite's entire processed shell.
  let html=base.replace(/<meta\s+(?:property="og:[^"]+"|name="(?:twitter:[^"]+|description)")\s+content="[^"]*"\s*\/?>(?:\r?\n[ \t]*)?/gi,'')
    .replace(/<title>[^<]*<\/title>/i,metadata)
  return html
}
export function emitSharePreviews(outDir){
  const base=readFileSync(resolve(outDir,'index.html'),'utf8')
  const output=resolve(outDir,'share-meta')
  mkdirSync(output,{recursive:true})
  for(const route of shareRoutes){
    writeFileSync(resolve(output,route.slug+'.html'),shareHtml(base,route))
  }
  // Generic SPA fallback gets the new brand image too, WITHOUT assigning homepage canonical to unrelated pages.
  writeFileSync(resolve(outDir,'index.html'),shareHtml(base,shareRoutes[0],{canonical:false}))
}
