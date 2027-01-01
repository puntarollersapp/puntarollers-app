import {useEffect,useState} from 'react'

export default function OfficialInventory({client,summary,onOpen}){
 const [catalog,setCatalog]=useState(null)
 useEffect(()=>{
  let live=true
  async function read(){
   try{
    const {data,error}=await client.rpc('prgo_store45',{op:'manage',params:{}})
    if(error||!Array.isArray(data?.items)||!data.items.length)throw Error()
    if(live)setCatalog(data)
   }catch{if(live)setCatalog(false)}
  }
  read()
  return ()=>{live=false}
 },[client])
 if(!catalog)return <p role="status">{catalog===false?'No se pudo leer el inventario oficial. Tocá Actualizar.':'Consultando premios…'}</p>
 const pools=new Map(catalog.items.map(i=>[i.policy==='shared'?'shared':i.id,i]))
 const cost=[...pools.values()].reduce((sum,i)=>sum+(i.stock??0)*(i.cost??0),0)
 return <section className="prgcc-panel">
 <p className="prgcc-kicker">PR STORE · SOLO LECTURA</p>
 <h2>Inventario oficial · {catalog.items.length} premios</h2>
 <p>Presupuesto autorizado · {catalog.budget==null?'Sin definir':catalog.budget+' UYU'}</p>
 <p>Costo de existencias con precio conocido · {cost.toLocaleString('es-UY')} UYU</p>
 <p>Las remeras comparten un único stock entre los tres gimnasios.</p>
 {summary?<button type="button" onClick={onOpen}>Ver inventario completo</button>:catalog.items.map(i=><details key={i.id} className="py-3 border-b border-white/10">
 <summary>{i.name} · {i.priceCoins} PR Coins · {i.stock==null?'A pedido':i.stock+(i.policy==='shared'?' compartidas':' disponibles')}</summary>
 <p>{i.id} · {i.description}</p>
 <p>Costo interno · {i.cost==null?'Pendiente':i.cost+' UYU'} {i.adult?'· Solo mayores de 18':''}</p>
 </details>)}
 </section>
}
