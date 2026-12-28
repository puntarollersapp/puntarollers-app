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


// Keep one ready-to-play clip ahead, metadata for the second, and the
// preceding player's buffer. Distant slides never hold a media element.
// On a data-saving/very slow connection, avoid downloading two full streams.
export function clipWarmRole(index, selected, connection={}) {
 const delta=index-selected
 if(delta===0)return 'active'
 if(delta===-1)return 'previous'
 if(delta===1)return connection?.saveData||/^(slow-2g|2g)$/.test(connection?.effectiveType||'')?'lookahead':'next'
 if(delta===2&&!connection?.saveData&&!/^(slow-2g|2g)$/.test(connection?.effectiveType||''))return 'lookahead'
 return 'none'
}
export function clipViewportIndex(scrollTop, height, count) {
 if(!Number.isFinite(height)||height<=0||count<=0)return 0
 return Math.max(0,Math.min(count-1,Math.round(scrollTop/height)))
}
