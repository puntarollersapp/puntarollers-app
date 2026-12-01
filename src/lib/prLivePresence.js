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
 return person?.is_online===true&&modes.has(person.connection_mode)?person.connection_mode:null
}
export function presenceNoticeKey(uid){return 'pr-next-presence-notice:'+String(uid||'')}
export function noticeAcknowledged(uid,storage){
 try{return Boolean(uid)&&(storage??globalThis.sessionStorage)?.getItem(presenceNoticeKey(uid))==='yes'}catch{return false}
}
export function acknowledgePresence(uid){
 try{if(!uid)return false;sessionStorage.setItem(presenceNoticeKey(uid),'yes');window.dispatchEvent(new Event(PRESENCE_CHANGE));return true}catch{return false}
}
export function readCurrentPresence(uid){
 if(!LIVE_PRESENCE_ENABLED||typeof document==='undefined'||!document.hasFocus()||!noticeAcknowledged(uid))return null
 const nav=window.navigator
 const layout=document.querySelector('[data-pr-presence-ready="true"]')
 if(!layout)return null
 const desktop=layout.matches('.pr-desktop-shell,.pr-desktop-standalone')
 return classifyPresence({desktop,mobileHint:nav.userAgentData?.mobile,platform:nav.userAgentData?.platform||nav.platform,userAgent:nav.userAgent,touchPoints:nav.maxTouchPoints})
}
export function isMissingPresenceRPC(error){return ['PGRST202','42883'].includes(error?.code)}
