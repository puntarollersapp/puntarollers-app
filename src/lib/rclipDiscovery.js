export const RCLIP_PAGE_SIZE=24
export function mergeClipPages(previous,next){
 const seen=new Set(previous.map(item=>item.id))
 return [...previous,...(next||[]).filter(item=>item?.id&&!seen.has(item.id)&&(seen.add(item.id),true))]
}
export function titleFromFilename(name){
 return String(name||'').replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim().slice(0,180)||'RClip'
}
export function closestClipIndex(rows,scrollTop,origin=0){
 let index=0,min=Infinity
 rows.forEach((row,i)=>{const delta=Math.abs(row.offsetTop-origin-scrollTop);if(delta<min){index=i;min=delta}})
 return index
}
export function clipUuidFromDigest(digest){
 const b=new Uint8Array(digest).slice(0,16)
 if(b.length!==16)throw Error('Invalid digest')
 b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128
 const h=Array.from(b,n=>n.toString(16).padStart(2,'0')).join('')
 return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)
}
