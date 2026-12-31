import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { officeSchema, staffSchema } from '../app/models.ts'
import { rulesFor, remember, team, chatKey } from '../app/studio.ts'
import { stepsFor } from '../app/audit.ts'
import './worker-harness.mjs'
const { exampleOffice, ownsJob, isExample, isLiveJob } = await import('../app/examples.ts')

test('workspace / independent portraits and old workspaces round trip', () => {
  const office = team()
  const p = office.people[0]
  delete p.portrait
  assert.deepEqual(officeSchema.parse(office), office)
  for (let i = 0; i < 10; i++) assert.equal(staffSchema.parse({ ...p, portrait: i }).portrait, i)
  for (const i of [-1, 1.5, 10]) assert(!staffSchema.safeParse({ ...p, portrait: i }).success)
})
test('workspace / seeded examples have owners and cannot be archived as live evidence', () => {
  const w = exampleOffice()
  assert.deepEqual(officeSchema.parse(w), w)
  assert(w.jobs.every((j) => isExample(j) && !isLiveJob(j) && !j.run))
  assert(w.people.every((p) => w.jobs.some((j) => ownsJob(j, p.id))))
  assert.equal(team().jobs.length, 0)
})
test('workspace / live and practice memory do not cross on save and reload', () => {
  let s = remember(team(), true, 'approved rule')
  for (let i = 0; i < 36; i++) s = remember(s, false, 'sample' + i)
  s = officeSchema.parse(JSON.parse(JSON.stringify(remember(s, false, 'sample29'))))
  assert.equal(rulesFor(s, false)[0], 'sample29')
  assert.equal(new Set(rulesFor(s, false)).size, 30)
  assert.deepEqual(rulesFor(s, true), ['approved rule'])
  assert.notEqual(chatKey('p0', true), chatKey('p0', false))
})
test('workspace / SN75 archive does not imply the input rule was restored from storage', () => {
  const run = { steps: [], team: [75], rule: 'UTC + KST', official: 'manual' }
  assert.match(stepsFor(run).at(-1)[2], /오피스/)
  assert.match(stepsFor({ ...run, restoredRule: true }).at(-1)[2], /SN75/)
})
test('preview / public read is disabled by default and rejects custom inputs and third party requests', async () => {
  const { binding, head, post, stop } = await import('./worker-harness.mjs')
  const probe = await import('../app/api/probe/route.ts')
  const input = { publicCheck: true }
  try {
    assert.equal((await post(probe, input)).status, 404)
    binding.TAO_PROBE_ONLY = '1'
    assert.equal((await post(probe, input)).status, 404)
    delete binding.DB
    assert.equal((await post(probe, input, { ...head, 'sec-fetch-site': 'cross-site' })).status, 403)
    assert.equal((await post(probe, { ...input, url: 'https://other.invalid' })).status, 400)
  } finally {
    stop()
  }
})
