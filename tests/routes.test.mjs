import { test, after, afterEach } from 'node:test'
import { strict as assert } from 'node:assert'
import {
  binding,
  who,
  ai,
  archive,
  tools,
  state,
  head,
  get,
  post,
  result,
  stop,
} from './worker-harness.mjs'
import { team } from '../app/studio.ts'
const old = globalThis.fetch
globalThis.fetch = async () => {
  throw Error('Unexpected network')
}
afterEach(() => {
  globalThis.fetch = async () => {
    throw Error('Unexpected network')
  }
})
after(() => {
  globalThis.fetch = old
  stop()
})
test('anonymous users only see device mode', async () => {
  who('')
  const x = await result(get())
  assert(x.local)
  assert.deepEqual(x.tools, {})
  for (const route of [state, ai, tools, archive]) await result(post(route, {}), 401)
})
test('cross-site POST and missing application header are rejected', async () => {
  who('owner')
  for (const route of [state, ai, tools, archive])
    for (const headers of [
      { ...head, 'sec-fetch-site': 'cross-site' },
      { 'content-type': 'application/json' },
    ])
      await result(post(route, {}, headers), 401)
})
test('independent owners and optimistic concurrency', async () => {
  who('one')
  assert.equal((await result(get())).version, 0)
  const data = team()
  await result(post(state, { version: 0, data }))
  await result(post(state, { version: 0, data }), 409)
  const seq = await Promise.all(
    [1, 2].map((i) => post(state, { version: 1, data: { ...data, title: 'Team ' + i } })),
  )
  assert.deepEqual(seq.map((r) => r.status).sort(), [200, 409])
  assert.equal((await result(get())).version, 2)
  who('two')
  assert.equal((await result(get())).version, 0)
  await result(post(state, { version: 0, data: team(3) }))
  assert.equal((await result(get())).data.title, team(3).title)
})
test('invalid office and enormous body rejected', async () => {
  who('limits')
  await result(post(state, { version: -1, data: {} }), 400)
  await result(post(state, { version: 0, data: team(), noise: 'x'.repeat(1500001) }), 400)
  await result(
    post(state, {
      version: 0,
      data: { ...team(), chats: { a: [{ who: '나', text: 'x'.repeat(12001), mode: '' }] } },
    }),
    400,
  )
})
test('secret values never appear on the capability endpoint', async () => {
  binding.CHUTES_API_KEY = 'private-placeholder'
  binding.CHUTES_MODEL = 'test-model'
  binding.HIPPIUS_SECRET_KEY = 'private-placeholder'
  who('safe')
  const r = await result(get())
  assert(r.tools[64] && r.tools[19])
  assert(!JSON.stringify(r).includes('private-placeholder'))
})
test('agent capability and daily budget are checked before generation', async () => {
  who('model')
  const staff = { ...team().people[0], limit: 1 }
  const data = { staff, history: [], rule: 'UTC', query: 'agenda', context: '' }
  let calls = 0
  globalThis.fetch = async (u, i) => {
    calls++
    assert.equal(new URL(u).hostname, 'llm.chutes.ai')
    assert.match(JSON.parse(i.body).messages[0].content, /UTC/)
    return Response.json({ id: 'fixture', choices: [{ message: { content: 'test-answer' } }] })
  }
  await result(post(ai, { ...data, staff: { ...staff, tools: [13] } }), 403)
  assert.equal((await result(post(ai, data))).text, 'test-answer')
  await result(post(ai, data), 429)
  assert.equal(calls, 1)
})
test('invalid search, unsupported net and hash fail without network', async () => {
  who('tools')
  for (const payload of [
    { net: 22, query: 'word', domain: 'file:///path' },
    { net: 13, query: ' ' },
    { net: 19, hashes: ['bad'] },
    { net: 12 },
  ])
    await result(post(tools, payload), 400)
})
test('SN75 rejects another owner and changed storage response', async () => {
  binding.HIPPIUS_BUCKET = 'test-bucket'
  binding.HIPPIUS_ACCESS_KEY = 'test-value'
  who('archive1')
  const store = new Map()
  globalThis.fetch = async (url, init) => {
    if (init.method === 'PUT') {
      store.set(url, init.body)
      return new Response('')
    }
    if (store.has(url)) return new Response(store.get(url))
    return new Response('', { status: 404 })
  }
  const save = { title: 'approved', body: 'synthetic', rule: 'UTC + KST', date: '2027', mode: 'test' }
  const { id, record } = await result(post(archive, { save }))
  assert.deepEqual(save, record)
  assert.deepEqual((await result(post(archive, { id }))).record, save)
  who('archive2')
  await result(post(archive, { id }), 502)
  who('archive1')
  // An office with no copy asks for the newest record that carries a rule.
  const newest = await result(post(archive, { latest: true }))
  assert.equal(newest.id, id)
  assert.equal(newest.record.rule, 'UTC + KST')
  const plain = { ...save, rule: '', body: 'no rule here' }
  await result(post(archive, { save: plain }))
  assert.equal((await result(post(archive, { latest: true }))).id, id, 'a record without a rule does not replace it')
  who('archive2')
  await result(post(archive, { latest: true }), 502)
  who('archive1')
  store.set([...store.keys()][0], '{"title":"changed"}')
  await result(post(archive, { id }), 502)
  await result(post(archive, { latest: true }), 502)
})

test('SN75 / exact 120 request boundary with interleaved owners', async () => {
  const { reserve } = await import('../lib/access.ts')
  for (let i = 0; i < 120; i++) assert.equal(await reserve('full', '75', 120), true)
  assert.equal(await reserve('full', '75', 120), false)
  assert.equal(await reserve('independent', '75', 120), true)
  assert.equal(await reserve('full', '19', 100), true)
})
test('SN64 / zero per-person limit is enforced', async () => {
  who('strict')
  const staff = { ...team().people[0], limit: 0 }
  await result(post(ai, { staff, history: [], rule: '', query: 'Hello', context: '' }), 429)
})
