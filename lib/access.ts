import { env } from 'cloudflare:workers'
import { getChatGPTUser } from '../app/chatgpt-auth'
export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
export const sec = () => env as unknown as Record<string, string | undefined>
export async function access(req: Request, write = true) {
  if (write) {
    if (
      !req.headers.get('content-type')?.startsWith('application/json') ||
      req.headers.get('sec-fetch-site') === 'cross-site' ||
      req.headers.get('x-tao-office') !== '1'
    )
      return null
  }
  const user = await getChatGPTUser()
  return user?.userId || null
}
export function capabilities() {
  const s = sec()
  return {
    '13': !!s.MACROCOSMOS_API_KEY,
    '22': !!s.DESEARCH_API_KEY,
    '19': true,
    '64': !!s.CHUTES_API_KEY && !!s.CHUTES_MODEL,
    '75': !!(s.HIPPIUS_ACCESS_KEY && s.HIPPIUS_SECRET_KEY && s.HIPPIUS_BUCKET),
  }
}
export async function reserve(user: string, tool: string, limit: number, scope = '') {
  if (!env.DB || limit <= 0) return false
  const d = new Date(Date.now() + 32400000).toISOString().slice(0, 10)
  const key = JSON.stringify([d, user, tool, scope])
  const val = await env.DB.prepare(
    'INSERT INTO calls(bucket,requests) VALUES(?,1) ON CONFLICT(bucket) DO UPDATE SET requests=requests+1 WHERE requests < ? RETURNING requests',
  )
    .bind(key, limit)
    .first<{ requests: number }>()
  return !!val
}
export async function bounded(req: Request, max = 40000) {
  if (Number(req.headers.get('content-length') || 0) > max) return null
  const t = await req.text()
  if (t.length > max) return null
  try {
    return JSON.parse(t)
  } catch {
    return null
  }
}

// The local production preview binds no database or private integrations.
export const publicProbeOnly=()=> !env.DB && sec().TAO_PROBE_ONLY === '1'
