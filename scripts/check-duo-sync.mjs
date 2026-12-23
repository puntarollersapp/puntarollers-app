import test from 'node:test'
import assert from 'node:assert/strict'
import {checkDuoActivities,hasNewDuoCompletion} from '../src/components/training/duoSync.js'

function fixture({fails=false,throws=false,approved=0}={}){
 const calls=[]
 const client={functions:{invoke:async(name,args)=>{calls.push(['function',name,args]);if(throws)throw Error('offline');return fails?{error:Error('offline')}:{data:{success:true}}}},rpc:async(name,args)=>{calls.push(['rpc',name,args]);return {data:approved,error:null}}}
 return {client,calls}
}
test('the manual check refreshes only the signed-in profile and then evaluates DUO',async()=>{
 const {client,calls}=fixture({approved:1})
 assert.deepEqual(await checkDuoActivities(client,'own-profile'),{data:1,error:null,synced:true})
 assert.deepEqual(calls,[['function','strava-auth',{body:{action:'sync',profile_id:'own-profile'}}],['rpc','pr_duo_refresh',{}]])
})
test('Strava API failure still checks activities that were already imported',async()=>{
 for(const options of [{fails:true},{throws:true}]){
  const {client,calls}=fixture({...options,approved:1})
  assert.equal((await checkDuoActivities(client,'own-profile')).synced,false)
  assert.equal(calls.at(-1)[1],'pr_duo_refresh')
 }
})
test('no profile id does not invoke an import',async()=>{
 const {client,calls}=fixture()
 assert.equal((await checkDuoActivities(client,null)).synced,false)
 assert.deepEqual(calls,[['rpc','pr_duo_refresh',{}]])
})
test('new completion refreshes the parent progress, repeated polls do not',()=>{
 const pending=[{id:'m1',status:'accepted'}],done=[{id:'m1',status:'completed'}]
 assert.equal(hasNewDuoCompletion(pending,done),true)
 assert.equal(hasNewDuoCompletion(done,done),false)
 assert.equal(hasNewDuoCompletion(null,done),false)
})
