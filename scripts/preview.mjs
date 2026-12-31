// Serve the production build on a private Cloud preview. No user ID, D1, .dev.vars or
// paid provider bindings. Only public, read-only Blockmachine traffic can leave workerd.
import { Miniflare, Response as WorkerResponse } from 'miniflare'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
const root = resolve('dist/server')
const config = JSON.parse(readFileSync(resolve(root, 'wrangler.json'), 'utf8'))
const server = new Miniflare({
  name: config.name,
  host: '0.0.0.0',
  port: 3000,
  compatibilityDate: config.compatibility_date,
  compatibilityFlags: config.compatibility_flags,
  modulesRoot: root,
  modules: [
    config.main,
    ...readdirSync(root, { recursive: true }).filter(
      (path) => path.endsWith('.js') && path !== config.main,
    ),
  ].map((path) => ({ type: 'ESModule', path: resolve(root, path) })),
  assets: { directory: resolve(root, config.assets.directory), routerConfig: { has_user_worker: true } },
  bindings: { TAO_PROBE_ONLY: '1' },
  async outboundService(request) {
    const reject = () => new WorkerResponse('Read-only preview', { status: 403 })
    if (request.method !== 'POST' || request.url !== 'https://rpc-base.blockmachine.io/') return reject()
    const body = await request.text()
    if (
      !['eth_getLogs', 'eth_getBlockByNumber', 'eth_chainId', 'eth_getTransactionReceipt'].includes(
        JSON.parse(body).method,
      )
    )
      return reject()
    const r = await fetch(request.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(12000),
    })
    return new WorkerResponse(await r.text(), {
      status: r.status,
      headers: { 'Content-Type': 'application/json' },
    })
  },
})
console.log('TAO Office · read-only preview', String(await server.ready))
