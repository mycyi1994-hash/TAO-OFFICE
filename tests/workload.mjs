// Run a full working session for each of six editors with local service doubles.
// Each round compares independent owner histories, conflicts, rule transfer and exports.
import { strict as assert } from 'node:assert'
import { get, post, state, ai, archive, tools, who, binding, result, stop } from './worker-harness.mjs'
import { team, reconcile } from '../app/studio.ts'
import {
  sampleCopy,
  sample,
  sampleAddrs,
  topics,
  summaryLine,
  exportReport,
  gate,
  checkCopy,
  idFor,
} from '../app/audit.ts'
import { contract } from '../lib/providers.ts'
import { officeSchema } from '../app/models.ts'
const start = performance.now(),
  duration = Number(process.argv[2] || 60) * 1000
const db = new Map(),
  archives = new Map(),
  stats = { edits: 0, conflicts: 0, events: 0, holds: 0, matched: 0, archived: 0, owners: 0 }
Object.assign(binding, {
  CHUTES_API_KEY: 'fixture',
  CHUTES_MODEL: 'stub',
  DESEARCH_API_KEY: 'fixture',
  HIPPIUS_ACCESS_KEY: 'fixture',
  HIPPIUS_SECRET_KEY: 'fixture',
  HIPPIUS_BUCKET: 'sim-only',
  MACROCOSMOS_API_KEY: 'fixture',
})
const addr = (n) => '0x' + n.toString(16).padStart(40, '0'),
  hash = (n) => '0x' + n.toString(16).padStart(64, '0'),
  sender = addr(888)
let k = 0
globalThis.fetch = async (url, init) => {
  const u = new URL(url)
  if (u.hostname === 'rpc-base.blockmachine.io') {
    const { method, params } = JSON.parse(init.body)
    const receipt = {
      transactionHash: params[0],
      status: '0x1',
      blockHash: hash(999),
      blockNumber: '0xf',
      logs: sample(k % 5).map((x) => ({
        address: contract,
        topics: [
          '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
          hash(888),
          hash(+x.to.slice(1)),
        ],
        logIndex: '0x' + x.key.slice(8),
        data: hash(x.amount),
      })),
    }
    return Response.json({
      result:
        method === 'eth_chainId'
          ? '0x2105'
          : method === 'eth_getTransactionReceipt'
            ? receipt
            : { number: '0x12', timestamp: '0xff', hash: hash(999) },
    })
  }
  if (u.hostname === 'api.desearch.ai')
    return u.pathname === '/search'
      ? Response.json({ results: [{ url: 'https://example.org/official', title: 'Orbit Days' }] })
      : new Response('10 USDC each. 10 winners.')
  if (u.hostname === 'constellation.api.cloud.macrocosmos.ai')
    return Response.json({
      data: [{ content: 'Where can I check my payment?', url: 'https://x.com/test/status/1234' }],
    })
  if (u.hostname === 'llm.chutes.ai')
    return Response.json({
      id: 'stub-' + k,
      choices: [{ message: { content: JSON.stringify(sampleCopy) } }],
      usage: { total_tokens: 30 },
    })
  if (u.hostname === 's3.hippius.com') {
    if (init.method === 'PUT') {
      archives.set(url, init.body)
      return new Response('')
    }
    return archives.has(url) ? new Response(archives.get(url)) : new Response('', { status: 404 })
  }
  throw Error('Unexpected outbound call')
}
const timings = []
async function round() {
  const tick = performance.now()
  const owner = 'operator-' + Math.floor(k / 300) + '-' + (k % 6)
  who(owner)
  const prior = await result(get())
  const cached = db.get(owner)
  if (cached) {
    assert.deepEqual(prior.data, cached)
    assert.equal(prior.version, cached.jobs.length)
  } else {
    assert.equal(prior.version, 0)
    stats.owners++
  }
  const office = cached || team()
  const agent = { ...office.people[0], limit: 150 }
  const latest = office.jobs[0]
  if (latest?.archive) {
    const read = await result(post(archive, { id: latest.archive }))
    assert.equal(read.record.rule, office.rules[0])
    assert.equal(read.record.body, latest.body)
  }
  const [community, web, chain] = await Promise.all([
    result(post(tools, { net: 13, query: 'Orbit Days', days: 7 })),
    result(post(tools, { net: 22, query: 'Orbit Days', domain: 'example.org' })),
    result(
      post(tools, { net: 19, from: 200, until: 300, sender, hashes: [hash(3000 + k), hash(3000 + k)] }),
    ),
  ])
  assert.equal(topics(community.result).length, 1)
  assert(web.result[0].full)
  assert.equal(chain.result.duplicates, 1)
  const amount = 10_000_000
  const m = reconcile(
    sampleAddrs.map((a, i) => addr(i + 1)),
    amount,
    chain.result.logs,
  )
  const decision = gate({
    math: m.eligible,
    exceptions: chain.result.issues.length,
    chain: !!m.count,
    official: web.result[0].full,
    conflict: false,
  })
  assert.equal(decision, k % 5 === 1)
  if (decision) stats.matched++
  else stats.holds++
  const msg = summaryLine(decision, 10, m.covered, true)
  const copy = checkCopy(
    (
      await result(
        post(ai, {
          staff: agent,
          query: 'FAQ',
          rule: office.rules[0] || '',
          history: [],
          context: msg.ko,
        }),
      )
    ).text,
  )
  const id = 'fixture-' + k,
    title = 'Campaign ' + k,
    date = new Date().toISOString(),
    body = copy.leadEn + '\n' + msg.en
  const job = {
    id,
    title,
    date,
    body,
    mode: '합성 시연',
    rule: 'revision-' + k,
    by: agent.name,
    ownerId: agent.id,
    stage: '승인 완료',
    proof: ['synthetic'],
    locked: !decision,
    run: {
      key: id,
      at: date,
      domain: 'example.org',
      team: [],
      logIds: chain.result.logs.map((x) => x.key),
      ledger: m.paid.map((v, i) => idFor(i) + ' ' + v),
      notes: 'simulation',
      official: '10 USDC',
      rule: office.rules[0] || '',
      steps: [msg.en, copy.faqEn],
      report: msg.en,
      terminal: decision,
    },
  }
  if (k % 4 === 1 || k % 7 === 0) {
    const save = { title, date, body, rule: job.rule, mode: job.mode }
    const stored = await result(post(archive, { save }))
    assert.deepEqual(stored.record, save)
    job.archive = stored.id
    stats.archived++
  }
  assert(exportReport(job).includes(msg.en))
  const next = officeSchema.parse({
    ...office,
    jobs: [job, ...office.jobs],
    rules: [job.rule, ...office.rules.slice(0, 29)],
  })
  const written = await result(post(state, { data: next, version: prior.version }))
  assert.equal(written.version, prior.version + 1)
  await result(post(state, { data: office, version: prior.version }), 409)
  stats.conflicts++
  stats.edits++
  stats.events += chain.result.logs.length
  db.set(owner, next)
  if (k % 300 === 299) {
    db.clear()
    archives.clear()
  }
  k++
  timings.push(performance.now() - tick)
  const elapsed = performance.now() - start
  if (k === 1 || k % 90 === 0 || elapsed >= duration) {
    const a = timings.slice().sort((x, y) => x - y)
    console.log(
      JSON.stringify({
        elapsed: Math.round(elapsed / 1000),
        ...stats,
        localP95Ms: +a[Math.floor(a.length * 0.95)].toFixed(2),
        heapMB: Math.round(process.memoryUsage().heapUsed / 1048576),
      }),
    )
  }
  if (elapsed < duration)
    setTimeout(
      () =>
        round().catch((e) => {
          console.error(e)
          process.exitCode = 1
        }),
      Math.max(10, 3000 - (performance.now() - tick)),
    )
  else {
    stop()
    console.log('Integrated simulation passed.')
  }
}
await round()
