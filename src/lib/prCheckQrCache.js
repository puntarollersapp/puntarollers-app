const key = 'pr-check:private-qr:2'
const legacyKey = 'pr-check:private-qr:1'
const png = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/
let memory = null
let generation = 0
let pending = null
let verifiedProfile = null

function local() { try { return globalThis.localStorage } catch { return undefined } }
function session() { try { return globalThis.sessionStorage } catch { return undefined } }
function read(store, k) { try { return JSON.parse(store?.getItem(k) || 'null') } catch { return null } }
function valid(item, owner) { return item?.owner === owner && png.test(item.image) }
function remove(store, k) { try { store?.removeItem(k) } catch {} }
function write(store, item) { try { store?.setItem(key, JSON.stringify(item)) } catch {} }

export function readDisplayedQr(owner, storage, now = Date.now()) {
  if (!owner) return ''
  const store = storage ?? local()
  const item = read(store, key)
  if (valid(item, owner)) return item.image
  if (!storage && valid(memory, owner)) return memory.image
  // Keep earlier copies from the same authenticated account, even after the old
  // 12-hour display-cache timeout: these are printed, permanent identifiers.
  const legacyStore = storage ?? session()
  const legacy = read(legacyStore, legacyKey)
  if (valid(legacy, owner)) {
    saveDisplayedQr(owner, legacy.image, storage, now)
    remove(legacyStore, legacyKey)
    return legacy.image
  }
  return ''
}

export function saveDisplayedQr(owner, image, storage) {
  if (!owner || !png.test(image)) return
  const item = { owner, image }
  if (!storage) memory = item
  write(storage ?? local(), item)
}

// This short-lived in-memory checkpoint is only for the isolated QR view.
// The general app continues to validate the mandatory profile on its own routes.
export function rememberQrProfileCheck(owner, allowed, now = Date.now()) {
  if (!owner) return
  if (allowed) verifiedProfile = { owner, until: now + 30*60*1000 }
  else if (verifiedProfile?.owner === owner) verifiedProfile = null
}
export function hasQrProfileCheck(owner, now = Date.now()) {
  return Boolean(owner && verifiedProfile?.owner === owner && now < verifiedProfile.until)
}

export function clearDisplayedQr(storage) {
  if (!storage) {
    memory = null
    verifiedProfile = null
    generation++
    pending = null
    remove(session(), legacyKey)
  }
  remove(storage ?? local(), key)
  remove(storage ?? local(), legacyKey)
}

// One request, shared by background warm-up and the QR screen. A logout or
// account change prevents an older request from restoring the cleared image.
export function getOrLoadDisplayedQr(owner, load) {
  const cached = readDisplayedQr(owner)
  if (cached) return Promise.resolve(cached)
  if (!owner) return Promise.reject(new Error('Sesión no disponible.'))
  if (pending?.owner === owner) return pending.promise
  const ticket = ++generation
  const promise = Promise.resolve().then(load).then(image => {
    if (ticket !== generation) throw new Error('La sesión cambió. Volvé a abrir tu QR.')
    if (!png.test(image)) throw new Error('No se pudo cargar tu QR.')
    saveDisplayedQr(owner, image)
    return image
  }).finally(() => {
    if (pending?.promise === promise) pending = null
  })
  pending = { owner, promise }
  return promise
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
