import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { team, demoReply, templates, catalog } from '../app/studio.ts'
import { officeSchema } from '../app/models.ts'
import { catalogEn, templatesEn, exampleRowsEn, serverText } from '../app/english.ts'
import { readFileSync, readdirSync } from 'node:fs'
import { advance, flowJob, newFlow, planByRules } from '../app/flow.ts'
import './worker-harness.mjs'
const { exampleOffice, isExample } = await import('../app/examples.ts')

const hangul = /[\uac00-\ud7a3]/
const office = exampleOffice('en')
const [luna, leo, mint, noah, rosie] = office.people

test('english / templates and catalog mirror the Korean ones and build valid teams', () => {
  assert.equal(templatesEn.length, templates.length)
  assert.equal(catalogEn.length, catalog.length)
  templates.forEach((t, i) => {
    assert.equal(templatesEn[i].roles.length, t.roles.length)
    const en = team(i, 'en')
    assert(officeSchema.safeParse(en).success)
    assert.deepEqual(
      en.people.map((p) => p.tools),
      team(i).people.map((p) => p.tools),
      'the same seat gets the same tools in both languages',
    )
    for (const p of en.people) assert(!hangul.test(p.name + p.role + p.skill), p.role)
    assert.deepEqual(
      en.people.map((p) => [p.rank, p.voice]),
      team(i).people.map((p) => [p.rank, p.voice]),
      'rank and personality keep one stored form',
    )
  })
})

test('english / the sample office is readable and keeps the stored markers', () => {
  assert(officeSchema.safeParse(office).success)
  assert.equal(office.jobs.length, exampleRowsEn.length)
  assert(office.jobs.every(isExample))
  assert.deepEqual(
    office.jobs.map((j) => j.stage),
    exampleOffice().jobs.map((j) => j.stage),
  )
  for (const j of office.jobs) assert(!hangul.test(j.title + j.body + j.by + j.proof.join('')), j.title)
  assert.match(exampleOffice().jobs[0].title, /캠페인/)
})

test('english / scripted replies answer in English by role and request', () => {
  const ask = (who, q, rule = '', history = []) =>
    demoReply(who, q, rule, history, office.people, office.jobs, 'en')
  const all = [
    ask(luna, 'hello'),
    ask(leo, 'Introduce your role'),
    ask(noah, 'How do we settle the reward payments?'),
    ask(mint, 'Draft a reply for community questions'),
    ask(rosie, 'Write the meeting record'),
    ask(leo, 'Research and compare the sources'),
    ask(luna, 'Prepare the campaign checklist'),
    ask(luna, 'What is our company rule? Show it', 'Always show UTC and KST'),
    ask(luna, 'Something unrelated to any script', 'Always show UTC and KST'),
    ask(noah, 'Something unrelated'),
    ask(mint, 'Something unrelated'),
    ask(rosie, 'Something unrelated'),
    ask(leo, 'Is anyone missing a payment in Orbit Days?'),
    ask(leo, 'Is anyone missing a payment?'),
  ]
  for (const text of all) {
    assert(text.length > 20)
    assert(!hangul.test(text), text)
  }
  assert.match(all[0], /I am Luna, Marketing Lead/)
  assert.match(all[2], /Order of checks/)
  assert.match(all[3], /Reply draft/)
  assert.match(all[4], /Handoff document/)
  assert.match(all[5], /Comparison table draft/)
  assert.match(all[6], /on-chain analyst, Noah/)
  assert.match(
    all[6],
    /• Before payout　A roster/,
    'checklist lines keep the separator the delegation list reads',
  )
  assert.match(all[7], /Always show UTC and KST/)
  assert.match(
    all[8],
    /^「Something unrelated to any script」\n.*\n\nTeam rule · Always show UTC and KST$/s,
  )
  assert.match(all[12], /from the sample report\n\nDraft for partner review/)
  assert.match(all[13], /Checking a missing payout/)
  assert.match(
    ask(luna, 'What was my last request?', '', [{ who: '나', text: 'First ask', mode: '' }]),
    /Your earlier request was "First ask"/,
  )
  assert.match(demoReply(exampleOffice().people[0], '안녕', ''), /안녕하세요/)
})

test('english / a team run plans by English roles and writes an English record', async () => {
  const steps = planByRules("Prepare next week's beta launch announcement", office.people, luna.id, 'en')
  assert.deepEqual(
    steps.map((s) => office.people.find((p) => p.id === s.ownerId).name),
    ['Leo', 'Mint', 'Luna'],
  )
  assert.deepEqual(
    steps.map((s) => s.tool),
    [22, 13, undefined],
  )
  const pay = planByRules(
    'Check the reward payout records and write the meeting document',
    office.people,
    luna.id,
    'en',
  )
  assert.deepEqual(
    pay.map((s) => office.people.find((p) => p.id === s.ownerId).name),
    ['Noah', 'Rosie', 'Luna'],
  )
  const io = {
    live: false,
    people: office.people,
    can: () => false,
    lookup: async () => ({ lines: [], proof: [] }),
    talk: async (staff, prompt) => ({
      text: demoReply(staff, prompt, '', [], office.people, office.jobs, 'en'),
      mode: '체험',
    }),
  }
  let flow = newFlow("Prepare next week's beta launch announcement", luna.id, 'en')
  for (let i = 0; i < 9 && flow.phase !== 'done'; i++) flow = await advance(flow, io)
  const job = flowJob(flow, office.people, { id: 'r', date: '12월 31일 오후 9:00', mode: '체험' })
  assert.equal(job.stage, '검토 대기')
  assert(officeSchema.safeParse({ ...office, jobs: [job] }).success)
  assert(!hangul.test(job.title + job.body + job.by + job.proof.join('')), job.body)
  assert.match(job.body, /Summary by step\nLeo · /)
  assert.match(job.body, /─ Progress record ─\n1\. Leo · Research the sources and evidence/)
  assert.match(
    job.body,
    /Review · Luna · passed · All 3 planned steps are finished\. Demo mode did not read any outside source\./,
  )
  assert.equal(flow.steps[0].status, '완료', 'stored status values stay Korean')
  assert.equal(flow.lang, 'en')
  assert.equal(newFlow('요청', luna.id).lang, undefined)
})

test('english / every message the server can return has an English form', () => {
  const files = [
    ...readdirSync('app/api').map((dir) => 'app/api/' + dir + '/route.ts'),
    'lib/providers.ts',
    'lib/vault.ts',
    'lib/access.ts',
  ]
  const found = new Set()
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    // Error bodies and provider failures. Prompts and stored markers are not messages.
    for (const m of source.matchAll(
      /(?:error:\s*(?:e instanceof Failure \? e\.message : )?|Failure\(\s*|issues\.push\(label \+ )'([^'\n]*[\uac00-\ud7a3][^'\n]*)'/g,
    ))
      found.add(m[1])
  }
  assert(found.size > 30, 'the scan found the server messages')
  for (const text of found) {
    const sample = text.endsWith(' ') || text.startsWith(' ') ? null : serverText(text)
    if (sample !== null) assert(!hangul.test(sample), text + ' -> ' + sample)
  }
  assert.equal(
    serverText('제공사 응답 429 · 요청 한도를 확인하세요.'),
    'Provider response 429 · Check the request limit.',
  )
  assert.equal(
    serverText('Base RPC에서 eth_chainId 조회에 실패했습니다.'),
    'The Base RPC call eth_chainId failed.',
  )
  assert.equal(serverText('거래 2 · 확정 대기'), 'Transaction 2 · not finalized yet')
  assert.equal(serverText('Something already English'), 'Something already English')
})

test('english / marks for hidden details are shown in English', async () => {
  const { maskText } = await import('../app/english.ts')
  const shown = maskText('what [계정] said, [주소] [이메일] [연락처]')
  assert.equal(shown, 'what [account] said, [address] [email] [phone]')
})
