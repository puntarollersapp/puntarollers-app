// Fixture only: no HTTP, database, credentials or production side effects.
import {createHash} from 'node:crypto';

const source='pr_move', min=Date.UTC(2000,0,1), max=Date.UTC(2100,0,1);
const deny=reason=>({outcome:'rejected',reason});
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
function exact(o,keys){
 return o!==null&&typeof o==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(o))
  &&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{
   const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value');
  });
}
function normalized(input){
 if(!exact(input,['startedAtMs','endedAtMs','distanceM','activeMs','movingMs','mode','evidence']))return null;
 const {startedAtMs,endedAtMs,distanceM,activeMs,movingMs,mode,evidence}=input;
 if(!int(startedAtMs,min,max)||!int(endedAtMs,startedAtMs+1,max))return null;
 const elapsed=endedAtMs-startedAtMs;
 if(elapsed>86400000||!int(distanceM,0,1000000)||!int(activeMs,0,elapsed)||!int(movingMs,0,activeMs))return null;
 if(!['indoor','outdoor','track'].includes(mode)||!['estimated','manual','device_unverified'].includes(evidence)
   ||(mode==='indoor'&&evidence==='device_unverified'))return null;
 return {startedAtMs,endedAtMs,distanceM,activeMs,movingMs,mode,evidence};
}
// Actor must come from a trusted, authenticated server adapter, never a request body.
// This fixture does not authenticate. Never mount it as a network handler.
export function createShadowLedger({mode}={}){
 if(mode!=='fixture'||process.env.NODE_ENV==='production')throw Error('PR MOVE shadow model is for fixtures only');
 const rows=new Map(), replays=new Map();
 const actorOK=a=>exact(a,['ownerId'])&&id(a.ownerId);
 const rowKey=(a,activityId)=>JSON.stringify([a.ownerId,source,activityId]);
 function apply(actor,input){
  if(!actorOK(actor))return deny('actor_required');
  const op=Object.getOwnPropertyDescriptor(input??{},'op')?.value;
  const keys=['op','activityId','requestId','baseRevision'];
  if(!['upsert','delete'].includes(op)||!exact(input,op==='upsert'?[...keys,'activity']:keys))return deny('invalid_shape');
  const {activityId,requestId,baseRevision}=input;
  if(!id(activityId)||!id(requestId)||!int(baseRevision,0,Number.MAX_SAFE_INTEGER-1))return deny('invalid_shape');
  const activity=op==='upsert'?normalized(input.activity):null;
  if(op==='upsert'&&!activity)return deny('invalid_activity');
  const key=rowKey(actor,activityId), replayKey=JSON.stringify([actor.ownerId,source,requestId]);
  const fingerprint=createHash('sha256').update(JSON.stringify([op,activityId,baseRevision,activity])).digest('hex');
  const current=rows.get(key), prev=replays.get(replayKey);
  if(prev)return prev.fingerprint===fingerprint
   ?{...prev.result,replay:true,currentRevision:current?.revision??0}:deny('idempotency_conflict');
  if(current?.state==='deleted')return deny('tombstone');
  if((current?.revision??0)!==baseRevision)return deny('revision_conflict');
  const result={outcome:'accepted',source,activityId,revision:baseRevision+1,
   state:op==='delete'?'deleted':'shadow_pending',credit:false};
  rows.set(key,{...result,activity});replays.set(replayKey,{fingerprint,result});
  return {...result,replay:false,currentRevision:result.revision};
 }
 function readFixture(actor,activityId){
  if(!actorOK(actor)||!id(activityId))return null;
  return structuredClone(rows.get(rowKey(actor,activityId))??null);
 }
 return Object.freeze({apply,readFixture});
}
