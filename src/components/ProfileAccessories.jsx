import {useEffect,useRef,useState} from 'react'
import {useAuth} from '../lib/auth'
import {supabase} from '../lib/supabase'
import {accessoryAccess,accessoryUrl,refreshAccessory,useEquippedAccessory} from '../lib/profileAccessories'
import ProfileAccessory from './ProfileAccessory'

export default function ProfileAccessories({profile,compact=false}){
 const {user}=useAuth()
 const id=user?.id
 const equipped=useEquippedAccessory(id)
 const accessoryStrip=useRef(null)
 const accessoryDialog=useRef(null)
 const [open,setOpen]=useState(false),[catalog,setCatalog]=useState([]),[owned,setOwned]=useState([]),[chosen,setChosen]=useState(null)
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(''),[now,setNow]=useState(Date.now)
 const allowed=accessoryAccess(user,now)
 const owner=user?.id==='admin-claudio'&&user?.role==='admin'
 const [testLocked,setTestLocked]=useState(()=>{try{return localStorage.getItem('pr-owner-accessory-lock-review-v1')!=='off'}catch{return true}})
 const testCode=owner&&testLocked?(equipped?.code==='navidad-grinch'?'navidad-jengibre':'navidad-grinch'):null
 const visibleOwned=testCode?owned.filter(code=>code!==testCode):owned
 function toggleLockPreview(){const next=!testLocked;setTestLocked(next);try{localStorage.setItem('pr-owner-accessory-lock-review-v1',next?'on':'off')}catch{}}
 useEffect(()=>{const update=()=>setNow(Date.now());const t=setInterval(update,30000);window.addEventListener('focus',update);return()=>{clearInterval(t);window.removeEventListener('focus',update)}},[])
 useEffect(()=>{
  if(!allowed||!id||profile?.id!==id)return
  let active=true,running=false
  async function load(){
   if(!active||running||document.visibilityState==='hidden')return
   running=true
   try{
    const sync=await supabase.rpc('pr_accessories_sync_my')
    if(sync.error)throw sync.error
    const [c,g]=await Promise.all([supabase.from('pr_accessory_catalog').select('code,title,asset_file,unlock_description').eq('enabled',true).order('sort_order'),supabase.from('pr_accessory_grants').select('accessory_code').eq('profile_id',id)])
    if(!active)return
    if(c.error||g.error)throw c.error||g.error
    setCatalog(c.data||[]);setOwned((g.data||[]).map(r=>r.accessory_code));setError('')
   }catch{if(active)setError('No pudimos actualizar tus accesorios.')}
   finally{running=false;if(active)setLoading(false)}
  }
  setLoading(true);load()
  const timer=setInterval(load,60000)
  window.addEventListener('focus',load);document.addEventListener('visibilitychange',load)
  return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',load);document.removeEventListener('visibilitychange',load)}
 },[open,id,profile?.id,allowed])
 useEffect(()=>{setCatalog([]);setOwned([]);setChosen(null);setOpen(false)},[id])
 // A native top-layer dialog sits above the fixed mobile navigation.
 useEffect(()=>{
  const dialog=accessoryDialog.current
  if(!open||!dialog)return
  if(!dialog.open)dialog.showModal()
  return()=>{if(dialog.open)dialog.close()}
 },[open])
 if(!accessoryAccess(user,now)||!id||profile?.id!==id)return null
 async function equip(code){
  if(busy||!visibleOwned.includes(code)&&code!==null)return
  setBusy(true);setError('')
  try{
   let r
   if(code===null)r=await supabase.from('pr_accessory_equipped').delete().eq('profile_id',id)
   else{
    r=await supabase.from('pr_accessory_equipped').update({accessory_code:code}).eq('profile_id',id).select('profile_id')
    if(!r.error&&!r.data?.length)r=await supabase.from('pr_accessory_equipped').insert({profile_id:id,accessory_code:code})
   }
   if(r.error)throw r.error
   refreshAccessory(id);setOpen(false);setChosen(null)
  }catch{setError('No se pudo guardar el accesorio. Probá nuevamente.')}
  finally{setBusy(false)}
 }
 const ownerControls=owner&&<div className="flex items-center justify-between gap-2 px-1 pb-2 text-[10px] text-white/55"><span>{testCode?'Vista privada · '+(catalog.find(c=>c.code===testCode)?.title||'Accesorio')+' bloqueado':'Vista real de tus accesorios'}</span><button type="button" onClick={toggleLockPreview} className="shrink-0 rounded-lg border border-white/10 px-2 py-2 font-bold text-fuchsia-200">{testCode?'Restaurar vista':'Probar bloqueo'}</button></div>
 function slideAccessories(direction){
  const strip=accessoryStrip.current
  if(!strip)return
  strip.scrollBy({left:direction*Math.max(64,strip.clientWidth-62),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
 }
 const preview=catalog.find(c=>c.code===chosen)||equipped
 return <>
  <section className={compact?"pr-summer27-accessoryDock":"mx-auto mt-5 w-full min-w-0 max-w-md text-left"} aria-label="Mis accesorios">
    <div className="flex items-center justify-between gap-3 px-1">
      <div className="flex min-w-0 items-center gap-2"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4 shrink-0 text-[#FF78AE]" aria-hidden="true"><path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2Z"/><path d="M20 2v4m-2-2h4"/></svg><span className="text-xs font-black tracking-wide text-white/90">{compact?'Accesorios de perfil':'Accesorios'}</span><span className="text-[10px] font-semibold tabular-nums text-white/40">{visibleOwned.length}/{catalog.length}</span></div>
      <button type="button" onClick={()=>{setChosen(equipped?.code||null);setOpen(true)}} className="flex min-h-9 shrink-0 items-center gap-1 text-[11px] font-semibold text-[#FF92BE]">Personalizar <span aria-hidden="true">↗</span></button>
    </div>
    <div className={compact&&catalog.length>2?"pr-summer27-accessoryArrows":"relative mt-1 min-w-0"}>
      {compact&&catalog.length>2&&<button type="button" className="pr-summer27-accessoryArrow" onClick={()=>slideAccessories(-1)} aria-label="Accesorios anteriores"><span aria-hidden="true">‹</span></button>}
      <div ref={accessoryStrip} className={compact?"pr-summer27-accessoryTrack":"flex snap-x gap-3 overflow-x-auto px-2 pb-3 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"} aria-label="Deslizá para explorar tus accesorios">
        {catalog.map(c=>{const unlocked=visibleOwned.includes(c.code),active=equipped?.code===c.code;return <button key={c.code} type="button" onClick={()=>{setChosen(c.code);setOpen(true)}} aria-label={c.title+(unlocked?'':' · Bloqueado')+(active?' · Equipado':'')} data-equipped={compact&&active?true:undefined} className="group relative flex h-[70px] w-[62px] shrink-0 snap-start flex-col items-center justify-center rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-[#FF79A5]">
          <span aria-hidden="true" className={'pointer-events-none absolute inset-0 rounded-full transition-opacity '+(active?'bg-[radial-gradient(ellipse_at_center,rgba(255,0,85,.25),transparent_70%)]':'bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,.07),transparent_72%)]')}/>
          <img src={accessoryUrl(c.asset_file)} alt="" loading="lazy" className={'relative h-[49px] w-[49px] object-contain transition-transform duration-200 motion-safe:group-hover:scale-110 motion-safe:group-active:scale-95 '+(unlocked?'drop-shadow-[0_4px_8px_rgba(0,0,0,.65)]':'grayscale opacity-30')}/>
          {!unlocked&&<span className="absolute bottom-3 right-1 rounded-full bg-[#15151c] p-[3px] text-white/55" aria-hidden="true"><svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>}
          <span className={'absolute bottom-0 h-[3px] rounded-full '+(active?'w-6 bg-[#FF0055] shadow-[0_0_9px_#FF0055]':'w-1 bg-transparent')}/>
        </button>})}
        {loading&&!catalog.length&&<span className="py-4 text-xs text-white/55">Cargando…</span>}
        {compact&&!loading&&!catalog.length&&!error&&<span className="py-3 text-xs text-white/55">Todavía no hay accesorios disponibles.</span>}
      </div>
      {compact&&catalog.length>2&&<button type="button" className="pr-summer27-accessoryArrow" onClick={()=>slideAccessories(1)} aria-label="Accesorios siguientes"><span aria-hidden="true">›</span></button>}
      {!compact&&<span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-3 bg-gradient-to-l from-[#101015] to-transparent"/>}
    </div>
    {!compact&&ownerControls}
    {error&&!open&&<p className="mt-1 text-[10px] text-rose-200">{error}</p>}
  </section>
  {open&&<dialog ref={accessoryDialog} aria-label="Mis accesorios" aria-modal="true"
    className="pr-native-modal bg-black/80 flex items-end justify-center backdrop-blur-sm sm:items-center"
    style={{paddingTop:'max(12px, env(safe-area-inset-top))',paddingBottom:'max(12px, env(safe-area-inset-bottom))',paddingLeft:'12px',paddingRight:'12px'}}
    onCancel={e=>{e.preventDefault();if(!busy)setOpen(false)}}
    onClick={e=>{if(e.target===e.currentTarget&&!busy)setOpen(false)}}>
    <div className="flex min-h-0 w-full max-w-lg flex-col overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-b from-[#211a27] to-[#101015] text-left text-white"
      style={{maxHeight:'calc(100dvh - max(12px, env(safe-area-inset-top)) - max(12px, env(safe-area-inset-bottom)))'}}>
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3">
        <div><p className={'text-[10px] font-black tracking-widest '+(compact?'text-[#dfff00]':'text-violet-300')}>PERSONALIZÁ TU PERFIL</p><h2 className="mt-1 text-xl font-black">Mis accesorios</h2></div>
        <button type="button" disabled={busy} onClick={()=>setOpen(false)} className="min-h-11 px-3 text-sm text-white/70">Cerrar ×</button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y px-4 pb-4 pt-3 [-webkit-overflow-scrolling:touch]" tabIndex={0} aria-label="Explorá tus accesorios">
        <p className="text-[12px] leading-[1.55] text-white/75"><strong className="font-bold text-white/95">¡Coleccioná accesorios!</strong> Desbloquealos con tus asistencias, kilómetros, logros y eventos. Equipá tu favorito y los demás podrán verlo junto a tu foto.</p>
        <div className="mt-2 bg-[radial-gradient(ellipse_at_center,rgba(255,0,85,.12),transparent_70%)] p-3 text-center">
          <div className="relative mx-auto h-20 w-20"><div className="grid h-full w-full place-items-center overflow-hidden rounded-[24px] border border-white/10 bg-white/10">{profile?.foto?<img src={profile.foto} alt="" className="h-full w-full object-cover"/>:<span className="text-2xl font-black">PR</span>}</div>{preview&&<ProfileAccessory preview={preview} large/>}</div>
          <p className="mt-3 text-xs text-white/65">Vista previa · {preview?.title||'Sin accesorio'}</p>
        </div>
        {compact&&ownerControls}
        {loading?<p className="mt-3 text-sm text-white/60">Cargando…</p>:<>
          <p className="mt-3 text-xs font-bold text-white/65">{visibleOwned.length} / {catalog.length} desbloqueados</p>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4" aria-label="Catálogo de accesorios">
            {catalog.map(c=>{const unlocked=visibleOwned.includes(c.code);return <button type="button" key={c.code} disabled={busy} aria-pressed={chosen===c.code} onClick={()=>setChosen(c.code)} className={'relative flex min-h-24 min-w-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl p-2 '+(chosen===c.code?(compact?'bg-[#dfff00]/10 ring-1 ring-inset ring-[#dfff00]/60':'bg-[#FF0055]/10 ring-1 ring-inset ring-[#FF0055]/40'):'bg-white/[.035]')}><img src={accessoryUrl(c.asset_file)} alt="" loading="lazy" className={'h-12 w-12 object-contain '+(!unlocked?'grayscale opacity-30':'')}/><span className="text-center text-[10px] font-bold break-words">{c.title}</span>{!unlocked&&<span className="text-[9px] text-white/50">🔒 Bloqueado</span>}</button>})}
          </div>
        </>}
      </div>
      <div className="shrink-0 border-t border-white/10 bg-[#101015] px-4 py-3" aria-label="Acciones del accesorio">
        {error&&<p role="alert" className="mb-2 rounded-xl bg-red-500/15 p-2 text-xs text-red-100">{error}</p>}
        {!loading&&<>
          <p className="truncate text-xs font-bold text-white/90" aria-live="polite">{chosen?catalog.find(c=>c.code===chosen)?.title||'Accesorio seleccionado':'Elegí un accesorio'}</p>
          {chosen&&!visibleOwned.includes(chosen)&&<p className="mt-1 text-[10px] font-bold text-amber-200">🔒 Bloqueado · desbloquealo para equiparlo</p>}
          {chosen&&<p className="mt-1 max-h-12 overflow-y-auto text-[11px] leading-4 text-white/65">{catalog.find(c=>c.code===chosen)?.unlock_description}</p>}
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={()=>equip(chosen)} disabled={busy||!visibleOwned.includes(chosen)} className={'min-h-12 flex-1 rounded-xl text-sm font-black disabled:opacity-35 '+(compact?'bg-[#dfff00] text-[#151a12]':'bg-[#FF0055] text-white')}>{busy?'Guardando…':'Equipar'}</button>
            <button type="button" disabled={busy} onClick={()=>equip(null)} className="min-h-12 rounded-xl bg-white/10 px-4 text-xs font-bold">Quitar</button>
          </div>
        </>}
      </div>
    </div>
  </dialog>}
 </>
}
