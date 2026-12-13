import RollerClipsPreview from '../components/RollerClipsPreview'
import {isRollerClipsPhone} from '../lib/rollerClipsDevice'
import ProfileAccessory from '../components/ProfileAccessory'
import CommunityPhoto from '../components/community/CommunityPhoto'
import {SocialProfileGallery,useSocialStatus} from '../components/community/PRSocial2'
import RollerweenBadge from '../components/RollerweenBadge'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import AppLayout from '../layouts/AppLayout'
import { supabase } from '../lib/supabase'
import VerifiedBadge from '../components/VerifiedBadge'
import {getBadgeImage} from '../lib/badges'
import './friend-profile-network.css'

export default function FriendProfile(){
  const { id } = useParams()
  const [profile,setProfile]=useState(null)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState(''),[tab,setTab]=useState('posts'),[photo,setPhoto]=useState(null)
  const socialStatus=useSocialStatus()

  useEffect(()=>{let active=true;(async()=>{setLoading(true);setError('');setProfile(null);setTab('posts');setPhoto(null);const{data,error}=await supabase.rpc('community_friend_profile',{p_target_id:id});if(!active)return;if(error){setError(error.message);setProfile(null)}else setProfile(data||null);setLoading(false)})();return()=>{active=false}},[id])

  if(loading)return <AppLayout title="Perfil de amigo" showBack><div className="pr-page py-16 text-center text-xs text-white/35">Abriendo perfil…</div></AppLayout>
  if(error||!profile)return <AppLayout title="Perfil privado" showBack><div className="pr-page py-12"><section className="rounded-[28px] border border-white/[.08] bg-white/[.025] p-6 text-center"><div className="text-3xl">🔒</div><h1 className="mt-3 font-display text-2xl text-white">Perfil privado</h1><p className="mt-2 text-xs leading-5 text-white/35">Este perfil social solo se puede ver entre amistades aceptadas.</p></section></div></AppLayout>

  const showcase=Array.isArray(profile.showcase)?profile.showcase:[]
  const moments=showcase.filter(x=>x.slot_key==='galeria').slice(0,6)
  const setup=['patines','ruedas','calle'].map(key=>showcase.find(x=>x.slot_key===key)).filter(Boolean)
  const albums=Array.isArray(profile.shared_albums)?profile.shared_albums:[]
  const posts=Array.isArray(profile.linked_posts)?profile.linked_posts:[]

  if(socialStatus?.enabled)return <NetworkProfile key={id} profile={profile} target={id} moments={moments} setup={setup} albums={albums} posts={posts} tab={tab} setTab={setTab} photo={photo} setPhoto={setPhoto}/>
  return <AppLayout title="Perfil PR" showBack><div className="pr-page space-y-4 pb-12">
    <section className="overflow-hidden rounded-[34px] border border-orange-300/15 bg-[#0c0c11]">
      <div className="relative h-40 bg-gradient-to-br from-orange-500/25 via-violet-500/10 to-black">{profile.banner&&<img src={profile.banner} alt="" className="absolute inset-0 h-full w-full object-cover opacity-85"/>}<div className="absolute inset-0 bg-gradient-to-t from-[#0c0c11] via-transparent to-black/20"/></div>
      <div className="relative px-5 pb-5"><div className="relative -mt-14 h-28 w-28"><div className="h-full w-full overflow-hidden rounded-[32px] border-4 border-[#0c0c11] bg-white/[.05]">{profile.foto?<img src={profile.foto} alt="" className="h-full w-full object-cover"/>:<div className="grid h-full w-full place-items-center font-display text-3xl text-orange-300">{String(profile.nombre||'PR').slice(0,2)}</div>}</div><RollerweenBadge className="absolute -right-2 -bottom-2 z-20 h-12 w-12"/><ProfileAccessory profileId={id} large/></div><div className="mt-3 flex items-center gap-2"><h1 className="font-display text-[34px] leading-none text-white">{profile.nombre} {profile.apellido}</h1>{profile.verificado&&<VerifiedBadge size={21}/>}</div>{profile.roller_status&&<p className="mt-2 text-[10px] font-bold text-emerald-200">● {profile.roller_status}</p>}{profile.ciudad&&<p className="mt-3 text-[10px] text-white/35">📍 {profile.ciudad}</p>}{profile.sobre_mi&&<p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-white/55">{profile.sobre_mi}</p>}<div className="mt-4 flex gap-2"><span className="rounded-full border border-white/10 bg-white/[.04] px-3 py-2 text-[9px] font-black text-white/50">👥 {profile.friend_count!=null?profile.friend_count+' amigos PR':'Amigos PR'}</span>{profile.instagram&&<a href={String(profile.instagram).startsWith('http')?profile.instagram:`https://instagram.com/${String(profile.instagram).replace(/^@/,'')}`} target="_blank" rel="noreferrer" className="rounded-full border border-fuchsia-300/15 bg-fuchsia-400/[.06] px-3 py-2 text-[9px] font-black text-fuchsia-200">IG ↗</a>}</div></div>
    </section>

    {moments.length>0&&<section className="rounded-[28px] border border-fuchsia-300/12 bg-fuchsia-500/[.04] p-4"><p className="text-[8px] font-black tracking-[.18em] text-fuchsia-300">MI MOMENTO</p><h2 className="mt-1 text-sm font-black text-white">Su mundo PR</h2><div className="mt-3 grid grid-cols-3 gap-1.5">{moments.slice(0,3).map(x=><img key={x.id} src={x.image_url} alt="" className="aspect-square w-full rounded-[16px] object-cover"/>)}</div></section>}

    {setup.length>0&&<section className="rounded-[28px] border border-sky-300/12 bg-sky-500/[.04] p-4"><p className="text-[8px] font-black tracking-[.18em] text-sky-300">MI SETUP</p><div className="mt-3 flex gap-3 overflow-x-auto">{setup.map(x=><div key={x.id} className="relative h-44 w-36 shrink-0 overflow-hidden rounded-[22px]"><img src={x.image_url} alt="" className="h-full w-full object-cover"/><div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent"/><p className="absolute bottom-3 left-3 text-xs font-black text-white">{x.title}</p></div>)}</div></section>}

    {albums.length>0&&<section><p className="mb-2 text-[9px] font-black tracking-[.16em] text-violet-300">ÁLBUMES EN SU PERFIL</p><div className="grid gap-2">{albums.map(a=><div key={a.id} className="rounded-[22px] border border-violet-300/10 bg-violet-500/[.05] p-4"><p className="text-sm font-black text-white">{a.title}</p><p className="mt-1 text-[9px] text-white/30">{a.photo_count||0} fotos · colaborativo</p></div>)}</div></section>}

    <SocialProfileGallery target={id}/>
    {posts.length>0&&<section><p className="mb-2 text-[9px] font-black tracking-[.16em] text-orange-300">PUBLICACIONES VINCULADAS</p><div className="space-y-2">{posts.slice(0,6).map(p=><div key={p.id} className="rounded-[22px] border border-white/[.07] bg-white/[.025] p-4"><p className="text-[9px] font-black text-white/35">{p.author_name}</p><p className="mt-2 text-xs leading-5 text-white/55">{p.body||'Publicación con fotos'}</p></div>)}</div></section>}

    <section className="rounded-[24px] border border-emerald-300/10 bg-emerald-400/[.04] p-4"><p className="text-[10px] font-black text-emerald-200">🔒 Perfil entre amigos</p><p className="mt-2 text-[10px] leading-5 text-white/35">Solo las amistades aceptadas pueden entrar a esta vista. Si la amistad se elimina, el acceso desaparece.</p></section>
  </div></AppLayout>
}

function NetworkProfile({profile,target,moments,setup,albums,posts,tab,setTab,photo,setPhoto}){
 const name=[profile.nombre,profile.apellido].filter(Boolean).join(' ')||'Roller PR'
 const badges=Array.isArray(profile.social_badges)?profile.social_badges:null
 const date=value=>value?new Date(value).toLocaleDateString('es-UY',{month:'short',year:'numeric',timeZone:'America/Montevideo'}):''
 const ownPosts=posts.filter(p=>p.author_id===target)
 const tabs=[['posts','Publicaciones'],['memories','Recuerdos'],...(badges?[['badges','Insignias']]:[]),['about','Sobre mí']]
 const selectedTab=tabs.some(([key])=>key===tab)?tab:'posts'
 useEffect(()=>{if(!photo)return;const key=e=>{if(e.key==='Escape')setPhoto(null)};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[photo,setPhoto])
 return <AppLayout title="Perfil PR" showBack><div className="pr-page pr-friend-network space-y-4 pb-12">
 <section className="pr-friend-hero"><div className="pr-friend-cover">{profile.banner&&<img src={profile.banner} alt="Portada" loading="eager"/>}<div className="pr-friend-cover-shade"/><span className="pr-friend-label">PR SOCIAL / PERFIL</span></div>
 <div className="px-4 pb-5"><div className="flex items-end justify-between gap-3"><div className="relative -mt-[46px] h-24 w-24 shrink-0"><div className="pr-friend-avatar !mt-0">{profile.foto?<img src={profile.foto} alt={name}/>:<span>{name.split(' ').map(x=>x[0]).slice(0,2).join('')}</span>}</div><ProfileAccessory profileId={target} large/></div><span className="pr-friend-pill">✓ En tu círculo</span></div>
 <div className="mt-3 flex items-center gap-2"><h1 className="font-display text-[32px] leading-tight text-white break-words">{name}</h1>{profile.verificado&&<VerifiedBadge size={22}/>}</div>
 {profile.roller_status&&<p className="mt-1 text-xs font-bold text-violet-200">{profile.roller_status}</p>}
 {profile.ciudad&&<p className="mt-2 text-xs text-white/55">📍 {profile.ciudad}</p>}
 {profile.sobre_mi&&<p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-white/80">{profile.sobre_mi}</p>}
 <div className="pr-friend-stats mt-4">{profile.friend_count!=null&&<div><b>{profile.friend_count}</b><small>Amigos</small></div>}<div><b>{ownPosts.length}</b><small>Publicaciones</small></div>{badges&&<div><b>{badges.length}</b><small>Insignias</small></div>}<div><b>{albums.length}</b><small>Álbumes</small></div></div>
 <div className="mt-4 flex flex-wrap gap-2"><Link to={'/app/mensajes?with='+encodeURIComponent(target)} className="pr-friend-primary">✉ Enviar mensaje</Link><Link to="/app/comunidad?tab=amigos" className="pr-friend-secondary">Ver mi círculo</Link></div>
 {profile.friend_since&&<p className="mt-3 text-[11px] text-white/45">Amigos desde {date(profile.friend_since)}</p>}</div></section>
 {badges?.length>0&&<section className="pr-friend-panel"><div className="flex items-center justify-between gap-2"><div><p className="pr-friend-kicker">LOGROS SOBRE RUEDAS</p><h2 className="font-display text-2xl text-white">Insignias recientes</h2></div><button type="button" onClick={()=>setTab('badges')} className="pr-friend-text-action">Ver todas →</button></div><div className="mt-3 flex gap-2 overflow-x-auto pb-1">{badges.slice(0,5).map(b=><BadgeTile key={b.title} badge={b}/>)}</div></section>}
 <nav aria-label="Secciones del perfil" className="pr-friend-tabs">{tabs.map(([key,label])=><button type="button" key={key} aria-pressed={selectedTab===key} onClick={()=>setTab(key)}>{label}</button>)}</nav>
 {selectedTab==='posts'&&<>{isRollerClipsPhone()&&target&&<RollerClipsPreview surface="profile" shared target={target} canUpload={false}/>}<SocialProfileGallery target={target}/>{posts.length>0&&<section className="pr-friend-panel"><p className="pr-friend-kicker">EN ROLLERFEED</p><h2 className="font-display text-2xl text-white">Publicaciones vinculadas</h2><div className="mt-3 space-y-2">{posts.slice(0,8).map(p=><Link to={'/app/actividad?socialPost='+encodeURIComponent(p.id)} key={p.id} className="block rounded-xl border border-white/10 bg-black/20 p-3"><div className="flex justify-between gap-2 text-[10px] text-violet-200"><b>{p.author_name}</b><span>{date(p.created_at)}</span></div><p className="mt-2 line-clamp-3 break-words text-xs leading-5 text-white/75">{p.body||'Publicación con fotos'}</p><p className="mt-2 text-[10px] font-bold text-violet-200">Ver publicación y reaccionar →</p></Link>)}</div></section>}</>}
 {selectedTab==='memories'&&<><section className="pr-friend-panel"><p className="pr-friend-kicker">SU MUNDO PR</p><h2 className="font-display text-2xl text-white">Recuerdos y fotos</h2>{moments.length?<div className="mt-3 grid grid-cols-3 gap-1.5">{moments.map(x=><button type="button" key={x.id} onClick={()=>setPhoto(x)} className="aspect-square overflow-hidden rounded-xl bg-white/5" aria-label={x.title||'Ampliar foto'}><img src={x.image_url} alt={x.title||'Recuerdo PR'} loading="lazy" className="h-full w-full object-cover"/></button>)}</div>:<p className="mt-3 text-xs text-white/50">Todavía no hay recuerdos en su galería.</p>}</section><section className="pr-friend-panel"><p className="pr-friend-kicker">PR MEMORIES</p><h2 className="font-display text-2xl text-white">Álbumes compartidos</h2>{albums.length?<div className="mt-3 grid grid-cols-2 gap-2">{albums.map(a=><Link key={a.id} to={'/app/comunidad?tab=albums&album='+encodeURIComponent(a.id)} className="overflow-hidden rounded-xl border border-white/10 bg-white/5">{a.cover?<div className="aspect-[4/3] w-full overflow-hidden"><CommunityPhoto src={a.cover}/></div>:<div className="grid aspect-[4/3] place-items-center bg-violet-500/10 text-3xl">▦</div>}<div className="p-3"><p className="break-words text-xs font-bold text-white">{a.title}</p><p className="mt-1 text-[10px] text-white/50">{a.photo_count||0} fotos</p></div></Link>)}</div>:<p className="mt-3 text-xs text-white/50">No hay álbumes disponibles para tu círculo.</p>}</section></>}
 {selectedTab==='badges'&&badges&&<section className="pr-friend-panel"><p className="pr-friend-kicker">COLECCIÓN PR</p><h2 className="font-display text-2xl text-white">Sus insignias</h2>{badges.length?<div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">{badges.map(b=><BadgeTile key={b.title} badge={b} wide/>)}</div>:<p className="mt-3 text-xs text-white/50">Todavía no tiene insignias para mostrar.</p>}</section>}
 {selectedTab==='about'&&<section className="pr-friend-panel"><p className="pr-friend-kicker">IDENTIDAD ROLLER</p><h2 className="font-display text-2xl text-white">Sobre {profile.nombre||'este integrante'}</h2>{profile.sobre_mi&&<p className="mt-3 whitespace-pre-wrap break-words text-sm text-white/75">{profile.sobre_mi}</p>}{profile.setup_patines&&typeof profile.setup_patines==='string'&&<p className="mt-3 text-xs text-white/70">🛼 {profile.setup_patines}</p>}{setup.length>0&&<div className="mt-3 grid grid-cols-2 gap-2">{setup.map(x=><button type="button" key={x.id} onClick={()=>setPhoto(x)} className="overflow-hidden rounded-xl border border-white/10 text-left"><img src={x.image_url} alt={x.title||'Setup PR'} loading="lazy" className="aspect-square w-full object-cover"/><p className="p-2 text-xs font-bold text-white">{x.title}</p></button>)}</div>}{profile.instagram&&<a href={'https://instagram.com/'+String(profile.instagram).replace(/^https?:\/\/(www\.)?instagram\.com\//i,'').replace(/^@/,'').replace(/[^a-zA-Z0-9._]/g,'')} target="_blank" rel="noopener noreferrer" className="pr-friend-secondary mt-3">Instagram ↗</a>}{!profile.sobre_mi&&!setup.length&&!profile.setup_patines&&!profile.instagram&&<p className="mt-3 text-xs text-white/50">No hay información adicional compartida.</p>}</section>}
 <section className="pr-friend-panel text-[11px] leading-5 text-white/50"><b className="text-violet-200">🔒 Tu círculo, tu privacidad.</b> Solo las amistades aceptadas pueden acceder a este perfil. Cada integrante decide qué datos comparte.</section>
 {photo&&<div role="dialog" aria-modal="true" aria-label="Foto ampliada" className="fixed inset-0 z-[9998] flex flex-col items-center justify-center bg-black/95 p-4" onClick={()=>setPhoto(null)}><button type="button" autoFocus className="mb-3 self-end rounded-xl bg-white/10 px-4 py-3 text-white" onClick={()=>setPhoto(null)}>Cerrar ×</button><img src={photo.image_url} alt={photo.title||'Recuerdo'} className="max-h-[75vh] max-w-full object-contain" onClick={e=>e.stopPropagation()}/></div>}
 </div></AppLayout>
}
function BadgeTile({badge,wide=false}){const src=getBadgeImage(badge.title);return <div className={'pr-friend-badge '+(wide?'w-full':'w-28 shrink-0')} >{src?<img src={src} alt="" loading="lazy" className="mx-auto h-16 w-16 object-contain"/>:<span className="mx-auto grid h-16 w-16 place-items-center text-3xl">🏅</span>}<p className="mt-2 break-words text-center text-[10px] font-bold leading-4 text-white/85">{badge.title}</p></div>}
