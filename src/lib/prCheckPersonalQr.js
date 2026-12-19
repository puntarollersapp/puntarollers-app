import { supabase } from './supabase'
import { getOrLoadDisplayedQr, withQrDeadline } from './prCheckQrCache'

export const personalQrOwner = user => user?.authUserId && user?.id ? JSON.stringify([user.authUserId,user.id]) : ''

export function loadPersonalQr(user) {
  const owner = personalQrOwner(user)
  return getOrLoadDisplayedQr(owner, () => withQrDeadline(async signal => {
    const before = await supabase.auth.getSession()
    if (before.data?.session?.user?.id !== user.authUserId || signal.aborted) throw new Error('No se pudo verificar tu sesión para el QR.')
    const {data,error} = await supabase.rpc('pr_check_my_id').abortSignal(signal)
    if (error) throw new Error('No se pudo cargar tu QR.')
    const token = data?.[0]?.qr_token
    if (!token) throw new Error('No hay una credencial habilitada para esta cuenta.')
    const QR = await import('qrcode')
    const image = await QR.toDataURL('PRCHECK:'+token,{width:420,margin:3,errorCorrectionLevel:'H'})
    const after = await supabase.auth.getSession()
    if (after.data?.session?.user?.id !== user.authUserId || signal.aborted) throw new Error('La sesión cambió. Volvé a abrir tu QR.')
    return image
  }))
}
