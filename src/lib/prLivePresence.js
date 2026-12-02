// PR NEXT Live Presence — disabled until the server contract and authenticated
// role tests are verified in an isolated environment.
export const LIVE_PRESENCE_ENABLED=import.meta.env?.VITE_PR_NEXT_LIVE_PRESENCE==='true'
export const PRESENCE_CHANGE='pr-next-presence-mode-changed'
const modes=new Set(['mobile','desktop_classic','pr_next'])
export function classifyPresence({desktop=false,mobileHint,platform='',userAgent='',touchPoints=0}={}){
 if(desktop)return 'pr_next'
 if(mobileHint===true||/Android|iPhone|iPad|iPod|Windows Phone/i.test(userAgent)||/iPad|iPhone|iPod|Android/i.test(platform)||(/Mac/i.test(platform)&&touchPoints>1))return 'mobile'
 if(/Win|Mac|Linux|CrOS/i.test(platform)||/Windows NT|Macintosh|X11|CrOS/i.test(userAgent))return 'desktop_classic'
 return null
}
export function visiblePresenceMode(person){
 const mode=person?.is_online===true?person.connection_mode:person?.is_online===false?person.last_connection_mode:null
 return modes.has(mode)?mode:null
}
export function visiblePresenceModes(person){
 const latest=visiblePresenceMode(person)
 if(person?.is_online!==true)return latest?[latest]:[]
 const active=Array.isArray(person.connection_modes)?person.connection_modes.filter(mode=>modes.has(mode)):[]
 return [...new Set(active.length?active:latest?[latest]:[])]
}
export const PRESENCE_REFRESH='pr-next-presence-updated'
function deviceSignals(nav){return {mobileHint:nav.userAgentData?.mobile,platform:nav.userAgentData?.platform||nav.platform,userAgent:nav.userAgent,touchPoints:nav.maxTouchPoints}}
export function canSendPresence({visibilityState,focused,device}){
 return visibilityState==='visible'&&(device==='mobile'||focused===true)
}
export function isPresenceForeground(){
 if(typeof document==='undefined'||typeof window==='undefined')return false
 return canSendPresence({visibilityState:document.visibilityState,focused:document.hasFocus(),device:classifyPresence(deviceSignals(window.navigator))})
}
export function readCurrentPresence(){
 if(!LIVE_PRESENCE_ENABLED||!isPresenceForeground())return null
 const layout=document.querySelector('[data-pr-presence-ready="true"]')
 if(!layout)return null
 return classifyPresence({...deviceSignals(window.navigator),desktop:layout.matches('.pr-desktop-shell,.pr-desktop-standalone')})
}
export function isMissingPresenceRPC(error){return ['PGRST202','42883'].includes(error?.code)}
