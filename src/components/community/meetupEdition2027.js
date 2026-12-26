export const MEETUP_LEVELS_2027=[
 ['todos','Todos los niveles'],
 ['B1','B1 · Fundamentos'],
 ['B2','B2 · Desarrollo'],
 ['B3','B3 · Progresión'],
 ['B4','B4 · Rendimiento']
]
export const MEETUP_LEVEL_LABELS=Object.fromEntries(MEETUP_LEVELS_2027)
export function meetupLevelLabel(level){return MEETUP_LEVEL_LABELS[level]||({principiante:'Principiante',intermedio:'Intermedio',avanzado:'Avanzado'})[level]||'Nivel no indicado'}
export function upcomingMeetups(items,now,owner=false){
 return (Array.isArray(items)?items:[]).filter(m=>m?.id&&!m.cancelled&&Date.parse(m.starts_at)>now&&(owner||m.edition_2027===true)).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at))
}
export function meetupAudienceText(audience,level){
 const people=audience==='members'?'la comunidad habilitada':'tus amistades habilitadas'
 return level==='todos'?people:people+' con nivel '+level+' confirmado'
}
