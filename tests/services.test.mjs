import { strict as assert } from 'node:assert'
import { test, afterEach, beforeEach } from 'node:test'
import { decode, contract, generate, receipts, community, research, safeURL, walletMark, termsWindow, redact } from '../lib/providers.ts'
import { vault, digest } from '../lib/vault.ts'
const original = globalThis.fetch
beforeEach(() => {
  globalThis.fetch = () => {
    throw Error('External requests forbidden')
  }
})
afterEach(() => {
  globalThis.fetch = original
})
const tx = '0x' + 'b'.repeat(64)
const blockHash = '0x' + 'c'.repeat(64)
const from = '0x' + '1'.repeat(40),
  to = '0x' + '2'.repeat(40)
const topic = (a) => '0x' + '0'.repeat(24) + a.slice(2)
const event = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const log = {
  address: contract,
  topics: [event, topic(from), topic(to)],
  logIndex: '0x1',
  data: '0x' + (10000000).toString(16).padStart(64, '0'),
}
const receipt = { transactionHash: tx, blockHash, status: '0x1', blockNumber: '0xa', logs: [log] }
const expected = { key: '8453:' + tx + ':1', to, amount: 10000000 }
const credentials = {
  DESEARCH_API_KEY: 'example',
  MACROCOSMOS_API_KEY: 'example',
  CHUTES_MODEL: 'small',
  CHUTES_API_KEY: 'example',
  HIPPIUS_ACCESS_KEY: 'test',
  HIPPIUS_SECRET_KEY: 'dummy',
  HIPPIUS_BUCKET: 'test-private',
}
test('decode / Base native USDC and Transfer sender', () => {
  assert.deepEqual(decode(receipt, tx, from), [expected])
  assert.deepEqual(decode(receipt, tx, to), [])
  assert.throws(() => decode({ ...receipt, status: '0x0' }, tx, from))
  assert.throws(() => decode(receipt, blockHash, from))
})
test('decode / repeated TX with distinct indices is preserved', () => {
  const items = decode({ ...receipt, logs: [log, { ...log, logIndex: '0x2' }] }, tx, from)
  assert.equal(items.length, 2)
  assert.notEqual(items[0].key, items[1].key)
})
for (const [name, fragment] of [
  ['non-USDC contract', { address: from }],
  ['removed', { removed: true }],
  ['wrong event', { topics: [tx, topic(from), topic(to)] }],
  ['bad topic padding', { topics: [event, tx, topic(to)] }],
  ['extra topic', { topics: [event, topic(from), topic(to), tx] }],
  ['malformed amount', { data: '0x18' }],
  ['zero amount', { data: '0x' + '0'.repeat(64) }],
])
  test('decode / ignores ' + name, () =>
    assert.deepEqual(decode({ ...receipt, logs: [{ ...log, ...fragment }] }, tx, from), []),
  )
for (const [name, fragment] of [
  ['oversized amount', { data: '0x' + 'f'.repeat(64) }],
  ['no log index', { logIndex: 'invalid' }],
])
  test('decode / blocks ' + name, () =>
    assert.throws(() => decode({ ...receipt, logs: [{ ...log, ...fragment }] }, tx, from)),
  )
function rpc(opts = {}) {
  let calls = []
  globalThis.fetch = async (url, init) => {
    assert.equal(url, 'https://rpc-base.blockmachine.io')
    assert.equal(init.redirect, 'manual')
    const { method, params } = JSON.parse(init.body)
    calls.push(method)
    if (opts.badFirst && calls.length === 1) return new Response('', { status: opts.badFirst })
    const result =
      method === 'eth_chainId'
        ? opts.net || '0x2105'
        : method === 'eth_getTransactionReceipt'
          ? opts.pending
            ? null
            : opts.receipt || receipt
          : params[0] === 'finalized'
            ? { number: opts.finalized || '0xc' }
            : { timestamp: opts.time || '0x3e8', hash: opts.hash || blockHash }
    if (opts.old && method === 'eth_getBlockByNumber' && params[0] !== 'finalized')
      return Response.json({ error: opts.old })
    if (opts.gone && method === 'eth_getBlockByNumber' && params[0] !== 'finalized')
      return Response.json({ result: null })
    return Response.json({ result })
  }
  return calls
}
test('SN19 / finalized receipt, input dedupe and keyless URL', async () => {
  const calls = rpc()
  const v = await receipts({}, [tx, tx.toUpperCase()], from, 1000, 1000)
  assert.equal(v.duplicates, 1)
  assert.deepEqual(v.logs, [expected])
  assert.deepEqual(calls, [
    'eth_chainId',
    'eth_getBlockByNumber',
    'eth_getTransactionReceipt',
    'eth_getBlockByNumber',
  ])
})
test('SN19 / HTTP 500 retry is bounded and preserves the provider error', async () => {
  const calls = rpc({ badFirst: 500 })
  assert.equal((await receipts({}, [tx], from, 999, 1001)).logs.length, 1)
  assert.equal(calls.length, 5)
  let attempts = 0
  globalThis.fetch = async () => {
    attempts++
    return new Response('', { status: 500 })
  }
  await assert.rejects(() => receipts({}, [tx], from, 999, 1001), /500 · 제공사 서버/)
  assert.equal(attempts, 3)
})
test('SN19 / transient RPC failure retries a read', async () => {
  const calls = rpc({ badFirst: 503 })
  assert.equal((await receipts({}, [tx], from, 999, 1001)).logs.length, 1)
  assert.equal(calls.length, 5)
})
for (const [name, opts] of [
  ['wrong chain', { net: '0x1' }],
  ['missing finality', { finalized: 'no' }],
])
  test('SN19 / rejects ' + name, async () => {
    rpc(opts)
    await assert.rejects(() => receipts({}, [tx], from, 999, 1001))
  })
for (const [name, opts] of [
  ['missing TX', { pending: true }],
  ['not finalized', { finalized: '0x1' }],
  ['reorg', { hash: tx }],
  ['outside period', { time: '0xff' }],
  ['bad block number', { receipt: { ...receipt, blockNumber: 'nan' } }],
  ['reverted TX', { receipt: { ...receipt, status: '0x0' } }],
])
  test('SN19 / flags ' + name, async () => {
    rpc(opts)
    const r = await receipts({}, [tx], from, 999, 1001)
    assert.equal(r.logs.length, 0)
    assert.equal(r.issues.length, 1)
  })
test('SN13 / deduplicates posts and masks handles', async () => {
  const info = {}
  globalThis.fetch = async (url, init) => {
    assert.equal(new URL(url).hostname, 'constellation.api.cloud.macrocosmos.ai')
    const q = JSON.parse(init.body)
    assert.equal(q.source, 'X')
    assert.equal(q.limit, 10)
    assert.deepEqual(q.keywords, ['Orbit'])
    return Response.json({
      data: [
        { content: '@chris when?', uri: 'https://x.com/user/status/9' },
        { content: '@someone when?', url: 'https://twitter.com/user/status/9?utm=test' },
        { content: 'RT @name money?' },
      ],
    })
  }
  const list = await community(credentials, 'Orbit', 3, info)
  assert.equal(list.length, 1)
  assert.equal(list[0].url, 'https://x.com/i/status/9')
  assert.equal(info.items, 1)
  assert.doesNotMatch(list[0].excerpt, /@/)
})
test('SN13 / absence and provider error are separate', async () => {
  globalThis.fetch = async () => Response.json({ data: [] })
  assert.deepEqual(await community(credentials, 'word'), [])
  globalThis.fetch = async () => new Response('', { status: 429 })
  await assert.rejects(() => community(credentials, 'word'), /429/)
})
test('SN22 / pinned domain, full text, billing header and highlights', async () => {
  const info = {}
  let count = 0
  globalThis.fetch = async (url, init) => {
    const u = new URL(url)
    count++
    assert.equal(u.hostname, 'api.desearch.ai')
    if (u.pathname === '/search') {
      const q = JSON.parse(init.body)
      assert.equal(q.count, 10)
      assert.equal(q.query, 'site:example.org orbit')
      return Response.json(
        {
          results: [
            { title: 'one', url: 'https://example.org/terms', highlights: ['matched'] },
            { title: 'excluded', url: 'https://example.org.bad.invalid/terms' },
            { title: 'excluded', url: 'javascript:alert(1)' },
            { title: 'two', url: 'https://www.example.org/archive', highlights: ['cached summary'] },
          ],
        },
        { headers: { 'X-Desearch-Cost-Usd': '0.003' } },
      )
    }
    assert.equal(u.pathname, '/web/extract')
    if (u.searchParams.get('url').includes('archive')) return new Response('', { status: 404 })
    return new Response('10 USDC per recipient', {
      headers: { 'Content-Type': 'text/plain', 'X-Desearch-Cost-Usd': '0.001' },
    })
  }
  const r = await research(credentials, 'orbit', 'example.org', info)
  assert.equal(count, 3)
  assert.equal(r.length, 2)
  assert.equal(info.cost, 0.004)
  assert(r[0].full)
  assert.equal(r[0].excerpt, '10 USDC per recipient')
  assert(!r[1].full)
  assert.equal(r[1].excerpt, 'cached summary')
})
test('SN22 / reject unsafe sources', () => {
  for (const x of [
    'http://example.org',
    'https://user:pw@example.org',
    'https://127.0.0.1/',
    'data:text/plain,xx',
    'https://example.org:8080',
    'https://localhost/',
    'file:///bad',
  ])
    assert.equal(safeURL(x), '')
})
test('SN64 / whitelist fallback, IDs and token usage', async () => {
  globalThis.fetch = async (url, init) => {
    const q = JSON.parse(init.body)
    assert.equal(q.model, 'small')
    assert.equal(q.messages[0].role, 'system')
    assert.equal(q.stream, false)
    return Response.json({
      id: 'model-request',
      choices: [{ message: { content: 'Response' } }],
      usage: { total_tokens: 70 },
    })
  }
  const r = await generate(credentials, 'role', [], 'not-allowed')
  assert.equal(r.tokens, 70)
  assert.equal(r.requestId, 'model-request')
  assert.equal(r.text, 'Response')
})
test('SN64 / a cut-off answer is flagged and an empty one names the cause', async () => {
  const reply = (message, finish_reason) => {
    globalThis.fetch = async () => Response.json({ choices: [{ message, finish_reason }] })
  }
  reply({ content: 'Complete' }, 'stop')
  assert.equal((await generate(credentials, 'role', [])).truncated, false)
  reply({ content: 'Half of a rep' }, 'length')
  const cut = await generate(credentials, 'role', [])
  assert.equal(cut.truncated, true)
  assert.equal(cut.text, 'Half of a rep')
  reply({ content: null, reasoning_content: 'thinking' }, 'length')
  await assert.rejects(() => generate(credentials, 'role', []), /길이 한도/)
  reply({ content: '' }, 'stop')
  await assert.rejects(() => generate(credentials, 'role', []), /빈 응답/)
})
test('SN64 / charged requests do not retry silently', async () => {
  let calls = 0
  globalThis.fetch = async () => {
    calls++
    return new Response('', { status: 503 })
  }
  await assert.rejects(() => generate(credentials, 'role', []))
  assert.equal(calls, 1)
})
test('SN75 / private paths, signature envelope and readback integrity', async () => {
  const store = new Map(),
    raw = JSON.stringify({ rule: 'KST and UTC' }),
    id = await digest(raw)
  globalThis.fetch = async (url, init) => {
    const u = new URL(url)
    assert.equal(u.hostname, 's3.hippius.com')
    assert.match(init.headers.Authorization, /decentralized\/s3\/aws4_request/)
    assert.doesNotMatch(url, /dummy|chris/)
    if (init.method === 'PUT') {
      store.set(url, init.body)
      return new Response('')
    }
    if (!store.has(url)) return new Response('', { status: 404 })
    return new Response(store.get(url))
  }
  await vault(credentials, 'chris', id, raw)
  assert.equal(await vault(credentials, 'chris', id), raw)
  await assert.rejects(() => vault(credentials, 'second-owner', id))
  await assert.rejects(() => vault(credentials, 'chris', '../path'))
})
test('missing credentials fail before any outbound request', async () => {
  let count = 0
  globalThis.fetch = async () => {
    count++
    throw Error()
  }
  for (const f of [
    () => community({}, 'x'),
    () => research({}, 'x'),
    () => generate({}, 'hello', []),
    () => vault({}, 'u', 'abc'),
  ])
    await assert.rejects(f)
  assert.equal(count, 0)
})

test('SN75 / optional read-only partner link contains no secret, roster or team rules', async () => {
  const { partnerURL } = await import('../lib/vault.ts')
  const store = new Map()
  globalThis.fetch = async (url, init) => {
    if (init.method === 'PUT') {
      store.set(url, init.body)
      return new Response('')
    }
    return new Response(store.get(url))
  }
  const payload = { summary: '9 matched', ledger: ['A01 10 USDC'], checkedAt: new Date().toISOString() }
  const link = new URL(await partnerURL(credentials, 'owner', payload))
  assert.equal(link.searchParams.get('X-Amz-Expires'), '900')
  assert.equal(link.hostname, 's3.hippius.com')
  assert.match(link.pathname, /\/report-[a-f0-9]{64}.json/)
  assert.doesNotMatch(link.href, /dummy|9 matched|A01|owner/)
  assert.equal([...store.values()][0].includes('rule'), false)
  await assert.rejects(() => partnerURL(credentials, 'owner', { ...payload, summary: from }))
})
test('SN19 / public probe compares the same event from a receipt and the finalized log list', async () => {
  const { publicProof } = await import('../lib/providers.ts')
  globalThis.fetch = async (url, init) => {
    const q = JSON.parse(init.body)
    assert.equal(url, 'https://rpc-base.blockmachine.io')
    const block = { number: '0xa', timestamp: '0x3e8', hash: blockHash }
    const result =
      q.method === 'eth_getLogs'
        ? [{ ...log, transactionHash: tx }]
        : q.method === 'eth_chainId'
          ? '0x2105'
          : q.method === 'eth_getTransactionReceipt'
            ? receipt
            : block
    return Response.json({ result })
  }
  const r = await publicProof()
  assert.equal(r.duplicateInputs, 1)
  assert.equal(r.observedMicro, 10000000)
  assert(r.matched)
  assert(!JSON.stringify(r).includes(from) && !JSON.stringify(r).includes(to))
})
test('SN19 / public probe never synthesizes a transfer for an empty block', async () => {
  const { publicProof } = await import('../lib/providers.ts')
  globalThis.fetch = async (url, init) =>
    Response.json({
      result:
        JSON.parse(init.body).method === 'eth_getLogs'
          ? []
          : { number: '0xa', timestamp: '0x3e8', hash: blockHash },
    })
  await assert.rejects(() => publicProof(), /찾지/)
})

test('SN13 / nested retweet flags and day boundaries do not influence the selected period', async () => {
  const recent = new Date(Date.now() - 10000).toISOString()
  const earlier = new Date(Date.now() - 86400000 * 2).toISOString()
  globalThis.fetch = async () =>
    Response.json({
      status: 'success',
      data: [
        { content: 'When?', datetime: recent, tweet: { id: '156', is_retweet: true } },
        { content: 'Claim?', datetime: recent, tweet: { id: '160', isRetweet: true } },
        { content: 'How?', datetime: earlier, tweet: { id: '165' } },
        { content: 'Where is my receipt?', datetime: recent, tweet: { id: '170' } },
      ],
    })
  assert.equal((await community(credentials, 'word', 1)).length, 1)
  assert.equal((await community(credentials, 'word', 3)).length, 2)
})
test('SN13 / an error inside a successful HTTP response does not mean zero questions', async () => {
  globalThis.fetch = async () => Response.json({ status: 'error', data: [] })
  await assert.rejects(() => community(credentials, 'word'), /SN13/)
})

test('Workers redirect handling / all adapters stop at a redirect and never resend credentials', async () => {
  let count=0
  globalThis.fetch=async(url,init)=>{
    count++
    assert.equal(init.redirect,'manual')
    assert.notEqual(new URL(url).hostname,'redirect.invalid')
    return new Response(null,{status:307,headers:{location:'https://redirect.invalid'}})
  }
  await assert.rejects(community(credentials,'test'), /307/)
  await assert.rejects(research(credentials,'test'), /307/)
  await assert.rejects(receipts(credentials,[tx],from,1,2), /307/)
  await assert.rejects(generate(credentials,'test',[]), /307/)
  await assert.rejects(vault(credentials,'owner','sample','body'),/Storage request failed/)
  // SN13 sends two requests for a week. Each of them stops at its own redirect.
  assert.equal(count, 6)
})

test('chutes / Markdown, LaTeX marks and fences become plain text and JSON is left alone', async () => {
  const { plain } = await import('../lib/providers.ts')
  assert.equal(
    plain('### 공지\n\n**베타** 출시 $\\rightarrow$ 수요일\n* **보상:** 10 USDC\n- `0xabc` *확인*\n\n---\n\n> 문의'),
    '공지\n\n베타 출시 → 수요일\n• 보상: 10 USDC\n• 0xabc 확인\n\n문의',
  )
  assert.equal(plain('2 * 3 = 6 and a_b_c stay, -5 too'), '2 * 3 = 6 and a_b_c stay, -5 too')
  assert.equal(plain('[확인 필요: 날짜] **공지**'), '[확인 필요: 날짜] 공지')
  for (const json of ['{"steps":[{"task":"**a**"}]}', '```json\n{"verdict":"ok"}\n```'])
    assert.equal(plain(json), json)
})

test('desearch / the price of a search is read from the response body', async () => {
  globalThis.fetch = async () =>
    Response.json({ results: [{ url: 'https://example.org/a', title: 'A', highlights: ['text'] }], cost_usd: 0.003 })
  const info = {}
  const list = await research({ DESEARCH_API_KEY: 'k' }, 'topic', undefined, info)
  assert.equal(list.length, 1)
  assert.equal(info.cost, 0.003)
})

test('sn13 / a real row carries the post in text with a uri and a user object', async () => {
  const at = new Date(Date.now() - 3600000).toISOString()
  globalThis.fetch = async () =>
    Response.json({
      status: 'success',
      data: [
        { datetime: at, media: [], source: 'X', text: 'When do we get the reward?', tweet: { id: '77' }, uri: 'https://x.com/a/status/77', user: {} },
        { datetime: at, source: 'X', text: 'RT @someone again', uri: 'https://x.com/a/status/78' },
      ],
    })
  const posts = await community({ MACROCOSMOS_API_KEY: 'k' }, 'bittensor', 3)
  assert.equal(posts.length, 1)
  assert.equal(posts[0].excerpt, 'When do we get the reward?')
  assert.equal(posts[0].url, 'https://x.com/i/status/77')
})

test('sn13 / one unanswered request does not lose the other, and a longer name is matched in full', async () => {
  const at = new Date(Date.now() - 3600000).toISOString()
  const asked = []
  globalThis.fetch = async (url, init) => {
    const q = JSON.parse(init.body)
    asked.push(q)
    if (q.startDate) throw new DOMException('timed out', 'TimeoutError')
    return Response.json({
      data: [
        { text: 'Orbit Days reward, when?', datetime: at, uri: 'https://x.com/a/status/1' },
        { text: 'Orbit is a planet word', datetime: at, uri: 'https://x.com/a/status/2' },
      ],
    })
  }
  const posts = await community(credentials, 'Orbit Days', 7)
  assert.deepEqual(posts.map((p) => p.url), ['https://x.com/i/status/1'])
  assert.deepEqual(asked.map((q) => [q.keywords, q.limit, q.keywordMode, !!q.startDate]), [
    [['Orbit'], 10, 'any', false],
    [['Orbit'], 10, 'any', true],
  ])
  asked.length = 0
  await community(credentials, 'Orbit', 1)
  assert.equal(asked.length, 1, 'one day needs one request')
})

test('sn13 / a wallet named in a post is hidden from the text and leaves a mark for the roster', async () => {
  const at = new Date(Date.now() - 3600000).toISOString()
  const wallet = '0x' + 'aB'.repeat(20)
  globalThis.fetch = async () =>
    Response.json({
      data: [
        { text: 'Orbit reward not received: ' + wallet + ' and again ' + wallet.toLowerCase(), datetime: at, uri: 'https://x.com/a/status/5' },
        { text: 'Orbit is great', datetime: at, uri: 'https://x.com/a/status/6' },
      ],
    })
  const posts = await community(credentials, 'Orbit', 1)
  assert.equal(posts[0].excerpt, 'Orbit reward not received: [주소] and again [주소]')
  assert.deepEqual(posts[0].refs, [await walletMark(wallet)])
  assert.equal('refs' in posts[1], false)
  assert.doesNotMatch(JSON.stringify(posts), /0xab/i)
})

test('sn22 / the excerpt is the stretch of the page with the most payout figures', () => {
  const filler = 'The programme welcomes builders from everywhere and explains its goals at length. '.repeat(30)
  const table = 'Prizes. 1st Place: $7,000 USD. 2nd Place: $2,000 USD. Community Prizes (10 winners): $100 USD each.'
  const page = 'Join to win a reward. ' + filler + table + ' ' + filler
  const shown = termsWindow(page)
  assert.equal(shown.length, 1100)
  assert.ok(shown.includes(table), 'the prize table is inside the excerpt')
  assert.ok(!shown.startsWith('Join to win'), 'the first mention alone does not decide')
  assert.equal(termsWindow('no figures here'), 'no figures here')
  assert.equal(termsWindow(''), '')
})
test('redaction / a phone number is masked and a run of digits inside a longer number is left alone', () => {
  assert.equal(redact('call 010-1234-5678 now'), 'call [연락처] now')
  assert.equal(redact('id 498216716 at 2026-12-15 09:50'), 'id 498216716 at 2026-12-15 09:50')
  assert.equal(redact('views 4901012345678'), 'views 4901012345678')
})

test('SN22 / the announcement the operator names is read first, and only on the official domain', async () => {
  const asked = []
  globalThis.fetch = async (url) => {
    const u = new URL(url)
    if (u.pathname === '/search')
      return Response.json({
        results: [
          { title: 'Blog', url: 'https://example.org/blog', highlights: ['A blog post'] },
          { title: 'Rules', url: 'https://example.org/rules', highlights: ['Short rules'] },
        ],
        cost_usd: 0.003,
      })
    asked.push(u.searchParams.get('url'))
    if (u.searchParams.get('url').includes('missing')) return new Response('', { status: 404 })
    return new Response('Text of ' + u.searchParams.get('url'), { headers: { 'Content-Type': 'text/plain' } })
  }
  const named = await research(credentials, 'orbit', 'example.org', {}, 'https://www.example.org/campaign/terms?v=2')
  assert.deepEqual(named.map((x) => [x.url, !!x.full]), [
    ['https://www.example.org/campaign/terms?v=2', true],
    ['https://example.org/blog', true],
    ['https://example.org/rules', false],
  ])
  assert.equal(named[0].title, 'www.example.org/campaign/terms')
  assert.equal(named[0].excerpt, 'Text of https://www.example.org/campaign/terms?v=2')
  // A page found by the search keeps its title and moves to the front.
  const again = await research(credentials, 'orbit', 'example.org', {}, 'https://example.org/rules')
  assert.deepEqual(again.map((x) => x.title), ['Rules', 'Blog'])
  // Another site, or a page that cannot be read, is not shown as the announcement.
  asked.length = 0
  const other = await research(credentials, 'orbit', 'example.org', {}, 'https://evil.example/terms')
  assert.deepEqual(other.map((x) => x.url), ['https://example.org/blog', 'https://example.org/rules'])
  assert.ok(!asked.some((u) => u.includes('evil')))
  const gone = await research(credentials, 'orbit', 'example.org', {}, 'https://example.org/missing')
  assert.deepEqual(gone.map((x) => x.url), ['https://example.org/blog', 'https://example.org/rules'])
})

test('SN19 / an older transfer is reconciled without a block time, and any other header problem still stops it', async () => {
  for (const old of [{ code: -32002, message: 'header not available' }, { code: -32000, message: 'keyless access covers the recent 10000 blocks' }]) {
    rpc({ old })
    const r = await receipts({}, [tx], from, 999, 1001)
    assert.deepEqual(r.logs, [expected])
    assert.deepEqual(r.issues, [])
    assert.equal(r.untimed, 1)
  }
  rpc()
  assert.equal((await receipts({}, [tx], from, 999, 1001)).untimed, 0)
  rpc({ old: { code: -32603, message: 'internal error' } })
  const broken = await receipts({}, [tx], from, 999, 1001)
  assert.equal(broken.logs.length, 0)
  assert.equal(broken.issues.length, 1)
  assert.equal(broken.untimed, 0)
  rpc({ gone: true })
  const missing = await receipts({}, [tx], from, 999, 1001)
  assert.equal(missing.logs.length, 0)
  assert.equal(missing.issues.length, 1)
})

test('SN22 / the named page is read twice and the read with more figures is kept', async () => {
  const full = 'Prizes. 1st Place: $7,000 USD. 2nd Place: $2,000 USD. Community Prizes (10 winners): $100 USD each.'
  let reads = 0
  globalThis.fetch = async (url) => {
    const u = new URL(url)
    if (u.pathname === '/search') return Response.json({ results: [{ title: 'Other', url: 'https://example.org/other', highlights: ['x'] }], cost_usd: 0.003 })
    if (u.searchParams.get('url').endsWith('/other')) return new Response('Another page', { headers: { 'Content-Type': 'text/plain' } })
    reads++
    return new Response(reads === 1 ? 'Loading. A $17,000 prize pool.' : full, { headers: { 'Content-Type': 'text/plain', 'X-Desearch-Cost-Usd': '0.0005' } })
  }
  const info = {}
  const list = await research(credentials, 'orbit', 'example.org', info, 'https://example.org/event')
  assert.equal(reads, 2)
  assert.equal(list[0].excerpt, full)
  assert.equal(info.cost.toFixed(4), '0.0040')
  // One failed read does not lose the other.
  reads = 0
  globalThis.fetch = async (url) => {
    const u = new URL(url)
    if (u.pathname === '/search') return Response.json({ results: [] })
    reads++
    return reads === 1 ? new Response('A $5 prize.', { headers: { 'Content-Type': 'text/plain' } }) : new Response('', { status: 500 })
  }
  assert.equal((await research(credentials, 'orbit', 'example.org', {}, 'https://example.org/event'))[0].excerpt, 'A $5 prize.')
})
