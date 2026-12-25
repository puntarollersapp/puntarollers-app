import {useEffect,useState} from 'react'
import {supabase} from './supabase'

// Read-only family availability, using the existing authenticated service.
// Do not load any family details into the drawer, just the availability boolean.
export function useOwnerFamily(user,enabled=true){
 const id=enabled?user?.id:null
 const [state,setState]=useState({id:null,hasChildren:false})
 useEffect(()=>{
  if(!id)return
  let alive=true
  supabase.functions.invoke('pr-kids-family-access',{body:{action:'family-home'}}).then(({data,error})=>{
   if(alive&&!error&&data?.ok===true)setState({id,hasChildren:Array.isArray(data.children)&&data.children.length>0})
  }).catch(()=>{})
  return()=>{alive=false}
 },[id])
 return Boolean(id&&state.id===id&&state.hasChildren)
}
