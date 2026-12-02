import {useLayoutEffect,useRef} from 'react'

// Native top layer prevents transformed ancestors, sticky headers and sidebar
// stacking contexts from obscuring a modal. Native focus trapping and Escape
// work without changing the underlying feature's actions.
export default function PRModal({label,onDismiss,closeOnBackdrop=false,className='',children}){
 const ref=useRef(null)
 useLayoutEffect(()=>{
  const dialog=ref.current
  if(!dialog)return
  const previous=document.activeElement
  const overflow=document.body.style.overflow
  if(!dialog.open)dialog.showModal()
  document.body.style.overflow='hidden'
  return()=>{
   if(dialog.open)dialog.close()
   document.body.style.overflow=overflow
   if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true})
  }
 },[])
 return <dialog ref={ref} aria-label={label} aria-modal="true" className={'pr-native-modal '+className}
  onCancel={event=>{event.preventDefault();onDismiss()}}
  onClick={event=>{if(closeOnBackdrop&&event.target===event.currentTarget)onDismiss()}}>
  {children}
 </dialog>
}
