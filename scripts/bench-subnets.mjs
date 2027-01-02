// Measures the real subnet calls the product makes: how often they succeed, how long they take and what they cost.
// Start the live server first (npm run build && npm run live:local), then:
//   node scripts/bench-subnets.mjs [calls per subnet, default 20]
// Every call goes through the product's own routes, so the numbers include the worker and the adapter.
// SN13 accepts HTTP/2 only. It is measured with scripts/check-sn13.mjs on a network that carries it.
import { writeFileSync } from 'node:fs'
import { team } from '../app/studio.ts'

const base = process.env.APP_URL || 'http://127.0.0.1:3100/'
const count = Math.min(40, Math.max(1, Number(process.argv[2]) || 20))
const writer = { ...team(0, 'en').people.find((p) => p.tools.includes(64)), limit: 200 }
const topics = ['airdrop payout', 'USDC on Base', 'community giveaway rules', 'hackathon prize terms', 'token reward claim']
const post = async (path, body) => {
  const started = Date.now()
  try {
    const r = await fetch(base + 'api/' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-tao-office': '1' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60000),
    })
    const data = await r.json().catch(() => ({}))
    return { ok: r.ok, ms: Date.now() - started, data }
  } catch {
    return { ok: false, ms: Date.now() - started, data: {} }
  }
}
const jobs = {
  'SN19 Blockmachine · public check of one finalized USDC transfer (5 RPC reads)': () =>
    post('tools', { net: 19, publicCheck: true }).then((r) => ({ ...r, ok: r.ok && r.data.result?.matched === true })),
  'SN22 Desearch · web search, 10 results': (i) =>
    post('tools', { net: 22, query: topics[i % topics.length] + ' ' + (2020 + (i % 7)) }).then((r) => ({
      ...r,
      ok: r.ok && Array.isArray(r.data.result),
      cost: r.data.info?.cost,
    })),
  'SN64 Chutes · one short reply': (i) =>
    post('ai', {
      staff: writer,
      query: 'In two sentences, tell a campaign winner how to check a USDC transfer on Base. Variant ' + i + '.',
      history: [],
      context: '',
      rule: '',
      lang: 'en',
    }).then((r) => ({ ...r, ok: r.ok && !!r.data.text, tokens: r.data.tokens, model: r.data.model })),
  'SN75 Hippius · store one approved record and read it back': (i) =>
    post('archive', {
      save: { title: 'Benchmark record ' + i, rule: '', body: 'Written by scripts/bench-subnets.mjs at ' + new Date().toISOString(), date: new Date().toISOString().slice(0, 10), mode: 'benchmark' },
    }).then((r) => ({ ...r, ok: r.ok && !!r.data.id })),
}
const pick = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)]
const lines = ['Subnet calls through the product · ' + new Date().toISOString() + ' · ' + count + ' calls each, 4 at a time']
await Promise.all(
  Object.entries(jobs).map(async ([name, run], index) => {
    const results = []
    const n = name.startsWith('SN75') ? Math.min(count, 10) : count
    for (let i = 0; i < n; i += 4) results.push(...(await Promise.all(Array.from({ length: Math.min(4, n - i) }, (_, k) => run(i + k)))))
    const good = results.filter((r) => r.ok)
    const times = good.map((r) => r.ms).sort((a, b) => a - b)
    const cost = good.reduce((sum, r) => sum + (Number(r.cost) || 0), 0)
    const tokens = good.reduce((sum, r) => sum + (Number(r.tokens) || 0), 0)
    lines[index + 1] =
      name +
      '\n  ' +
      good.length +
      ' of ' +
      n +
      ' succeeded' +
      (times.length ? ' · median ' + pick(times, 0.5) + ' ms · 95th percentile ' + pick(times, 0.95) + ' ms · slowest ' + times.at(-1) + ' ms' : '') +
      (cost ? ' · charged $' + cost.toFixed(4) + ' in all, $' + (cost / good.length).toFixed(4) + ' a call' : '') +
      (tokens ? ' · ' + Math.round(tokens / good.length) + ' tokens a call · ' + good[0].model : '')
  }),
)
const text = lines.join('\n') + '\n'
writeFileSync('outputs/subnet-bench.txt', text)
console.log(text)
