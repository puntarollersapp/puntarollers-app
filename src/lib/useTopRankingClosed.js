import {useEffect,useState} from 'react'
import {isTopRankingClosed,millisToRankingClose} from './topRankingCut.mjs'
export function useTopRankingClosed(){
 const [closed,setClosed]=useState(()=>isTopRankingClosed())
 useEffect(()=>{
  let timer
  function refresh(){
    window.clearTimeout(timer)
    const next=isTopRankingClosed()
    setClosed(next)
    if(!next)timer=window.setTimeout(refresh,Math.min(millisToRankingClose(),2147483647))
  }
  refresh();window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh)
  return()=>{window.clearTimeout(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
 },[])
 return closed || isTopRankingClosed()
}

