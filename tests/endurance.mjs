// Real-time endurance check: an office receiving frequent event updates; no external services.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { team, reconcile } from '../app/studio.ts'
import { officeSchema } from '../app/models.ts'
const seconds = Number(process.argv[2] || 60)
const sql = readFileSync(new URL('../drizzle/0000_smooth_sugar_man.sql', import.meta.url), 'utf8')
const db = new DatabaseSync(':memory:')
db.exec(sql)
const start = performance.now()
let seed = 0x234ab
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 4294967296
}
const offices = new Array(6).fill(0).map((_, i) => team(i))
const write = db.prepare(
  'UPDATE offices SET payload=?,revision=revision+1,modified=? WHERE owner=? and revision=?',
)
const get = db.prepare('SELECT payload,revision FROM offices WHERE owner=?')
for (let [i, o] of offices.entries())
  db.prepare('INSERT INTO offices VALUES(?,0,?,?)').run('owner' + i, JSON.stringify(o), Date.now())
let runs = 0,
  total = 0,
  checks = 0,
  blocked = 0,
  top = 0
function run() {
  const before = performance.now()
  for (let n = 0; n < 120; n++) {
    const count = 2 + Math.floor(rand() * 28)
    const addr = Array.from({ length: count }, (_, i) => 'address' + i)
    const amount = 1 + Math.floor(rand() * 1000000000)
    const logs = addr.map((to, i) => ({ key: String(i), to, amount }))
    let scenario = n % 6
    if (scenario === 1) logs.at(-1).to = addr[0]
    if (scenario === 2) logs.at(-1).key = '0'
    if (scenario === 3) logs.push({ ...logs[0] })
    if (scenario === 4) logs.at(-1).amount++
    if (scenario === 5) logs.at(-1).to = 'wrong'
    const r = reconcile(addr, amount, logs)
    assert.equal(r.eligible, scenario === 0 || scenario === 3)
    assert.equal(r.total, count * amount + (scenario === 4 ? 1 : scenario === 2 ? -amount : 0))
    total++
  }
  const i = runs % offices.length
  const owner = 'owner' + i
  const { payload, revision } = get.get(owner),
    s = JSON.parse(payload)
  assert.deepEqual(s, offices[i])
  assert(officeSchema.safeParse(s).success)
  s.jobs.unshift({
    id: 'report' + runs,
    title: '캠페인 ' + runs,
    stage: '승인 완료',
    date: new Date().toISOString(),
    by: '테스트',
    body: '운영 지침 ' + runs,
    mode: '합성 시연',
    proof: ['#' + runs],
  })
  s.jobs = s.jobs.slice(0, 120)
  s.rules = [String(runs), ...s.rules.slice(0, 29)]
  const encoded = JSON.stringify(officeSchema.parse(s))
  assert.equal(write.run(encoded, Date.now(), owner, revision).changes, 1)
  assert.equal(write.run(payload, Date.now(), owner, revision).changes, 0)
  checks++
  blocked++
  offices[i] = s
  runs++
  const took = performance.now() - before
  top = Math.max(top, took)
  const t = (performance.now() - start) / 1000
  if (runs === 1 || runs % 100 === 0 || t >= seconds)
    console.log(
      JSON.stringify({
        seconds: Math.round(t),
        total,
        checks,
        blocked,
        heapMB: Math.round(process.memoryUsage().heapUsed / 1048576),
        maxBatchMs: Math.round(top),
      }),
    )
  if (t >= seconds) {
    db.close()
    console.log('All checks passed.')
    return
  }
  setTimeout(run, Math.max(5, 1500 - took))
}
run()
