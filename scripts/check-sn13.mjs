// Finds out why SN13 does not answer. One file, no install:
//   node scripts/check-sn13.mjs
// It uses the key already saved in .dev.vars by check-subnets.mjs and sends small requests, two at a time.
// A first run answered for a popular word without dates and gave nothing for a date range, so this run
// separates the word, the date format and the size.
// It prints statuses, times and counts. It never prints the key or the text of a post.
import { connect } from 'node:http2'
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

const origin = process.env.SN13_ORIGIN || 'https://constellation.api.cloud.macrocosmos.ai'
const key = (existsSync('.dev.vars') ? parseEnv(readFileSync('.dev.vars', 'utf8')) : {}).MACROCOSMOS_API_KEY
if (!key) {
  console.log('No SN13 key in .dev.vars. Run node scripts/check-subnets.mjs once and paste the key there.')
  process.exit(1)
}
if (!origin.startsWith('http://127.0.0.1') && (process.env.HTTPS_PROXY || process.env.https_proxy)) {
  console.log('SN13 needs HTTP/2, which this network proxy does not carry. Run it on a network without a proxy.')
  process.exit(1)
}
const iso = (back) => new Date(Date.now() - back * 86400000).toISOString()
const X = (keywords, more = {}) => ['OnDemandData', { source: 'X', keywords, limit: 10, ...more }]
const requests = {
  'bittensor, no dates': X(['bittensor']),
  'bittensor, 7 days, full time': X(['bittensor'], { startDate: iso(7), keywordMode: 'any' }),
  'bitcoin, 3 days, full time': X(['bitcoin'], { startDate: iso(3) }),
  'bitcoin, 3 days, date only': X(['bitcoin'], { startDate: iso(3).slice(0, 10) }),
  'two words, any, no dates': X(['bittensor', 'airdrop'], { keywordMode: 'any' }),
  'airdrop, 50, no dates': X(['airdrop'], { limit: 50 }),
}
const limit = Number(process.env.SN13_WAIT || 45000)
function send(method, body) {
  return new Promise((done) => {
    const started = Date.now()
    let connected = 0
    const end = (r) => {
      clearTimeout(timer)
      session.destroy()
      done({ connected, ms: Date.now() - started, ...r })
    }
    const session = connect(origin)
    const timer = setTimeout(() => end({ error: 'no answer' }), limit)
    session.on('connect', () => (connected = Date.now() - started))
    session.on('error', (e) => end({ error: e.code || e.message }))
    const stream = session.request({
      ':method': 'POST',
      ':path': '/sn13.v1.Sn13Service/' + method,
      'content-type': 'application/json',
      authorization: 'Bearer ' + key,
    })
    let status = 0
    let text = ''
    stream.setEncoding('utf8')
    stream.on('response', (h) => (status = h[':status']))
    stream.on('data', (c) => (text += c))
    stream.on('error', (e) => end({ error: e.code || e.message }))
    stream.on('end', () => end({ status, text }))
    stream.end(JSON.stringify(body))
  })
}
const queue = Object.entries(requests)
console.log('Asking SN13 six times, two at a time. Up to ' + Math.ceil((queue.length / 2) * (limit / 60000)) + ' minutes.\n')
const span = (rows) => {
  const t = rows.map((r) => String(r.datetime || '')).filter(Boolean).sort()
  return t.length ? ', ' + t[0].slice(0, 16) + ' to ' + t.at(-1).slice(0, 16) : ''
}
const ask = async ([name, [method, body]]) => {
  const r = await send(method, body)
  let data
  try {
    data = JSON.parse(r.text)
  } catch {}
  const rows = data?.data ?? data?.details
  const said = String(data?.message ?? data?.error ?? '').replaceAll(key, '[hidden]').slice(0, 120)
  console.log(
    [
      name.padEnd(29),
      r.error ? 'FAIL ' + r.error : 'HTTP ' + r.status,
      r.connected ? 'connected in ' + r.connected + ' ms' : 'not connected',
      'total ' + r.ms + ' ms',
      Array.isArray(rows) ? rows.length + ' rows' + span(rows) : '',
      [data?.status, data?.code, said].filter(Boolean).join(' · '),
    ]
      .filter(Boolean)
      .join(' | '),
  )
}
await Promise.all([0, 1].map(async () => {
  while (queue.length) await ask(queue.shift())
}))
console.log('\nDone. You can share this text.')
process.exit(0)
