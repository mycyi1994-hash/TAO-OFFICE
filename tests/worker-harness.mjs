// Exercise the actual route handlers under Node with a local SQL binding and a test-only identity.
import { registerHooks } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
const db = new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('../drizzle/0000_smooth_sugar_man.sql', import.meta.url), 'utf8'))
const sql = new Map()
const DB = {
  prepare(statement) {
    if (!sql.has(statement)) sql.set(statement, db.prepare(statement))
    const s = sql.get(statement)
    return {
      bind: (...values) => ({
        first: async () => s.get(...values) || null,
        run: async () => s.run(...values),
      }),
    }
  },
}
export const binding = { DB }
export function who(user) {
  globalThis.testTaoOwner = user
}
globalThis.mockBindings = binding
registerHooks({
  resolve(specifier, ctx, next) {
    if (specifier === 'cloudflare:workers')
      return { url: 'data:text/javascript,export const env=globalThis.mockBindings', shortCircuit: true }
    if (specifier.endsWith('/chatgpt-auth'))
      return {
        url: 'data:text/javascript,export async function getChatGPTUser(){return {userId:globalThis.testTaoOwner}}',
        shortCircuit: true,
      }
    if (specifier.startsWith('.') && ctx.parentURL?.endsWith('.ts') && !/\.\w+$/.test(specifier))
      return next(specifier + '.ts', ctx)
    return next(specifier, ctx)
  },
})
export const state = await import('../app/api/state/route.ts')
export const ai = await import('../app/api/ai/route.ts')
export const archive = await import('../app/api/archive/route.ts')
export const tools = await import('../app/api/tools/route.ts')
export const head = {
  'x-tao-office': '1',
  'content-type': 'application/json',
  'sec-fetch-site': 'same-origin',
}
export const get = () => state.GET(new Request('https://test.invalid/api/state'))
export const post = (route, body, headers = head) =>
  route.POST(
    new Request('https://test.invalid/api/test', { method: 'POST', headers, body: JSON.stringify(body) }),
  )
export async function result(promise, code = 200) {
  const r = await promise
  const d = await r.json()
  assert.equal(r.status, code, d.error)
  assert.equal(r.headers.get('cache-control'), 'private, no-store')
  return d
}
export const stop = () => db.close()
