// This is a presentation filter only. Never expands the server-authorized audience.
export function circleEntries(albums,posts,view,edition=false,filter='all'){
 const entries=[...albums.map(item=>({kind:'album',item})),
   ...(view==='albums'?[]:posts.filter(p=>p.visibility==='friends'||p.my_pending_tag).map(item=>({kind:'post',item})))]
 const shown=edition&&view==='feed'&&['album','post'].includes(filter)?entries.filter(e=>e.kind===filter):entries
 if(view!=='legacy')shown.sort((a,b)=>Date.parse(b.item.created_at||0)-Date.parse(a.item.created_at||0))
 return shown
}
