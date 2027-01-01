// Run the production build against the real subnets, on this machine only.
// Keys come from .dev.vars, which git ignores. The page gets a fixed local identity, so this must
// never be reachable from another machine: it listens on 127.0.0.1 and refuses other hosts.
// Every outside request is counted in outputs/live-calls.jsonl by host, status and time.
// Addresses, headers and bodies are not written there.
//   npm run build && npm run live:local
import { createServer } from 'node:http'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'
import { Miniflare, Response as WorkerResponse } from 'miniflare'
import { http2Post } from './http2-post.mjs'

const port = Number(process.env.PORT || 3100)
const vars = existsSync('.dev.vars') ? parseEnv(readFileSync('.dev.vars', 'utf8')) : {}
const bindings = Object.fromEntries(Object.entries(vars).filter(([, v]) => v))
const providers = {
  'constellation.api.cloud.macrocosmos.ai': 13,
  'rpc-base.blockmachine.io': 19,
  'api.desearch.ai': 22,
  'llm.chutes.ai': 64,
  's3.hippius.com': 75,
}
mkdirSync('outputs', { recursive: true })
const note = (entry) => appendFileSync('outputs/live-calls.jsonl', JSON.stringify(entry) + '\n')

const root = resolve('dist/server')
const config = JSON.parse(readFileSync(resolve(root, 'wrangler.json'), 'utf8'))
const worker = new Miniflare({
  name: config.name,
  compatibilityDate: config.compatibility_date,
  compatibilityFlags: config.compatibility_flags,
  modulesRoot: root,
  modules: [
    config.main,
    ...readdirSync(root, { recursive: true }).filter((p) => p.endsWith('.js') && p !== config.main),
  ].map((p) => ({ type: 'ESModule', path: resolve(root, p) })),
  assets: { directory: resolve(root, config.assets.directory), routerConfig: { has_user_worker: true } },
  bindings,
  d1Databases: { DB: 'tao-office-live' },
  async outboundService(request) {
    const url = new URL(request.url)
    const net = url.protocol === 'https:' ? providers[url.hostname] : undefined
    if (!net) return new WorkerResponse('Not a configured provider', { status: 403 })
    const started = Date.now()
    const headers = new Headers(request.headers)
    for (const name of ['host', 'content-length', 'cf-connecting-ip', 'cf-worker', 'x-forwarded-proto'])
      headers.delete(name)
    const body = request.method === 'GET' ? undefined : await request.arrayBuffer()
    try {
      const h2 = net === 13 ? await http2Post(url, Object.fromEntries(headers), Buffer.from(body)) : null
      const r = h2
        ? { status: h2.status, headers: Object.entries(h2.headers).map(([k, v]) => [k, String(v)]) }
        : await fetch(url, { method: request.method, headers, body, redirect: 'manual' })
      const data = h2 ? h2.body : await r.arrayBuffer()
      note({ net, host: url.hostname, method: request.method, status: r.status, ms: Date.now() - started, at: new Date().toISOString() })
      const out = new Headers(r.headers)
      for (const name of ['content-encoding', 'content-length', 'transfer-encoding']) out.delete(name)
      return new WorkerResponse(data, { status: r.status, headers: out })
    } catch (e) {
      note({ net, host: url.hostname, method: request.method, status: 0, ms: Date.now() - started, at: new Date().toISOString() })
      throw e
    }
  },
})
const db = await worker.getD1Database('DB')
for (const statement of readFileSync('drizzle/0000_smooth_sugar_man.sql', 'utf8').split('--> statement-breakpoint'))
  await db.prepare(statement.trim().replace(/;$/, '')).run()

const identity = {
  'oai-authenticated-user-id': 'local-owner',
  'oai-authenticated-user-email': 'owner@localhost',
}
createServer(async (req, res) => {
  const host = (req.headers.host || '').split(':')[0]
  if (!['127.0.0.1', 'localhost'].includes(host)) return res.writeHead(403).end()
  try {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const headers = new Headers()
    for (const [k, v] of Object.entries(req.headers))
      if (!k.startsWith('oai-') && !['connection', 'content-length', 'transfer-encoding'].includes(k))
        headers.set(k, Array.isArray(v) ? v.join(', ') : v)
    for (const [k, v] of Object.entries(identity)) headers.set(k, v)
    const r = await worker.dispatchFetch('http://127.0.0.1:' + port + req.url, {
      method: req.method,
      headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
      redirect: 'manual',
    })
    const out = Object.fromEntries(r.headers)
    delete out['content-encoding']
    delete out['content-length']
    delete out['transfer-encoding']
    res.writeHead(r.status, out).end(Buffer.from(await r.arrayBuffer()))
  } catch (e) {
    res.writeHead(500).end(String(e?.message || e))
  }
}).listen(port, '127.0.0.1', () => {
  const on = { 13: 'MACROCOSMOS_API_KEY', 22: 'DESEARCH_API_KEY', 64: 'CHUTES_API_KEY', 75: 'HIPPIUS_ACCESS_KEY' }
  console.log('TAO Office · real providers · http://127.0.0.1:' + port)
  console.log('SN19 public RPC · ' + Object.entries(on).map(([n, k]) => 'SN' + n + (bindings[k] ? ' key set' : ' no key')).join(' · '))
})
