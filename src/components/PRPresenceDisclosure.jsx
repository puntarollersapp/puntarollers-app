import {useEffect,useState} from 'react'
import {useAuth} from '../lib/auth'
import {LIVE_PRESENCE_ENABLED,noticeAcknowledged,acknowledgePresence} from '../lib/prLivePresence'

export default function PRPresenceDisclosure(){
 const {user}=useAuth(),uid=user?.id
 const [acknowledged,setAcknowledged]=useState(()=>noticeAcknowledged(uid))
 useEffect(()=>setAcknowledged(noticeAcknowledged(uid)),[uid])
 if(!LIVE_PRESENCE_ENABLED||!uid||acknowledged||!['admin','profesor','alumno'].includes(user?.role))return null
 return <aside className="pr-presence-disclosure mx-4 my-2 rounded-xl border border-amber-200/20 bg-[#191921] p-3 text-xs text-white/75" aria-label="Información de presencia en RollerFeed">
  <p className="font-bold text-amber-100">PR NEXT Live Presence</p>
  <p className="mt-1 leading-5">Los integrantes adultos habilitados pueden ver tu modalidad general de conexión en RollerFeed mientras estás en línea. No compartimos tu ubicación, modelo de dispositivo ni identificadores de hardware.</p>
  <button type="button" className="mt-2 rounded-lg border border-amber-200/30 px-3 py-2 font-bold text-amber-100 focus-visible:outline focus-visible:outline-2" onClick={()=>setAcknowledged(acknowledgePresence(uid))}>Entendido</button>
 </aside>
}
