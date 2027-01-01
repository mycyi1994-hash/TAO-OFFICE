// Checks all five subnets with real requests, from your own computer. Needs Node 24 and nothing else:
//   node scripts/check-subnets.mjs
// It asks for the SN13 key only, because the cloud workspace cannot reach SN13. Add --all to be asked
// for every missing key. Keys are not shown, and stay in .dev.vars on this computer, which Git ignores. The report holds counts, times and costs. It never holds a key,
// the text of a post or a bucket name, so it can be shared.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'
import { http2Post } from './http2-post.mjs'
import { community, generate, publicProof, research } from '../lib/providers.ts'
import { digest, vault } from '../lib/vault.ts'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const file = '.dev.vars'
const keys = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}
keys.CHUTES_MODEL ||= 'google/gemma-4-31B-turbo-TEE'
const wanted = [
  ['MACROCOSMOS_API_KEY', 'SN13 Macrocosmos API key'],
  ['HIPPIUS_ACCESS_KEY', 'SN75 Hippius access key'],
  ['HIPPIUS_SECRET_KEY', 'SN75 Hippius secret key'],
  ['HIPPIUS_BUCKET', 'SN75 Hippius bucket name'],
  ['DESEARCH_API_KEY', 'SN22 Desearch API key'],
  ['CHUTES_API_KEY', 'SN64 Chutes API key'],
]
function ask(label) {
  return new Promise((done) => {
    const line = createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    line.question(label + ' (Enter to skip): ', (value) => {
      line.close()
      process.stdout.write('\n')
      done(value.trim())
    })
    // What is typed or pasted stays off the screen.
    line._writeToOutput = () => {}
  })
}
if (process.stdin.isTTY)
  for (const [name, label] of process.argv.includes('--all') ? wanted : wanted.slice(0, 1))
    if (!keys[name]) keys[name] = await ask(label)
writeFileSync(
  file,
  Object.entries(keys)
    .filter(([, v]) => v)
    .map(([k, v]) => k + '=' + v)
    .join('\n') + '\n',
  { mode: 0o600 },
)

// The product code uses fetch. SN13 answers HTTP/2 only, so that one host goes through HTTP/2 here.
const plainFetch = globalThis.fetch
globalThis.fetch = async (url, init = {}) => {
  if (new URL(url).hostname !== 'constellation.api.cloud.macrocosmos.ai') return plainFetch(url, init)
  const r = await http2Post(String(url), init.headers, init.body, { signal: init.signal })
  return new Response(r.body, { status: r.status, headers: { 'content-type': String(r.headers['content-type'] || '') } })
}
const tests = {
  'SN13 Macrocosmos · X posts': [
    ['MACROCOSMOS_API_KEY'],
    async () => {
      const posts = await community(keys, 'bittensor', 3)
      const days = [...new Set(posts.map((p) => p.title.slice(4)))].sort()
      if (!posts.length) throw Error('the request worked but returned no posts')
      return posts.length + ' posts · ' + days[0] + ' to ' + days.at(-1)
    },
  ],
  'SN19 Blockmachine · Base USDC': [
    [],
    async () => {
      const p = await publicProof()
      return 'block ' + p.block + ' · receipt and event match · ' + p.observedMicro / 1e6 + ' USDC'
    },
  ],
  'SN22 Desearch · web search': [
    ['DESEARCH_API_KEY'],
    async () => {
      const info = {}
      const pages = await research(keys, 'subnets', 'bittensor.com', info)
      return pages.length + ' pages · ' + pages.filter((p) => p.full).length + ' full texts · $' + (info.cost ?? 0).toFixed(4)
    },
  ],
  'SN64 Chutes · model reply': [
    ['CHUTES_API_KEY'],
    async () => {
      const r = await generate(keys, 'Answer in one short sentence.', [
        { role: 'user', content: 'What must be checked before announcing that everyone was paid?' },
      ])
      return r.model + ' · ' + r.tokens + ' tokens'
    },
  ],
  'SN75 Hippius · save and read back': [
    ['HIPPIUS_ACCESS_KEY', 'HIPPIUS_SECRET_KEY', 'HIPPIUS_BUCKET'],
    async () => {
      const body = JSON.stringify({ note: 'TAO Office connection check', at: new Date().toISOString() })
      await vault(keys, 'connection-check', 'connection-check', body)
      const back = await vault(keys, 'connection-check', 'connection-check')
      if ((await digest(back)) !== (await digest(body))) throw Error('the record read back differs')
      return body.length + ' bytes · the record read back is identical'
    },
  ],
}
const secret = wanted.map(([n]) => keys[n]).filter((v) => v && v.length > 5)
const hide = (text) => secret.reduce((t, v) => t.replaceAll(v, '[hidden]'), text)
// A provider that never answers must not leave the window waiting without a word.
const within = (work, ms) =>
  Promise.race([work, new Promise((_, no) => setTimeout(() => no(Error('no answer within ' + ms / 1000 + ' s')), ms))])
console.log('\nChecking. This usually takes about 10 seconds and never more than 60.')
const lines = await Promise.all(
  Object.entries(tests).map(async ([name, [needs, run]]) => {
    if (needs.some((n) => !keys[n])) return ['SKIP', name, 'no key']
    const started = Date.now()
    try {
      return ['PASS', name, (await within(run(), 60000)) + ' · ' + (Date.now() - started) + ' ms']
    } catch (e) {
      return ['FAIL', name, hide(String(e?.message || e)).slice(0, 200)]
    }
  }),
)
const passed = lines.filter(([s]) => s === 'PASS').length
const report = [
  'Real subnet check · ' + new Date().toISOString() + ' · Node ' + process.version,
  ...lines.map((l) => l.join('  ')),
  passed + ' of 5 subnets answered for real',
].join('\n')
console.log('\n' + report + '\n')
mkdirSync('outputs', { recursive: true })
writeFileSync('outputs/subnet-check.txt', report + '\n')
console.log('Saved to outputs/subnet-check.txt. It holds no key and can be shared.')
process.exit(0)
