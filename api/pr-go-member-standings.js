// Read-only mirror of the official PR GO server, not an APK or gameplay route.
// The private function itself verifies the current session and membership.
import {ownerPreviewStatus} from './la-vuelta-preview.js'
const URL='https://ycgxnzeaihuwlwfwalom.supabase.co/functions/v1/prgo-private/api/standings'
const START=Date.parse('2027-01-01T00:02:00-03:00')
const TEAMS=['blue','green','pink']
const metric=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:null
const totals=value=>Object.fromEntries(TEAMS.map(team=>[team,metric(value?.[team])]))
const knownZones=new Set(['dedos','gorlero','mexico','muelle-pastora','san-fernando','vigia','bicentenario'])
export function projectMemberStandings(data){
 if(data?.schema!==1||!data.me||!data.teamMeters||!Array.isArray(data.zones))throw Error('invalid_standings')
 const teamId=data.me.teamId
 // No false unassigned state when the backend returns unknown data.
 if(teamId!==null&&!TEAMS.includes(teamId))throw Error('invalid_team')
 const seen=new Set(),zones=[]
 for(const zone of data.zones){
  if(typeof zone?.id!=='string'||!zone.id||seen.has(zone.id))continue
  seen.add(zone.id)
  zones.push({id:knownZones.has(zone.id)?zone.id:'territorio-'+zones.length,owner:{teamId:TEAMS.includes(zone.owner?.teamId)?zone.owner.teamId:null}})
 }
 return {schema:1,me:{teamId,savedOutings:metric(data.me.savedOutings),privateMeters:metric(data.me.privateMeters),sharedMeters:metric(data.me.sharedMeters)},
  teamMeters:totals(data.teamMeters),...(data.teamTrainingMeters?{teamTrainingMeters:totals(data.teamTrainingMeters)}:{}),zones,standings:[]}
}
export async function memberStandings({method,authorization,apiKey,publicEnabled,now=Date.now(),request=fetch,ownerCheck=ownerPreviewStatus}){
 if(method!=='GET')return {status:405}
 if(typeof authorization!=='string'||!/^Bearer [A-Za-z0-9_.-]{20,8192}$/.test(authorization))return {status:401}
 if(!apiKey)return {status:503}
 if(!(publicEnabled===true&&now>=START)){
  const owner=await ownerCheck({method,authorization,apiKey,request})
  if(owner!==200)return {status:owner}
 }
 try{
  // This POST is the existing read-only standings contract: no actions, no
  // join, no presence, no profile creation, no notifications or writes.
  const response=await request(URL,{method:'POST',headers:{Authorization:authorization,apikey:apiKey,'Content-Type':'application/json'},body:JSON.stringify({token:authorization.slice(7)}),signal:AbortSignal.timeout(10000),redirect:'error',cache:'no-store'})
  if(!response.ok)return {status:[401,403].includes(response.status)?response.status:503}
  return {status:200,data:projectMemberStandings(await response.json())}
 }catch{return {status:503}}
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store, max-age=0');res.setHeader('CDN-Cache-Control','no-store');res.setHeader('Vary','Authorization');res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive')
 const result=await memberStandings({method:req.method,authorization:req.headers.authorization,apiKey:process.env.VITE_SUPABASE_ANON_KEY,publicEnabled:process.env.VITE_PR_EDITION_2027_PUBLIC==='1'&&process.env.VITE_PR_GO_MEMBER_OVERVIEW_PUBLIC==='1'})
 if(result.status===405)res.setHeader('Allow','GET')
 return res.status(result.status).json(result.data??{error:'standings_unavailable'})
}
