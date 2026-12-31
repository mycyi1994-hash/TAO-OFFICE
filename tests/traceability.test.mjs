import { strict as assert } from 'node:assert'
import test from 'node:test'
import {
  sample,
  sampleAddrs,
  linkLogs,
  evidenceIndex,
  exportReport,
  checkCopy,
  sampleCopy,
} from '../app/audit.ts'
import { officeSchema } from '../app/models.ts'
import { team } from '../app/studio.ts'
function run(k) {
  const logs = sample(k)
  const logIds = [...new Set(logs.map((x) => x.key))]
  return {
    key: 'session',
    at: '2026-12-31T05:20:00+09:00',
    team: [],
    ledger: sampleAddrs.map((a) => a + ' · ten'),
    domain: '',
    official: 'source note',
    notes: 'where?',
    rule: 'Use KST',
    steps: ['notice', 'faq', 'partner'],
    report: 'partner',
    logIds,
    allocations: linkLogs(sampleAddrs, logs, logIds),
  }
}
const job = {
  id: 'j',
  mode: '합성 시연',
  title: 'private name',
  by: 'operator',
  stage: '승인 완료',
  date: '2026',
  body: 'private draft',
  proof: ['secret'],
  run: run(0),
}
test('trace / one missing address and two separate logs for A01', () => {
  const { claims, evidence } = evidenceIndex(job.run)
  assert.equal(claims.length, 4)
  assert.deepEqual(evidence.find((x) => x.id === 'row.A01').events, ['event.0', 'event.9'])
  assert.deepEqual(evidence.find((x) => x.id === 'row.A10').events, [])
  assert.equal(evidence.find((x) => x.id === 'event.9').amountMicro, 10_000_000)
  assert(!JSON.stringify(evidence).includes('private draft'))
})
test('trace / restore and rebuild all references for each fixture', () => {
  for (let k = 0; k < 5; k++) {
    const restored = officeSchema.parse(
      JSON.parse(JSON.stringify({ ...team(), jobs: [{ ...job, run: run(k) }] })),
    )
    const { claims, evidence } = evidenceIndex(restored.jobs[0].run)
    const ids = new Set(evidence.map((x) => x.id))
    assert.equal(ids.size, evidence.length)
    assert(claims.every((c) => c.evidence_ids.every((id) => ids.has(id))))
    assert(evidence.every((e) => !e.events || e.events.every((id) => ids.has(id))))
  }
})
test('trace / repeated proof is linked once, outside payment remains visible', () => {
  assert.equal(run(2).allocations.length, 9)
  assert.deepEqual(run(4).allocations.at(-1), [0, 9, 10_000_000])
  assert.deepEqual(run(1).allocations.at(-1), [10, 9, 10_000_000])
})
test('trace / old reports without allocation rows still open', () => {
  const r = run(0)
  delete r.allocations
  assert.equal(evidenceIndex(r).claims[0].claim_id, 'announcement')
  assert.deepEqual(evidenceIndex(r).evidence.find((x) => x.id === 'row.A01').events, [])
})
test('trace / operator notes and the original draft stay out of the partner download', () => {
  const report = exportReport(
    {
      ...job,
      run: {
        ...job.run,
        report: 'summary https://example.org/private alice@example.org @alice 0x' + 'a'.repeat(40),
      },
    },
    false,
  )
  for (const key of ['private', 'alice', 'source note', 'secret', 'Use KST', 'fixture', '0xaaaa'])
    assert(!report.includes(key))
  assert(report.includes('summary') && report.includes('A10') && report.includes('합성 시연'))
})
test('editor / disallow alternate unsupported completion claims', () => {
  for (const leadEn of [
    'All recipients have received their rewards',
    '지급 성공',
    '전송했습니다',
    'Everything was ｐａｉｄ',
    'Funds were sent',
    '전원 입금',
    'Payouts have been processed',
    '모두 받았습니다',
    '입금 마무리',
    '<a>claim here</a>',
  ])
    assert.throws(() => checkCopy(JSON.stringify({ ...sampleCopy, leadEn })))
})
test('trace / unknown events and malformed amounts are never assigned to a recipient', () => {
  const a = { key: 'E:2', to: 'A01', amount: 1350000 }
  assert.deepEqual(
    linkLogs(
      ['a01'],
      [a, { ...a, key: 'e:2' }, { ...a, key: 'extra' }, { ...a, amount: -1, key: 'zero' }],
      ['e:2', 'zero'],
    ),
    [[1, 0, a.amount]],
  )
})
