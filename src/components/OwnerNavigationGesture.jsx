import {useEffect,useLayoutEffect,useRef} from 'react'
import {useLocation,useNavigate,useNavigationType} from 'react-router-dom'
import {prBackHistory} from '../lib/pr27Back'
import {usePrGoOwnerEdition} from '../lib/prGoLaunchOwner'
import {editionTab,gestureIntent,tabProgress,swipeDestination,canSwipeFrom} from '../lib/pr27Navigation'

// This component survives route transitions. Positions belong only to this verified owner session.
export default function OwnerNavigationGesture(){
 const {pathname,search,hash,key}=useLocation(),navigate=useNavigate(),navigationType=useNavigationType()
 const {status,authId}=usePrGoOwnerEdition()
 useLayoutEffect(()=>{prBackHistory.record(status==='allowed'?authId:null,window.history.state?.idx,pathname+search+hash,navigationType)},[authId,status,key,pathname,search,hash,navigationType])
 const active=status==='allowed'&&new URLSearchParams(search).get('vista')!=='clasica'
 const positions=useRef(new Map()),previous=useRef({path:null,active:false}),pending=useRef(null),latestY=useRef(0)
 useEffect(()=>{if(status!=='allowed')positions.current.clear()},[status])
 useEffect(()=>{const record=()=>{latestY.current=window.scrollY};window.addEventListener('scroll',record,{passive:true});return()=>window.removeEventListener('scroll',record)},[])
 useLayoutEffect(()=>{
   const prior=previous.current
   const swiped=pending.current!==null
   const prevIndex=editionTab(prior.path)
   if(prior.active&&prevIndex>=0&&prior.path!==pathname)positions.current.set(prevIndex,pending.current??latestY.current)
   pending.current=null
   previous.current={path:pathname,active}
   const index=editionTab(pathname)
   // Preserve positions only when swiping between tabs. Opening a tab or drawer link starts at the top.
   const saved=active&&swiped&&!hash&&index>=0?positions.current.get(index):null
   const restore=()=>{window.scrollTo({top:saved||0,left:0,behavior:active?'instant':'auto'});if(!saved){document.documentElement.scrollTop=0;document.body.scrollTop=0}latestY.current=window.scrollY}
   restore()
   // A tab may load its content asynchronously. Retry a bounded number of times, without fighting user scrolling.
   if(saved>0){
     let frame,attempts=0,cancelled=false
     const stop=()=>{cancelled=true;cancelAnimationFrame(frame)}
     const tryRestore=()=>{if(cancelled||++attempts>120)return;restore();if(window.scrollY+2<saved)frame=requestAnimationFrame(tryRestore)}
     frame=requestAnimationFrame(tryRestore)
     window.addEventListener('pointerdown',stop,{once:true});window.addEventListener('wheel',stop,{once:true});window.addEventListener('keydown',stop,{once:true})
     return()=>{stop();window.removeEventListener('pointerdown',stop);window.removeEventListener('wheel',stop);window.removeEventListener('keydown',stop)}
   }
 },[pathname,active])

 // A link to the already active page does not change pathname. A menu tap
 // must still start that page at its top (including the drawer's profile link).
 useEffect(()=>{
   if(!active)return
   let frame
   const select=e=>{
     if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
     const link=e.target?.closest?.('.pr27-bottom-nav a, .pr27-profile-drawer a, .pr27-header-profile, .pr27-header-collectible, .pr-desktop-sidebar a')
     if(!link||link.target==='_blank')return
     const url=new URL(link.href,window.location.href)
     if(url.origin!==window.location.origin||url.pathname!==pathname||url.hash)return
     pending.current=null
     cancelAnimationFrame(frame)
     frame=requestAnimationFrame(()=>{window.scrollTo({top:0,left:0,behavior:'instant'});latestY.current=0})
   }
   document.addEventListener('click',select,true)
   return()=>{cancelAnimationFrame(frame);document.removeEventListener('click',select,true)}
 },[active,pathname])

 useEffect(()=>{
   const index=editionTab(pathname)
   if(!active||index<0)return
   let gesture=null,mouse=false
   function indicator(detail){window.dispatchEvent(new CustomEvent('pr27-swipe-progress',{detail}))}
   function start(x,y,target,isMouse=false){
     if (x<22||x>window.innerWidth-22)return
     if (!document.querySelector('.pr27-bottom-nav')||!canSwipeFrom(target,document.querySelector('.app-shell main'))) return
     gesture={x,y,intent:'pending',dx:0,dy:0};mouse=isMouse
   }
   function move(x,y,event){
     if(!gesture)return
     const dx=x-gesture.x,dy=y-gesture.y
     gesture.dx=dx;gesture.dy=dy
     if(gesture.intent==='pending')gesture.intent=gestureIntent(dx,dy)
     if(gesture.intent==='vertical'){gesture=null;return}
     if(gesture.intent!=='horizontal')return
     const {next,progress}=tabProgress(index,dx,Math.min(window.innerWidth,520))
     if(next<0)return
     if(event.cancelable)event.preventDefault()
     indicator({index,next,progress,dragging:true})
   }
   function cancel(){if(gesture?.intent==='horizontal')indicator({dragging:false});gesture=null;mouse=false}
   function end(){
     if(!gesture)return
     const target=swipeDestination(index,gesture.dx,gesture.dy,Math.min(window.innerWidth,520))
     const didDrag=gesture.intent==='horizontal'
     cancel()
     if(target&&didDrag){pending.current=window.scrollY;navigate(target)}
   }
   function touchStart(e){if(e.touches.length===1)start(e.touches[0].clientX,e.touches[0].clientY,e.target);else cancel()}
   function touchMove(e){if(e.touches.length!==1){cancel();return}move(e.touches[0].clientX,e.touches[0].clientY,e)}
   function mouseStart(e){if(e.button===0)start(e.clientX,e.clientY,e.target,true)}
   function mouseMove(e){if(mouse&&e.buttons===1)move(e.clientX,e.clientY,e)}
   function mouseEnd(){if(mouse)end()}
   document.addEventListener('touchstart',touchStart,{passive:true})
   document.addEventListener('touchmove',touchMove,{passive:false})
   document.addEventListener('touchend',end)
   document.addEventListener('touchcancel',cancel)
   document.addEventListener('mousedown',mouseStart)
   document.addEventListener('mousemove',mouseMove)
   document.addEventListener('mouseup',mouseEnd)
   window.addEventListener('blur',cancel)
   return()=>{cancel();document.removeEventListener('touchstart',touchStart);document.removeEventListener('touchmove',touchMove);document.removeEventListener('touchend',end);document.removeEventListener('touchcancel',cancel);document.removeEventListener('mousedown',mouseStart);document.removeEventListener('mousemove',mouseMove);document.removeEventListener('mouseup',mouseEnd);window.removeEventListener('blur',cancel)}
 },[pathname,active,navigate])
 return null
}
