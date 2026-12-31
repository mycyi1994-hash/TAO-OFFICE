// Concurrent handler calls in a local JS process. SQLite executes the statements serially.
// No real D1 operations, no calls to providers and no external accounts.
import { strict as assert } from 'node:assert'
import { setTimeout as delay } from 'node:timers/promises'
import { get, post, state, result, who, stop } from './worker-harness.mjs'
import { team, reconcile } from '../app/studio.ts'
import { linkLogs, exportReport, evidenceIndex, sample, sampleAddrs, idFor } from '../app/audit.ts'
const duration = Number(process.argv[2] || 30) * 1000
const started = performance.now()
const stats = { rounds: 0, accepted: 0, stale: 0, restored: 0, uniqueOwners: 0 }
const saved = new Map()
const writers = 8
for (let i = 0; ; i++) {
  const start = performance.now()
  const owner = 'workspace-' + (i % 8)
  who(owner)
  const before = await result(get())
  const last = saved.get(owner)
  if (last) {
    assert.deepEqual(before, last)
    stats.restored++
  } else {
    assert.equal(before.version, 0)
    stats.uniqueOwners++
  }
  const logs = sample(i % 5)
  const logIds = [...new Set(logs.map((r) => r.key))]
  const allocations = linkLogs(sampleAddrs, logs, logIds)
  const checked = reconcile(sampleAddrs, 10000000, logs)
  const ledger = checked.paid.map((v, j) => idFor(j) + ' / ' + v)
  const attribution = {
    key: 'test-' + i,
    team: [],
    at: new Date().toISOString(),
    domain: '',
    official: 'operator note',
    notes: 'observations',
    rule: 'use UTC',
    steps: ['notice', 'faq', 'summary'],
    report: 'summary',
    ledger,
    logIds,
    allocations,
    terminal: checked.eligible,
  }
  const base = before.data || team()
  const changes = Array.from({ length: writers }, (_, j) => {
    const id = owner + '-' + i + '-' + j
    const job = {
      id,
      title: 'candidate ' + id,
      by: owner,
      date: attribution.at,
      stage: '승인 완료',
      mode: '합성 시연',
      body: 'private text',
      proof: ['private trace'],
      run: attribution,
      locked: !checked.eligible,
    }
    return { ...base, title: id, jobs: [job, ...base.jobs].slice(0, 24) }
  })
  const order = changes.slice(i % writers).concat(changes.slice(0, i % writers))
  const replies = await Promise.all(order.map((data) => post(state, { version: before.version, data })))
  const status = replies.map((r) => r.status)
  assert.equal(status.filter((c) => c === 200).length, 1)
  assert.equal(status.filter((c) => c === 409).length, writers - 1)
  const after = await result(get())
  assert.equal(after.version, before.version + 1)
  assert.deepEqual(after.data, order[status.indexOf(200)])
  const { evidence, claims } = evidenceIndex(after.data.jobs[0].run)
  assert(claims.every((c) => c.evidence_ids.every((id) => evidence.some((e) => e.id === id))))
  assert(!/operator note|private|workspace-/.test(exportReport(after.data.jobs[0], false)))
  saved.set(owner, after)
  stats.rounds++
  stats.accepted++
  stats.stale += writers - 1
  const elapsed = performance.now() - started
  if (i === 0 || stats.rounds % 100 === 0 || elapsed >= duration)
    console.log(JSON.stringify({ elapsed: Math.round(elapsed / 1000), ...stats }))
  if (elapsed >= duration) break
  await delay(Math.max(10, 2000 - (performance.now() - start)))
}
stop()
console.log('Concurrent handler checks passed.')
