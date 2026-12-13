function shuffleWeight(key){
 let hash=2166136261
 for(let i=0;i<key.length;i++){hash^=key.charCodeAt(i);hash=Math.imul(hash,16777619)}
 hash^=hash>>>16;hash=Math.imul(hash,0x7feb352d);hash^=hash>>>15;hash=Math.imul(hash,0x846ca68b);hash^=hash>>>16
 return (hash>>>0)/4294967296
}
// Order for one opening. Never resort while a person is watching.
// Future mixed audiences must supply server-authorized per-viewer seen state and real counts.
export function orderRollerClips(posts,seed){
 return posts.map(item=>{
  const likes=Number.isFinite(Number(item.like_count))&&Number(item.like_count)>0?Number(item.like_count):0
  const engagement=Math.min(.65,Math.log1p(likes)*.16)+(item.reaction==='heart' ? .18 : 0)
  return {item,unseen:item.seen_at?1:0,learner:item.author_role==='alumno'||item.author_role==='student'?0:1,score:engagement+shuffleWeight(String(seed)+'|'+item.id)}
 }).sort((a,b)=>a.unseen-b.unseen||a.learner-b.learner||b.score-a.score||String(a.item.id).localeCompare(String(b.item.id))).map(row=>row.item)
}
