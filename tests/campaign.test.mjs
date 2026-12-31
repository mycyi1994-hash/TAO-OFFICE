import { strict as assert } from 'node:assert'
import test from 'node:test'
import { team, nets, reconcile, person, demoReply } from '../app/studio.ts'
import { officeSchema, msgSchema } from '../app/models.ts'
import {
  checkCopy,
  sampleCopy,
  parseRoster,
  sampleAddrs,
  sample,
  micro,
  units,
  topics,
  fakeSocial,
  summaryLine,
  actionSet,
  clean,
  overlap,
  publicTime,
  gate,
} from '../app/audit.ts'
const e = 10000000,
  rows = ['a', 'b']
const A = { key: 'H:1', to: 'a', amount: e },
  B = { key: 'H:2', to: 'b', amount: e }
const cleanTx = [A, B]
const set = (a, changes) => ({ ...a, ...changes })
const fail = (arr) => [rows, e, arr, false]
const cases = [
  ['all exact', rows, e, cleanTx, true],
  ['same recipient, same total', ...fail([A, set(B, { to: 'a' })])],
  ['a repeated proof cannot replace B', ...fail([A, A])],
  ['pending evidence', ...fail([A])],
  ['different sender logs omitted', ...fail([])],
  ['unrelated extra', ...fail([...cleanTx, set(B, { to: 'c', key: 'H:3' })])],
  ['repeat byte-equivalent proof', rows, e, [...cleanTx, A], true],
  ['case-independent proof', rows, e, [...cleanTx, set(A, { key: 'h:1' })], true],
  ['same key conflicting quantity', ...fail([...cleanTx, set(A, { amount: 1 })])],
  ['same key conflicting recipient', ...fail([...cleanTx, set(B, { to: 'a' })])],
  ['short by one micro USDC', ...fail([set(A, { amount: e - 1 }), B])],
  ['high by one micro USDC', ...fail([set(A, { amount: e + 1 }), B])],
  ['empty roster', [], e, [], false],
  ['empty address', ['', 'b'], e, [set(A, { to: '' }), B], false],
  ['duplicate roster', ['a', 'a'], e, [A], false],
  ['mixed case duplicate roster', ['a', 'A'], e, [A], false],
  ['case-independent addresses', ['A', 'b'], e, cleanTx, true],
  ['zero expected', rows, 0, [], false],
  ['negative expected', rows, -e, cleanTx, false],
  ['unsafe amount', ...fail([set(A, { amount: 2 ** 54 }), B])],
  ['non-integer amount', ...fail([set(A, { amount: 9.9 }), B])],
  ['empty log identifier', ...fail([set(A, { key: '' }), B])],
  ['zero amount', ...fail([...cleanTx, set(B, { key: 'H:8', amount: 0 })])],
  ['negative log', ...fail([...cleanTx, set(B, { key: 'H:9', amount: -1 })])],
  ['invalid transfer', ...fail([...cleanTx, set(B, { key: 'H:91', amount: NaN })])],
  [
    'two split installments',
    rows,
    e,
    [set(A, { amount: 1 }), set(A, { amount: e - 1, key: 'H:3' }), B],
    true,
  ],
  ['variable amount', rows, [e, 1], [A, set(B, { amount: 1 })], true],
  ['underspecified amounts', rows, [e], cleanTx, false],
  ['totals mask a shortage', rows, [e - 1, e + 1], cleanTx, false],
  [
    'unsafe sum',
    rows,
    Number.MAX_SAFE_INTEGER,
    cleanTx.map((l) => set(l, { amount: Number.MAX_SAFE_INTEGER })),
    false,
  ],
]
for (const [title, list, due, proof, ok] of cases)
  test('ledger / ' + title, () => {
    const result = reconcile(list, due, proof)
    assert.equal(result.eligible, ok)
  })
for (const n of nets)
  for (const k of [0, 1, 3])
    test('ablation / remove SN' + n + ' / fixture ' + k, () => {
      const remaining = nets.filter((i) => i !== n)
      const r = actionSet(remaining)
      const table = reconcile(sampleAddrs, e, sample(k))
      const decision = gate({
        math: table.eligible,
        exceptions: k === 3 ? 1 : 0,
        chain: r.pay,
        official: r.conditions,
        conflict: false,
      })
      assert.equal(r.notice && decision, k === 1 && ![22, 19, 64].includes(n))
      assert.equal(r.faq, ![13, 64].includes(n))
      assert.equal(r.pay, n !== 19)
      assert.equal(r.conditions, n !== 22)
      assert.equal(r.memory, n !== 75)
    })
test('fixture numbers are consistent', () => {
  const [a, b, c, d, e0] = [0, 1, 2, 3, 4].map((k) => reconcile(sampleAddrs, 10000000, sample(k)))
  assert.deepEqual([a.total, a.recognized, a.exact, a.covered], [100000000, 90000000, 8, 9])
  assert.equal(b.eligible, true)
  assert.deepEqual([c.duplicates, c.count, d.count, e0.extra], [1, 9, 9, 1])
  assert.deepEqual(
    [a, c, d, e0].map((v) => v.eligible),
    [false, false, false, false],
  )
})
test('known guards use deterministic status sentences', () => {
  assert.match(summaryLine(false, 10, 10, true).en, /in progress/)
  assert.doesNotMatch(summaryLine(false, 10, 10, true).ko, /모두|전원|완료/)
  assert.doesNotMatch(summaryLine(false, 10, 10, false).en, /10/)
  const o = { math: true, exceptions: 0, chain: true, official: true, conflict: false }
  for (const diff of [
    { exceptions: 1 },
    { chain: false },
    { official: false },
    { conflict: true },
    { math: false },
  ])
    assert(!gate({ ...o, ...diff }))
})
test('already approved evidence cannot be assigned twice', () => {
  const demo = {
    title: 'First',
    mode: '합성 시연',
    stage: '승인 완료',
    run: { terminal: true, logIds: [A.key] },
  }
  const actual = { ...demo, mode: '실시간' }
  assert.deepEqual(overlap([demo], cleanTx), [])
  assert.deepEqual(overlap([actual], cleanTx), ['First'])
  assert.deepEqual(overlap([{ ...actual, stage: '검토 대기' }], cleanTx), [])
})
test('integer conversion avoids rounding', () => {
  assert.equal(micro('0.000001'), 1)
  assert.equal(units(micro('13.400512')), 13.400512)
  for (const raw of ['1e6', '-1', 'NaN', '1.0000001', '9007199254740992', '0', ''])
    assert.equal(micro(raw), 0)
})
test('recipient lists allow optional CSV amounts', () => {
  const a = '0x' + 'a'.repeat(40),
    b = '0x' + 'b'.repeat(40)
  assert.deepEqual(
    parseRoster(a + ',20\n' + b, '1').map((x) => x.amount),
    [20000000, 1000000],
  )
  assert.deepEqual(
    parseRoster(a + ',' + b, '11').map((x) => x.amount),
    [11000000, 11000000],
  )
  for (const bad of [a + ',' + a.toUpperCase(), a + ',-1', '0x' + '0'.repeat(40), '0x1234'])
    assert.equal(parseRoster(bad, '10'), null)
})
test('sample FAQ uses ranked observed topics', () => {
  const list = topics(fakeSocial)
  assert.deepEqual(
    list.map((t) => t.count),
    [5, 2, 1],
  )
  assert.deepEqual(topics([]), [])
})
test('editor accepts valid copy and rejects unsupported assertions', () => {
  assert.deepEqual(checkCopy(JSON.stringify(sampleCopy)), sampleCopy)
  for (const topic of [
    '지급 완료',
    '10 USDC',
    'https://untrusted.invalid',
    'ALL PAID',
    '송금되었습니다',
    '0x' + '1'.repeat(40),
    'a@b.co',
    'fully delivered',
    '전액',
    '',
  ])
    assert.throws(() => checkCopy(JSON.stringify({ ...sampleCopy, leadKo: topic })))
  for (const obj of ['<div>', '{}', 'null', '[]']) assert.throws(() => checkCopy(obj))
})
test('Time rule changes UTC/KST rendering across midnight', () => {
  assert.equal(
    publicTime('2026-12-31T20:00:00Z', 'UTC와 KST 병기'),
    '2026-12-31 20:00 UTC / 2027-01-01 05:00 KST',
  )
  assert.equal(publicTime('2026-12-31T20:00:00Z', ''), '')
})
test('redaction filters identifiers before synthesis', () => {
  assert.doesNotMatch(
    clean('hello @private +82 10-5555-6666 user@test.kr 0x' + 'a'.repeat(40)),
    /@|5555|0x/,
  )
})
test('all templates and messages roundtrip', () => {
  for (let i = 0; i < 6; i++) {
    const s = team(i)
    assert.deepEqual(officeSchema.parse(s), s)
  }
  const p = person('developer', 0, 'abc')
  assert.match(demoReply(p, '안녕하세요', ''), /developer/)
  assert(!msgSchema.safeParse({ who: '나', text: [], mode: '' }).success)
})
test('reject unsafe backup, duplicate names, seats, seats above ten and invalid tool IDs', () => {
  const s = team(0)
  const bad = (p) => assert(!officeSchema.safeParse({ ...s, people: [s.people[0], p] }).success)
  for (const patch of [
    { name: '나' },
    { name: s.people[0].name },
    { id: 'constructor' },
    { seat: 0 },
    { seat: 10 },
    { tools: [17] },
    { hair: 7 },
    { limit: 201 },
  ])
    bad({ ...s.people[1], ...patch })
  const ten = Array.from({ length: 10 }, (_, i) => person('staff', i, 'id' + i))
  assert(officeSchema.safeParse({ ...s, people: ten }).success)
  assert(!officeSchema.safeParse({ ...s, people: ten.concat([ten[0]]) }).success)
})

test('office demonstration / named chat context is separate from memory', () => {
  const person = team().people[0]
  const answer = demoReply(person, '방금 요청 내용을 보여줘', '', [
    { who: '나', text: 'First question', mode: '' },
  ])
  assert(answer.includes('First question'))
  assert.equal(demoReply(person, '회사 기억을 알려 줘', 'UTC+KST').includes('UTC+KST'), true)
})
test('source export / aggregate and internal history have different audiences', async () => {
  const { exportReport } = await import('../app/audit.ts')
  const j = {
    title: 'Demo',
    date: '2026',
    mode: '합성 시연',
    stage: '승인 완료',
    body: 'approved',
    proof: ['trace-only'],
    revision: ['private-note'],
    run: { ledger: ['A01 10'], trace: ['secret-internal-id'], official: 'source' },
  }
  const full = exportReport(j),
    partner = exportReport(j, false)
  assert(
    full.includes('private-note') && full.includes('secret-internal-id') && full.includes('trace-only'),
  )
  assert(partner.includes('A01 10'))
  assert(
    !partner.includes('private-note') &&
      !partner.includes('secret-internal-id') &&
      !partner.includes('trace-only'),
  )
})

test('a missing payout cites only the matching demo report, never a deleted or private job', () => {
  const member = team().people[0]
  const question = 'Orbit Days 캠페인에서 지급이 누락된 건을 확인하고 결과를 정리해 줘.'
  const report = {
    title: 'Orbit Days 캠페인 결과 보고서',
    id: 'example-0',
    mode: '예시 업무',
    body: 'A10 수령 기록 없음',
  }
  const reply = (rows, q = question) => demoReply(member, q, '', [], [], rows)
  assert.match(reply([report]), /예시 보고서 기준[\s\S]*A10/)
  for (const other of [
    reply([]),
    reply([{ ...report, mode: '실시간' }]),
    reply([report], '다른 캠페인 지급 누락 확인'),
  ]) {
    assert.doesNotMatch(other, /A10|캠페인 준비물/)
    assert.match(other, /전송 기록/)
  }
  assert.match(reply([report], '새 캠페인 준비물을 정리해 줘'), /캠페인 준비물/)
})
