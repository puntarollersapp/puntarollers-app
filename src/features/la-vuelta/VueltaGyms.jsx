import { useEffect, useId, useState } from 'react'
import { supabase } from '../../lib/supabase'
import './vueltaGyms.css'

const ORIGIN = 'https://pr-go-comunidad-piloto-jt1051.v2.appdeploy.ai'
const houses = [
  { id:'blue', label:'Azul', coach:'Claudio', color:'#62a5ff', crest:'M113 39 65 105h31l-9 55 54-78h-35Z M40 76h19M36 94h16M42 112h13' },
  { id:'green', label:'Verde', coach:'David', color:'#50e8a4', crest:'M57 44 129 134q7 9 18 3l9-7-17-15-8 7-60-85 M143 44 71 134q-7 9-18 3l-9-7 17-15 8 7 60-85 M85 152h30v9H85Z' },
  { id:'pink', label:'Rosado', coach:'Lucía', color:'#ff82c8', crest:'M71 53h27v44l29 11q12 4 13 17H57V89h14Z M65 88h30M66 99h30M60 130h81 M129 47v24M117 59h24 M66 144h1m21 0h1m21 0h1m21 0h1' },
]
const demo = [
  { meters: 57500, zones: ['Zona de muestra A','Zona de muestra B'] },
  { meters: 83000, zones: ['Zona de muestra C'] },
  { meters: 45500, zones: ['Zona de muestra D','Zona de muestra E','Zona de muestra F'] },
]
const knownZones = { dedos:'Los Dedos',gorlero:'Gorlero',mexico:'Plaza México','muelle-pastora':'Muelle La Pastora','san-fernando':'Plaza San Fernando',vigia:'Torre del Vigía',bicentenario:'Plaza Bicentenario' }
const fmt = new Intl.NumberFormat('es-UY',{maximumFractionDigits:1})

export function projectGyms(data) {
  if (data?.schema !== 1 || !data.me || !data.teamMeters || !Array.isArray(data.standings) || !Array.isArray(data.zones)) throw new Error('Respuesta no válida')
  const totals = data.teamTrainingMeters || data.teamMeters
  const rows = houses.map(h=>({ meters:typeof totals[h.id]==='number' && Number.isFinite(totals[h.id]) && totals[h.id]>=0 ? totals[h.id] : null, zones:[] }))
  const ids = new Map()
  let territoryComplete = true
  for (const zone of data.zones) {
    const at = houses.findIndex(h=>h.id===zone?.owner?.teamId)
    if (at === -1 || typeof zone.id!=='string' || !zone.id) { territoryComplete=false; continue }
    if (ids.has(zone.id)) { if(ids.get(zone.id)!==at)territoryComplete=false; continue }
    ids.set(zone.id,at)
    rows[at].zones.push(Object.hasOwn(knownZones,zone.id)?knownZones[zone.id]:'Zona activa del piloto')
  }
  return { rows, territoryComplete, training:!!data.teamTrainingMeters }
}

function readBridge(frame, token, signal) {
  return new Promise((resolve,reject)=>{
    const id = crypto.randomUUID()
    let sent = false
    const ping = () => frame.postMessage({type:'prgo:ping'},ORIGIN)
    const timer = setInterval(ping,350)
    const stop = setTimeout(()=>finish(new Error('Tiempo de espera agotado')),18000)
    function finish(error,value) {
      clearInterval(timer)
      clearTimeout(stop)
      window.removeEventListener('message',receive)
      signal.removeEventListener('abort',abort)
      if(error)reject(error)
      else resolve(value)
    }
    function abort(){finish(new Error('Cancelado'))}
    function receive(event) {
      if(event.origin!==ORIGIN || event.source!==frame)return
      const {type,id:reply,error,data}=event.data||{}
      if(!sent && type==='prgo:ready'){
        sent=true; clearInterval(timer)
        frame.postMessage({type:'prgo:standings',id,token},ORIGIN)
      } else if(sent && type==='prgo:standings-result' && reply===id) {
        try { if(error)throw new Error('Sin acceso'); finish(null,projectGyms(data)) }
        catch(issue){finish(issue)}
      }
    }
    if(signal.aborted){abort();return}
    window.addEventListener('message',receive)
    signal.addEventListener('abort',abort,{once:true})
    ping()
  })
}

function Mark() {
  return <svg viewBox="0 0 512 512" role="img" aria-label="PR GO">
    <path d="M132 351C108 321 94 281 91 235C80 133 127 53 256 53s176 80 165 182c-9 91-99 155-165 222" fill="none" stroke="#c9fb60" strokeWidth="12" strokeLinecap="round"/>
    <image x="143" y="94" width="227" height="227" href="/avatar/v3/brand/pr-logo-official-v1.png"/>
    <path d="M256 396v61m-45-43 45 43 45-43" fill="none" stroke="#d6ff52" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round"/>
    <text x="190" y="374" fontFamily="Arial,sans-serif" fontSize="78" fontStyle="italic" fontWeight="900" fill="#d6ff52" letterSpacing="-6">GO</text>
  </svg>
}

function Flag() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 22V3m1 1c5-3 8 3 14 0v11c-6 3-9-3-14 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
}

export default function VueltaGyms({isDemo=false}) {
  const sid=useId()
  const [frame,setFrame]=useState(null)
  const [request,requestLive]=useState(0)
  const [live,setLive]=useState(null)
  const [failed,setFailed]=useState(false)
  const [pending,setPending]=useState(false)
  useEffect(()=>{
    if(isDemo || !frame || !request)return
    const abort = new AbortController()
    setPending(true)
    setFailed(false)
    setLive(null)
    async function start(){
      try {
        const {data,error}=await supabase.auth.getSession()
        if(error || !data.session?.access_token || !frame.contentWindow)throw new Error('Sin sesión')
        if (abort.signal.aborted) return
        const result=await readBridge(frame.contentWindow,data.session.access_token,abort.signal)
        if(!abort.signal.aborted)setLive(result)
      }catch{if(!abort.signal.aborted)setFailed(true)}
      finally{if(!abort.signal.aborted)setPending(false)}
    }
    void start()
    return ()=>abort.abort()
  },[isDemo,frame,request])
  const rows=isDemo?demo:live?.rows
  const territoryComplete=isDemo||live?.territoryComplete
  const complete=rows?.every(row=>row.meters!==null)
  const total=complete?rows.reduce((n,row)=>n+row.meters,0):0
  return <section className="lv-gyms" aria-labelledby={sid}>
    {!isDemo && request>0 && <iframe ref={setFrame} hidden title="Conexión privada con el piloto PR GO" src={ORIGIN+'/?bridge=standings'} referrerPolicy="no-referrer"/>}
    <header className="lv-gym-head">
      <div><span className="vuelta-kicker">PR GO × LA VUELTA</span><h2 id={sid}>Pulso de los gimnasios</h2><p>Tres equipos, una misma ciudad. Kilómetros y banderas del juego, sin podio.</p></div>
      <span className="lv-gym-logo"><Mark/></span>
    </header>
    <div className="lv-gym-mode"><span>{isDemo?'SIMULACIÓN · NO SON DATOS REALES':'DATOS DEL PILOTO PR GO'}</span>{!isDemo && <button type="button" className="lv-secondary" disabled={pending} onClick={()=>requestLive(x=>x+1)}>{pending?'Consultando…':live?'Actualizar PR GO':'Consultar PR GO'}</button>}</div>
    {!isDemo && <p className="lv-gym-scope" aria-live="polite">{pending?'Conectando con el piloto de forma privada…':failed?'No pudimos verificar los datos del piloto con esta sesión. No mostramos valores estimados.':live?((live.training?'Kilómetros respaldados de cada gimnasio.':'Kilómetros compartidos con la comunidad.')+' Las banderas son territorios activos, no conquistas históricas. No se suman al desafío mensual.'+(!territoryComplete?' Hay banderas que PR GO aún no atribuye a un gimnasio.':'')):'Consultá los datos del piloto. No se mezclan con los kilómetros del mes.'}</p>}
    <ul className="lv-gym-grid">
    {houses.map((h,i)=>{
      const row=rows?.[i]
      const share=total>0?row.meters/total*100:0
      return <li className="lv-gym" key={h.id} style={{'--house':h.color,'--lv-charge':share+'%'}}>
        <div className="lv-gym-portrait">
          <img src={'/prgo-art/'+h.id+'.webp'} alt="" loading="lazy"/>
          <svg viewBox="0 0 200 200" aria-hidden="true"><path d={'M100 13 169 52v84l-69 49-69-49V52Z '+h.crest} fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </div>
        <div className="lv-gym-info">
          <small>GIMNASIO {h.label.toUpperCase()}</small><h3>{h.coach}</h3>
          <div className="lv-gym-metric"><strong>{row?.meters!=null?fmt.format(row.meters/1000)+' km':'— km'}</strong><span>{complete&&total>0?<>{fmt.format(share)} % <abbr title="Del total de kilómetros entre los tres gimnasios">del total</abbr></>:'Sin porcentaje verificado'}</span></div>
          <div className="lv-gym-meter" aria-hidden="true"><i/></div>
          <div className="lv-gym-conquests">
            <strong><Flag/> {row?(row.zones.length+' '+(row.zones.length===1?'territorio activo':'territorios activos')+(!territoryComplete?' · parcial':'')):'Territorios sin confirmar'}</strong>
            {row?.zones.length>0 && <ul>{row.zones.map((name,index)=><li key={index} title={name}><Flag/><span>{name}</span></li>)}</ul>}
          </div>
        </div>
      </li>
    })}
    </ul>
  </section>
}

