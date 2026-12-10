import { ownerPreviewStatus } from './la-vuelta-preview.js'

// Aggregate-only snapshot in America/Montevideo; use activity dates on/after the
// verified start of platform sync (23 Jul 2026). Excludes pre-launch Strava imports and PR GO.
const FROM = '2026-07-23'
const AS_OF = '2026-12-10'
const SNAPSHOT = [
  ['2026-07',478731,true],['2026-08',367022,false],['2026-09',975831,false],
  ['2026-10',1233624,false],['2026-11',1034487,false],['2026-12',175890,true],
]

export async function serveLaVueltaHistory(req, res, check = ownerPreviewStatus) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0')
  res.setHeader('CDN-Cache-Control', 'no-store')
  res.setHeader('Vary', 'Authorization')
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
  const status = await check({
    method: req.method,
    authorization: req.headers?.authorization,
    apiKey: process.env.VITE_SUPABASE_ANON_KEY,
  })
  if (status === 405) res.setHeader('Allow', 'GET')
  if (status !== 200) return res.status(status).json({ error: 'Historia no disponible.' })
  return res.status(200).json({
    from: FROM,
    asOf: AS_OF,
    source: 'strava',
    months: SNAPSHOT.map(([month,metres,partial])=>({month,metres,partial})),
  })
}

export default async function handler(req,res) { return serveLaVueltaHistory(req,res) }
