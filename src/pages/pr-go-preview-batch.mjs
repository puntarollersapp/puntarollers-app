// Group only requests from visible cards. No persistent URL cache and no polling.
const queues=new WeakMap()
export function requestFront(call,id){
 return new Promise((resolve,reject)=>{
  let q=queues.get(call);if(!q){q={pending:new Map(),timer:null,running:false};queues.set(call,q)}
  const group=q.pending.get(id)||[];group.push({resolve,reject});q.pending.set(id,group)
  if(!q.timer&&!q.running)q.timer=setTimeout(()=>flush(call,q),50)
 })
}
async function flush(call,q){
 q.timer=null;if(q.running)return;q.running=true
 try{while(q.pending.size){
  const entries=[...q.pending.entries()].slice(0,16);for(const [id] of entries)q.pending.delete(id)
  try{const r=await call('/previews',{ids:entries.map(([id])=>id)})
   for(const [id,waiters] of entries){const url=r?.urls?.[id];for(const w of waiters)url?w.resolve({url}):w.reject(Error('artwork_missing'))}
  }catch(e){for(const [,waiters] of entries)for(const w of waiters)w.reject(e)}
 }}finally{q.running=false;if(q.pending.size&&!q.timer)q.timer=setTimeout(()=>flush(call,q),50)}
}
