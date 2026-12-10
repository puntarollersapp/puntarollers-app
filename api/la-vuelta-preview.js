const OWNER_AUTH_ID = '94f2147b-9251-4e2a-abe5-41a6ca8c0b1b'
const SUPABASE_URL = 'https://ycgxnzeaihuwlwfwalom.supabase.co'

export async function ownerPreviewStatus({ method, authorization, apiKey, request = fetch }) {
  if (method !== 'GET') return 405
  if (typeof authorization !== 'string' || !/^Bearer [A-Za-z0-9_.-]{20,4096}$/.test(authorization)) return 401
  if (!apiKey) return 503
  try {
    const result = await request(SUPABASE_URL + '/auth/v1/user', {
      headers: { apikey: apiKey, Authorization: authorization },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    })
    if (result.status === 401 || result.status === 403) return 401
    if (!result.ok) return 503
    const user = await result.json()
    return user?.id === OWNER_AUTH_ID ? 200 : 403
  } catch {
    return 503
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0')
  res.setHeader('CDN-Cache-Control', 'no-store')
  res.setHeader('Vary', 'Authorization')
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
  const status = await ownerPreviewStatus({
    method: req.method,
    authorization: req.headers.authorization,
    apiKey: process.env.VITE_SUPABASE_ANON_KEY,
  })
  if (status === 405) res.setHeader('Allow', 'GET')
  return res.status(status).json({ allowed: status === 200 })
}
