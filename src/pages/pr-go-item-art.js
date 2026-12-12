import { useEffect, useState } from 'react'
import { supabase, supabaseUrl } from '../lib/supabase'

const STAGING = 'https://nvrapvbbenyojkjgxfkj.supabase.co'
const PREVIEW = STAGING + '/functions/v1/prgo-catalog-admin-staging/preview'
const AUTH = 'https://ycgxnzeaihuwlwfwalom.supabase.co'

export function trustedPrGoArtUrl(value) {
  try {
    const url = new URL(value)
    return url.origin === STAGING && !url.username && !url.password &&
      url.pathname.startsWith('/storage/v1/object/sign/prgo-catalog-art/') &&
      url.searchParams.has('token') ? url.href : null
  } catch { return null }
}

export async function readPRGoItemArt({ ownerAuthId, signal, request = fetch, readSession = () => supabase.auth.getSession(), authOrigin = supabaseUrl }) {
  if (!ownerAuthId || authOrigin !== AUTH || signal?.aborted) return null
  const { data, error } = await readSession()
  const session = data?.session
  if (error || session?.user?.id !== ownerAuthId || !session?.access_token || signal?.aborted) return null
  async function sign(id) {
    const r = await request(PREVIEW, {
      method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
      body:JSON.stringify({id,slot:'front'}),cache:'no-store',credentials:'omit',redirect:'error',signal,
    })
    if (!r.ok) return null
    return trustedPrGoArtUrl((await r.json())?.data?.url)
  }
  const front = await sign('IT-001')
  if (!front || signal?.aborted) return null
  const back = await sign('PR-ITEMS-BACK').catch(()=>null)
  return signal?.aborted ? null : {front,back}
}

export function usePRGoItemArt(ownerAuthId) {
  const [state,setState]=useState(null)
  const [revision,setRevision]=useState(0)
  useEffect(()=>{
    if (!ownerAuthId) return
    const controller=new AbortController()
    void readPRGoItemArt({ownerAuthId,signal:controller.signal})
      .then(art=>{ if(!controller.signal.aborted)setState({ ownerAuthId, revision, art }) })
      .catch(()=>{ if(!controller.signal.aborted)setState({ ownerAuthId, revision, art:null }) })
    return ()=>controller.abort()
  },[ownerAuthId,revision])
  const current=state?.ownerAuthId===ownerAuthId&&state?.revision===revision?state:null
  return {art:current?.art||null,loading:Boolean(ownerAuthId&&!current),reload:()=>setRevision(n=>n+1)}
}
