const messages = {
  login_required: 'Volvé a ingresar con tu cuenta de Punta Rollers.',
  admin_required: 'Se requiere una cuenta administradora habilitada.',
  origin_denied: 'Este origen no está habilitado. Usá el panel oficial.',
  verification_unavailable: 'No se pudo verificar la sesión ahora. Reintentá más tarde.',
  invalid_summary: 'El servidor devolvió un resumen incompleto.',
  invalid_readiness: 'El servidor devolvió una lista de preparación incompleta.',
}

export function diagnosticError(error) {
  if (error?.name === 'TimeoutError') return 'La comprobación demoró demasiado. Reintentá desde el panel oficial.'
  if (messages[error?.message]) return messages[error.message]
  if (error?.status === 401) return messages.login_required
  if (error?.status === 403) return messages.admin_required
  if (error instanceof TypeError) return 'No se pudo conectar. Revisá tu conexión y abrí el panel oficial.'
  return 'No se pudo completar esta comprobación. Reintentá más tarde.'
}

export async function diagnosticRequest(call, path, body, upstream, timeoutMs = 12000) {
  if (upstream?.aborted) throw upstream.reason
  const controller = new AbortController()
  const stop = () => controller.abort(upstream.reason)
  upstream?.addEventListener('abort', stop, {once:true})
  const timer = setTimeout(() => controller.abort(new DOMException('Diagnostic timeout', 'TimeoutError')), timeoutMs)
  const stopped = new Promise((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(controller.signal.reason), {once:true})
  })
  try {
    return await Promise.race([Promise.resolve().then(() => {
      if (controller.signal.aborted) throw controller.signal.reason
      return call(path, body, {signal:controller.signal})
    }), stopped])
  } finally {
    clearTimeout(timer)
    upstream?.removeEventListener('abort', stop)
  }
}

// Nothing follows a failed initial access check. Later independent sections share at most two slots.
export async function runDiagnosticChecks({session,checks,signal}) {
  if (signal?.aborted) return false
  let catalog
  try { catalog = await session() } catch { return false }
  let index = 0
  const worker = async () => {
    while (!signal?.aborted && index < checks.length) {
      const check = checks[index++]
      await check(catalog)
    }
  }
  await Promise.all([worker(), worker()])
  return !signal?.aborted
}

export function validReadiness(value) {
  return value && Array.isArray(value.issues) &&
    ['items','products'].every(key => {
      const x = value[key]
      return Number.isSafeInteger(x?.total) && x.total >= 0 &&
        Number.isSafeInteger(x?.ready) && x.ready >= 0 && x.ready <= x.total &&
        Array.isArray(x.records) && x.records.every(r =>
          typeof r?.id === 'string' && typeof r.ready === 'boolean' && Array.isArray(r.missing) &&
          r.missing.every(value => typeof value === 'string'))
    })
}
