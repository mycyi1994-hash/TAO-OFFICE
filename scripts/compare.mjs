// Deterministic counterexamples, not a sample of real campaign error rates.
import { strict as assert } from 'node:assert'
import { reconcile } from '../app/studio.ts'
import { gate, linkLogs } from '../app/audit.ts'
const classes = [
  ['all amounts match', true],
  ['split amount into two logs', true],
  ['one receipt repeated', true],
  ['missing last payment', false],
  ['shift one micro-unit between recipients', false],
  ['pay another winner instead', false],
  ['pay an outside address instead', false],
  ['duplicate proof replaces missing transfer', false],
  ['unknown official terms', false],
  ['unresolved receipt', false],
  ['proof previously approved elsewhere', false],
  ['mutually inconsistent proof', false],
]
const methods = ['rawTotal', 'uniqueTotal', 'office']
function count() {
  return { approveCorrectly: 0, holdCorrectly: 0, falseApproval: 0, unnecessaryHold: 0 }
}
const stats = Object.fromEntries(methods.map((m) => [m, count()]))
const results = []
for (const [kind, [name, shouldApprove]] of classes.entries()) {
  const decisions = Object.fromEntries(methods.map((m) => [m, 0]))
  for (let i = 0; i < 100; i++) {
    const n = 2 + (i % 99)
    const roster = Array.from({ length: n }, (_, row) => 'a' + row)
    const due = roster.map((_, row) => 10_000_000 + (i % 2) * 1234 * row)
    if (kind === 7) due[n - 1] = due[0]
    const logs = roster.map((to, j) => ({ key: 'event' + j, to, amount: due[j] }))
    const last = logs.at(-1)
    if (kind === 1) {
      last.amount--
      logs.push({ ...last, key: 'extra', amount: 1 })
    }
    if (kind === 2) logs.push({ ...last })
    if (kind === 3) logs.pop()
    if (kind === 4) {
      last.amount--
      logs[0].amount++
    }
    if (kind === 5) last.to = roster[0]
    if (kind === 6) last.to = 'unlisted'
    if (kind === 7) logs[n - 1] = { ...logs[0] }
    if (kind === 11) logs.push({ ...last, to: 'unlisted' })
    const promised = due.reduce((a, b) => a + b, 0)
    const sum = (entries) => [...entries].reduce((v, t) => v + t.amount, 0)
    const unique = new Map()
    for (const t of logs) if (!unique.has(t.key)) unique.set(t.key, t)
    const r = reconcile(roster, due, logs)
    const links = linkLogs(roster, logs, [...unique.keys()])
    assert.equal(links.length, r.count)
    assert.equal(
      links.reduce((a, v) => a + v[2], 0),
      r.total,
    )
    const cases = {
      rawTotal: sum(logs) === promised,
      uniqueTotal: sum(unique.values()) === promised,
      office: gate({
        math: r.eligible,
        chain: true,
        official: kind !== 8,
        exceptions: kind === 9 ? 1 : 0,
        conflict: kind === 10,
      }),
    }
    assert.equal(cases.office, shouldApprove, name)
    for (const method of methods) {
      const approved = cases[method]
      if (approved) decisions[method]++
      stats[method][
        approved
          ? shouldApprove
            ? 'approveCorrectly'
            : 'falseApproval'
          : shouldApprove
            ? 'unnecessaryHold'
            : 'holdCorrectly'
      ]++
    }
  }
  results.push({ name, shouldApprove, cases: 100, approvalCount: decisions })
}
console.log(
  JSON.stringify(
    {
      scope:
        'Synthetic, deliberately balanced by failure category. No live APIs or LLM. Not an estimate of field accuracy.',
      cases: results.length * 100,
      stats,
      results,
    },
    null,
    2,
  ),
)
