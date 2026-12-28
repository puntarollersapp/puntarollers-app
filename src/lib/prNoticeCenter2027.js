export const noticeCategories=[['classes','Clases y membresía'],['training','Entrenamiento'],['go','PR GO'],['community','Comunidad']]
export function noticeCategory(n){
 const k=String(n?.kind||'')
 if(/^(training_|duo_|team_)/.test(k))return 'training'
 if(/^(prgo_|pr_go_|pr_general_prgo_|pr_general_pr_go_)/.test(k))return 'go'
 if(k==='pr_profile_verified'||/^(pr_general_(class|payment|membership|attendance|treasury)|class_|membership_|payment_|attendance_)/.test(k))return 'classes'
 return 'community'
}
export function mergeNotices(general=[],social=[]){
 const m=new Map()
 for(const [source,rows] of [['general',general],['social',social]])for(const row of rows){
  if(!row?.id)continue
  const prior=m.get(row.id)
  m.set(row.id,{...prior,...row,read_at:row.read_at||prior?.read_at||null,source:source==='social'?'social':prior?.source||source,category:noticeCategory(row)})
 }
 return [...m.values()].sort((a,b)=>Number(Boolean(a.read_at))-Number(Boolean(b.read_at))||(Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0)||String(a.id).localeCompare(String(b.id)))
}
export function centerNoticeTarget(n,legacyTarget){
 const kind=String(n.kind||''),id=n.entity_id&&encodeURIComponent(n.entity_id)
 if(n.source==='social'){
  if(n.entity_type==='meetup'&&id)return '/app/comunidad?tab=meetup&meetup='+id
  if(n.entity_type==='rclip'&&id)return '/app/actividad?rclips=1&clip='+id
  if(n.entity_type==='post'&&id)return '/app/actividad?socialPost='+id
  if(kind==='friend_request')return '/app/comunidad?tab=solicitudes'
  if(kind==='friend_accepted'&&n.actor?.id)return '/app/comunidad/perfil/'+encodeURIComponent(n.actor.id)
  if(n.entity_type==='album'&&id&&!n.pending_invite)return '/app/comunidad?tab=albums&album='+id
  return '/app/comunidad?tab=notifications'
 }
 if(noticeCategory(n)==='go')return '/app/pr-go?vista=lanzamiento'
 const to=legacyTarget(kind,n.entity_id)
 return to.startsWith('#')?'/app/actividad'+to:to
}
