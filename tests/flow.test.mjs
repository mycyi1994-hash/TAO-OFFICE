import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { team } from '../app/studio.ts'
import { officeSchema } from '../app/models.ts'
import {
  advance,
  flowJob,
  keywords,
  newFlow,
  parsePlan,
  parseReview,
  planByRules,
  progress,
} from '../app/flow.ts'

const office = team()
const people = office.people
const [luna, leo, mint] = people
const names = (steps) => steps.map((s) => people.find((p) => p.id === s.ownerId).name)
const base = { id: 'run-1', date: '12월 31일 오후 9:00', mode: '체험' }
const valid = (flow, mode = '체험') =>
  officeSchema.safeParse({ ...office, jobs: [flowJob(flow, people, { ...base, mode })] })

// Ports that script each reply. Calls record who was asked and with what.
function ports(live, script = {}) {
  const calls = []
  return {
    calls,
    live,
    people,
    can: (staff, net) => live && staff.tools.includes(net) && (script.nets ?? [13, 22]).includes(net),
    async lookup(net, query) {
      calls.push({ net, query })
      if (script.lookup) return script.lookup(net, query)
      return {
        lines: ['[1] 공식 공고 본문'],
        proof: ['SN' + net + ' · 1건', '[1] 공식 공고 https://example.org/a'],
      }
    },
    async talk(staff, prompt, context) {
      calls.push({ who: staff.name, prompt, context })
      const next = script.replies?.shift()
      if (next instanceof Error) throw next
      return {
        text: next ?? (live ? '' : '「' + prompt.slice(0, 20) + '」\n') + staff.name + '의 결과',
        mode: live ? 'SN64 · 30ms' : '체험',
        proof: live ? ['SN64 · req'] : undefined,
      }
    },
  }
}
async function finish(flow, io, limit = 20) {
  for (let i = 0; i < limit && flow.phase !== 'done'; i++) flow = await advance(flow, io)
  return flow
}

test('flow / rule plan picks matching roles, adds a second view and ends with the lead', () => {
  const steps = planByRules('다음 주 베타 출시 공지를 준비해 줘', people, luna.id)
  assert.deepEqual(names(steps), ['레오', '민트', '루나'])
  assert.equal(steps[0].tool, 22)
  assert.equal(steps[1].tool, 13)
  assert.equal(steps.at(-1).tool, undefined)
  assert.deepEqual(
    steps.map((s) => s.id),
    ['s1', 's2', 's3'],
  )
  const pay = planByRules('보상 지급 기록을 정리해서 회의 문서로 남겨 줘', people, luna.id)
  assert.deepEqual(names(pay), ['노아', '로지', '루나'])
  assert.equal(pay[0].tool, undefined, 'the on-chain analyst is not treated as a web researcher')
})

test('flow / rule plan works for one person and never hands out a tool without permission', () => {
  const solo = planByRules('시장 조사', [luna], luna.id)
  assert.deepEqual(names(solo), ['루나', '루나'])
  const plain = people.map((p) => ({ ...p, tools: [64] }))
  assert(planByRules('경쟁사 조사와 공지 문의 정리', plain, luna.id).every((s) => !s.tool && !s.query))
})

test('flow / search keywords drop addresses, handles, emails and phone numbers', () => {
  const q = keywords('Orbit Days 0x' + 'a'.repeat(40) + ' @someone a@b.co 010-1234-5678 지급\n둘째 줄')
  assert.equal(q, 'Orbit Days 지급')
})

test('flow / a model plan is accepted only with real teammates and tasks', () => {
  const ok = parsePlan(
    '계획입니다 ```json\n{"steps":[{"owner":"레오","task":"공고 원문 조사","tool":"web","query":"Orbit Days 0x' +
      'b'.repeat(40) +
      '"},{"owner":"노아","task":"기록 확인","tool":"web"},{"owner":"루나","task":"결과물 작성","tool":"none"}]}\n```',
    people,
    '요청 본문',
  )
  assert.deepEqual(names(ok), ['레오', '노아', '루나'])
  assert.equal(ok[0].tool, 22)
  assert.equal(ok[0].query, 'Orbit Days')
  assert.equal(ok[1].tool, undefined, 'a tool the member does not hold is removed')
  for (const bad of [
    'not json',
    '{"steps":[{"owner":"레오","task":"하나뿐"}]}',
    '{"steps":[{"owner":"없는사람","task":"조사"},{"owner":"루나","task":"정리"}]}',
    '{"steps":[{"owner":"레오","task":""},{"owner":"루나","task":"정리"}]}',
    '{"steps":' +
      JSON.stringify(Array.from({ length: 6 }, () => ({ owner: '레오', task: '조사' }))) +
      '}',
  ])
    assert.equal(parsePlan(bad, people, '요청'), null)
})

test('flow / demo run plans by role, never calls a tool and lands in review', async () => {
  const io = ports(false)
  let flow = newFlow('다음 주 베타 출시 공지를 준비해 줘', luna.id)
  assert.equal(flowJob(flow, people, base).stage, '진행 중')
  flow = await advance(flow, io)
  assert.equal(flow.phase, 'work')
  assert.deepEqual(progress(flow), { done: 0, total: 3 })
  assert(valid(flow).success)
  flow = await finish(flow, io)
  assert.equal(flow.phase, 'done')
  assert.deepEqual(
    io.calls.map((c) => c.who),
    ['레오', '민트', '루나'],
  )
  assert(io.calls.every((c) => !c.net))
  assert.equal(io.calls[0].prompt, '관련 자료와 근거를 조사해 정리')
  assert.equal(io.calls[2].prompt, '다음 주 베타 출시 공지를 준비해 줘')
  assert.match(io.calls[2].context, /레오의 결과/)
  assert.match(flow.steps[2].output, /단계별 요약\n레오 · 레오의 결과\n민트 · 민트의 결과/)
  assert.match(flow.review.note, /체험 모드에서는 외부 자료를 조회하지 않았습니다/)
  const job = flowJob(flow, people, base)
  assert.equal(job.stage, '검토 대기')
  assert.equal(job.ownerId, luna.id)
  assert.deepEqual(job.participants, [luna.id, leo.id, mint.id])
  assert.match(job.body, /^루나의 결과/)
  assert.match(job.body, /─ 진행 기록 ─\n1\. 레오 · 관련 자료/)
  assert.match(job.body, /검수 · 루나 · 통과/)
  assert(valid(flow).success)
})

test('flow / live run follows the model plan and gives a permitted member search results', async () => {
  const io = ports(true, {
    replies: [
      '{"steps":[{"owner":"레오","task":"공식 조건 조사","tool":"web","query":"Orbit Days 조건"},{"owner":"루나","task":"공지 초안 작성","tool":"none"}]}',
      '조건은 1인당 10 USDC입니다 [1]',
      '공지 초안',
      '{"verdict":"pass","note":"요청 항목을 모두 다뤘습니다."}',
    ],
  })
  const flow = await finish(newFlow('Orbit Days 종료 공지를 준비해 줘', luna.id), io)
  assert.deepEqual(
    io.calls.map((c) => c.who ?? 'SN' + c.net),
    ['루나', 'SN22', '레오', '루나', '루나'],
  )
  assert.equal(io.calls[1].query, 'Orbit Days 조건')
  assert.match(io.calls[0].context, /레오 · 리서처 · .* · 도구 web/)
  assert.match(io.calls[2].context, /조회한 공개 자료\n\[1\] 공식 공고 본문/)
  assert.match(io.calls[2].prompt, /\[번호\]로 근거/)
  assert.match(io.calls[3].prompt, /최종 결과물/)
  assert.equal(flow.review.verdict, '통과')
  const job = flowJob(flow, people, { ...base, mode: '실시간' })
  assert.match(job.proof.join('\n'), /레오 \/ SN64 · 30ms \[1\] 공식 공고 https:\/\/example\.org\/a/)
  assert(valid(flow, '실시간').success)
})

test('flow / an unusable model plan falls back to roles and says so', async () => {
  const io = ports(true, { replies: ['계획을 세우겠습니다.'] })
  const flow = await advance(newFlow('경쟁 서비스 조사', luna.id), io)
  assert.match(flow.planBy, /해석하지 못함/)
  assert.deepEqual(names(flow.steps), ['레오', '민트', '루나'])
})

test('flow / a failed or empty search is recorded and the step still runs', async () => {
  for (const [lookup, expected] of [
    [async () => ({ lines: [], proof: [] }), /SN22 · 조회 결과 없음/],
    [
      async () => {
        throw Error('제공사 응답 429')
      },
      /SN22 · 조회 실패 · 제공사 응답 429/,
    ],
  ]) {
    const io = ports(true, { lookup, replies: ['not a plan'] })
    let flow = await advance(newFlow('경쟁 서비스 조사', luna.id), io)
    flow = await advance(flow, io)
    assert.match(flow.steps[0].proof[0], expected)
    assert.match(io.calls.at(-1).prompt, /추정이라고 밝히세요/)
    assert.equal(flow.steps[0].status, '완료')
  }
})

test('flow / the lead can send one step back once, then the closing step is rewritten', async () => {
  const io = ports(true, {
    nets: [],
    replies: [
      '{"steps":[{"owner":"레오","task":"조사"},{"owner":"민트","task":"문의 정리"},{"owner":"루나","task":"결과물 작성"}]}',
      '조사 1차',
      '문의 정리',
      '결과물 1차',
      '{"verdict":"rework","target":"레오","note":"출처가 없습니다."}',
      '조사 2차',
      '결과물 2차',
      '{"verdict":"rework","target":"레오","note":"여전히 부족합니다."}',
    ],
  })
  let flow = newFlow('시장 조사 보고서', luna.id)
  for (let i = 0; i < 5; i++) flow = await advance(flow, io)
  assert.equal(flow.phase, 'work')
  assert.deepEqual(
    flow.steps.map((s) => s.status),
    ['재작업', '완료', '재작업'],
  )
  assert.equal(flow.steps[0].note, '출처가 없습니다.')
  assert(valid(flow, '실시간').success)
  flow = await finish(flow, io)
  assert.deepEqual(
    io.calls.map((c) => c.who),
    ['루나', '레오', '민트', '루나', '루나', '레오', '루나', '루나'],
  )
  assert.match(io.calls[5].prompt, /검수 의견은 「출처가 없습니다\.」/)
  assert.equal(flow.steps[0].output, '조사 2차')
  assert.equal(flow.steps[0].tries, 2)
  assert.equal(flow.reviews, 2)
  assert.equal(flow.review.verdict, '재작업', 'a second objection is kept for the human reviewer')
  const job = flowJob(flow, people, { ...base, mode: '실시간' })
  assert.equal(job.stage, '검토 대기')
  assert.match(job.body, /^결과물 2차\n\n검수 메모 · 여전히 부족합니다\./)
  assert.match(job.body, /1\. 레오 · 조사 · 다시 작성\n조사 2차/)
})

test('flow / a reply cut at the length limit is marked in the record and the result', async () => {
  const io = ports(false)
  const talk = io.talk
  io.talk = async (...args) => ({ ...(await talk(...args)), mode: '체험 · 길이 한도로 잘림' })
  const job = flowJob(await finish(newFlow('경쟁 서비스 조사', luna.id), io), people, base)
  assert.match(job.body, /결과물이 길이 한도에서 중단되었습니다/)
  assert.match(job.body, /1\. 레오 · 관련 자료와 근거를 조사해 정리 · 길이 한도로 잘림/)
})

test('flow / review replies that cannot be read pass with a warning', async () => {
  assert.equal(parseReview('좋습니다', [], people), null)
  assert.equal(
    parseReview('{"verdict":"rework","target":"없는사람","note":"x"}', [], people).rework,
    false,
  )
  const io = ports(true, { nets: [], replies: ['x', 'a', 'b', 'c', '통과입니다'] })
  const flow = await finish(newFlow('경쟁 서비스 조사', luna.id), io)
  assert.equal(flow.review.verdict, '통과')
  assert.match(flow.review.note, /직접 확인/)
})

test('flow / a failure keeps finished steps and the same unit runs again', async () => {
  const io = ports(false, { replies: [undefined, Error('한도에 도달했습니다.')] })
  let flow = await advance(newFlow('다음 주 베타 출시 공지를 준비해 줘', luna.id), io)
  flow = await advance(flow, io)
  await assert.rejects(() => advance(flow, io), /한도/)
  assert.deepEqual(progress(flow), { done: 1, total: 3 })
  flow = await finish({ ...flow, error: '한도에 도달했습니다.' }, io)
  assert.equal(flow.error, undefined)
  assert.deepEqual(
    io.calls.map((c) => c.who),
    ['레오', '민트', '민트', '루나'],
  )
})

test('flow / live run needs the lead to hold SN64 and a removed member falls to the lead', async () => {
  const locked = people.map((p) => (p.id === luna.id ? { ...p, tools: [] } : p))
  await assert.rejects(
    () => advance(newFlow('조사', luna.id), { ...ports(true), people: locked }),
    /SN64 사용 권한/,
  )
  await assert.rejects(() => advance(newFlow('조사', 'gone'), ports(false)), /총괄 담당자/)
  const io = ports(false)
  let flow = await advance(newFlow('경쟁 서비스 조사', luna.id), io)
  flow = await advance(flow, { ...io, people: people.filter((p) => p.id !== leo.id) })
  assert.equal(flow.steps[0].ownerId, luna.id)
})

test('flow / long text is cut to what the office can store', async () => {
  const long = '가'.repeat(9000)
  const io = ports(true, {
    nets: [22],
    lookup: async () => ({ lines: [long], proof: Array.from({ length: 14 }, () => long) }),
    replies: [
      '{"steps":[{"owner":"레오","task":"' +
        '조'.repeat(400) +
        '","tool":"web","query":"' +
        '검'.repeat(300) +
        '"},{"owner":"루나","task":"정리"}]}',
      long,
      long,
      '{"verdict":"pass","note":"' + long + '"}',
    ],
  })
  const flow = await finish(newFlow(long, luna.id), io)
  const checked = valid(flow, '실시간')
  assert(checked.success, JSON.stringify(checked.error?.issues?.slice(0, 2)))
  assert(io.calls.every((c) => !c.context || c.context.length <= 13600))
})
