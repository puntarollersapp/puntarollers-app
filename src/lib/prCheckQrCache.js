const key = 'pr-check:private-qr:1'
const png = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/
const lifetime = 12 * 60 * 60 * 1000

export function readDisplayedQr(owner, storage, now = Date.now()) {
  if (!owner) return ''
  try {
    const item = JSON.parse((storage ?? globalThis.sessionStorage)?.getItem(key) || 'null')
    return item?.owner === owner && item.until > now && png.test(item.image) ? item.image : ''
  } catch { return '' }
}

export function saveDisplayedQr(owner, image, storage, now = Date.now()) {
  if (!owner || !png.test(image)) return
  try { (storage ?? globalThis.sessionStorage)?.setItem(key, JSON.stringify({ owner, image, until: now + lifetime })) } catch {}
}

export function clearDisplayedQr(storage) {
  try { (storage ?? globalThis.sessionStorage)?.removeItem(key) } catch {}
}

export async function withQrDeadline(load, ms = 6000) {
  const controller = new AbortController()
  let timer
  try {
    return await Promise.race([
      Promise.resolve().then(() => load(controller.signal)),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('El QR no respondió a tiempo.'))
          controller.abort()
        }, ms)
      }),
    ])
  } finally { clearTimeout(timer) }
}
