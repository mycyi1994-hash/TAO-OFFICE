import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { demoReply, team } from '../app/studio.ts'
import { officeSchema } from '../app/models.ts'
import { finalDraft, intentOf, stepDraft, subjectOf } from '../app/demoDraft.ts'
import {
  advance,
  flowJob,
  keywords,
  newFlow,
  parsePlan,
  parseReview,
  planByRules,
  progress,
  hashesIn,
  withChain,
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
  // The scripted reply is not shown. Each step holds a draft built from the request.
  assert.match(flow.steps[0].output, /^확인할 자료와 근거 · 다음 주 베타 출시 공지\n/)
  assert(!/의 결과/.test(flow.steps.map((s) => s.output).join('\n')))
  assert(io.calls[2].context.includes('레오 · 관련 자료와 근거를 조사해 정리\n' + flow.steps[0].output))
  assert.match(
    flow.steps[2].output,
    /단계별 요약\n레오 · 관련 자료와 근거를 조사해 정리 · 확인할 자료와 근거\n민트 · 예상 문의와 안내 문구를 정리 · 예상 문의와 안내 문구\n/,
  )
  assert.match(flow.review.note, /체험 모드에서는 외부 자료를 조회하지 않았습니다/)
  const job = flowJob(flow, people, base)
  assert.equal(job.stage, '검토 대기')
  assert.equal(job.ownerId, luna.id)
  assert.deepEqual(job.participants, [luna.id, leo.id, mint.id])
  assert.match(
    job.body,
    /^다음 주 베타 출시 공지 · 체험 초안\n요청 원문: “다음 주 베타 출시 공지를 준비해 줘”\n/,
  )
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

// Demo ports that answer as the office does without keys: a scripted reply by role,
// with the approved team rule at its end.
const hangul = /[\uac00-\ud7a3]/
function demo(lang, rule = '', idx = 0) {
  const staff = team(idx, lang).people
  return {
    live: false,
    people: staff,
    can: () => false,
    lookup: async () => ({ lines: [], proof: [] }),
    talk: async (who, prompt) => ({
      text: demoReply(who, prompt, rule, [], staff, [], lang),
      mode: '체험',
    }),
  }
}
async function demoRun(lang, request, rule, idx) {
  const io = demo(lang, rule, idx)
  const flow = await finish(newFlow(request, io.people[0].id, lang === 'en' ? 'en' : undefined), io)
  const job = flowJob(flow, io.people, base)
  return { flow, job, people: io.people, result: flow.steps.at(-1).output }
}
// [language, request, subject, kind of result, what only that kind of result holds]
const asked = [
  [
    'en',
    "Prepare next week's beta launch announcement",
    "next week's beta launch announcement",
    'announce',
    /\n\nAnnouncement draft\nHeadline: Next week's beta launch announcement \[final wording to confirm\]\n.*\nWhen: next week \[exact date to confirm\]\nWho is affected: /s,
  ],
  [
    'en',
    'Compare three competitor products',
    'three competitor products',
    'compare',
    /\n\nComparison table · three competitor products\nCriterion \| A \[name to confirm\] \| B \[name to confirm\] \| C \[name to confirm\]\n/,
  ],
  [
    'en',
    'Draft FAQ replies for community questions about staking',
    'FAQ replies for community questions about staking',
    'faq',
    /\nQ1\. What should people know first about "staking"\?\nA1\. \[one-sentence answer to confirm\]\n/,
  ],
  [
    'en',
    'Plan the launch week schedule',
    'launch week schedule',
    'plan',
    /\n\nPlan · launch week schedule\n1\. Research the sources and evidence · owner Leo · due \[date to confirm\]\n.*\n3\. Combine the results and review · owner Luna · due /s,
  ],
  [
    'en',
    'Check the reward payout records and write the meeting document',
    'reward payout records',
    'payout',
    /\n\nPayout check brief · reward payout records\n.*\nOpen Campaign check under Tools .*\nRecords needed\n• Recipient roster /s,
  ],
  [
    'ko',
    '다음 주 베타 출시 공지를 준비해 줘',
    '다음 주 베타 출시 공지',
    'announce',
    /\n\n공지 초안\n제목: 다음 주 베타 출시 공지 \[확인 필요: 최종 문구\]\n.*\n언제: 다음 주 \[확인 필요: 정확한 날짜\]\n누가 대상인가: /s,
  ],
  [
    'ko',
    '경쟁 서비스 세 곳을 조사해 줘',
    '경쟁 서비스 세 곳',
    'compare',
    /\n\n비교표 · 경쟁 서비스 세 곳\n기준 \| A \[확인 필요: 이름\] \| B \[확인 필요: 이름\] \| C \[확인 필요: 이름\]\n/,
  ],
  [
    'ko',
    '스테이킹 관련 커뮤니티 문의 FAQ를 만들어 줘',
    '스테이킹 관련 커뮤니티 문의 FAQ',
    'faq',
    /\nQ1\. “스테이킹”에 대해 가장 먼저 알아야 할 내용은 무엇인가요\?\nA1\. \[확인 필요: 한 문장 답변\]\n/,
  ],
  [
    'ko',
    '출시 주간 일정을 계획해 줘',
    '출시 주간 일정',
    'plan',
    /\n\n계획 · 출시 주간 일정\n1\. 관련 자료와 근거를 조사해 정리 · 담당 레오 · 기한 \[확인 필요: 날짜\]\n.*\n3\. 결과 취합과 검수 · 담당 루나 · 기한 /s,
  ],
  [
    'ko',
    '보상 지급 기록을 정리해서 회의 문서로 남겨 줘',
    '보상 지급 기록',
    'payout',
    /\n\n지급 확인 준비 · 보상 지급 기록\n.*\n업무 도구의 캠페인 점검에서 .*\n필요한 기록\n• 주소별 약속액이 적힌 수령 명단 /s,
  ],
]

test('demo draft / the subject and the kind of result are read from the request', () => {
  for (const [request, subject, intent] of [
    ...asked.map((row) => row.slice(1, 4)),
    ['Please write me a report on reward payouts, thanks!', 'report on reward payouts', 'payout'],
    [
      'Research the top 3 competitors of Bittensor and summarize',
      'top 3 competitors of Bittensor',
      'compare',
    ],
    [
      'Hi team. Write an announcement for the token migration.',
      'announcement for the token migration',
      'announce',
    ],
    ['Analyze TAO token price trends', 'TAO token price trends', 'research'],
    ['Review of Q3 numbers', 'Review of Q3 numbers', 'brief'],
    ['Summarize the Bittensor ecosystem', 'Bittensor ecosystem', 'report'],
    ['Say something nice\nand a second line about a payout', 'Say something nice', 'payout'],
    ['Research X', 'Research X', 'research'],
    ['시장 조사해 줘', '시장 조사', 'research'],
    ['시장 조사 보고서', '시장 조사 보고서', 'research'],
    ['안녕하세요. 다음 주 베타 출시 공지를 준비해 줘.', '다음 주 베타 출시 공지', 'announce'],
    ['「베타 공지」 초안 써 줘', '베타 공지 초안', 'announce'],
    ['주간 회의록 정리해줘', '주간 회의록', 'report'],
    ['역할 분담표를 만들어 줘', '역할 분담표', 'brief'],
    ['', '', 'brief'],
  ]) {
    assert.equal(subjectOf(request), subject, request)
    assert.equal(intentOf(request), intent, request)
  }
  const long = subjectOf('가'.repeat(900))
  assert.equal(long.length, 60)
  assert(long.endsWith('…'))
})

test('demo draft / a demo run hands over a draft of the request, in the language of the run', async () => {
  for (const [lang, request, subject, , marker] of asked) {
    const { flow, job, people: staff, result } = await demoRun(lang, request)
    const en = lang === 'en'
    assert.equal(flow.phase, 'done')
    assert(officeSchema.safeParse({ ...team(0, lang), jobs: [job] }).success, request)
    assert(job.body.startsWith(result + '\n\n'), 'the approval record opens with the deliverable')
    const [title, quote, note] = result.split('\n')
    assert.equal(title.toLowerCase(), subject.toLowerCase() + (en ? ' · demo draft' : ' · 체험 초안'))
    assert.equal(quote, en ? 'Original request: "' + request + '"' : '요청 원문: “' + request + '”')
    assert.equal(
      note,
      en
        ? 'This is a scripted demo draft. In live mode SN64 writes it.'
        : '체험 모드의 예시 초안이며 실시간 모드에서는 SN64가 작성합니다.',
    )
    assert.match(result, marker)
    assert.match(result, en ? /\[[^\]\n]*to confirm\]/ : /\[확인 필요[^\]\n]*\]/)
    const others = flow.steps.slice(0, -1)
    const lines = others.map((s) => {
      const owner = staff.find((p) => p.id === s.ownerId).name
      return owner + ' · ' + s.task + ' · ' + s.output.split(' · ')[0]
    })
    assert(
      result.includes((en ? '\n\nSummary by step\n' : '\n\n단계별 요약\n') + lines.join('\n') + '\n\n'),
      'each teammate is listed with the task and the result',
    )
    const closing = en ? 'To confirm before approval' : '결재 전 확인'
    assert.match(result, new RegExp('\\n\\n' + closing + '\\n(• [^\\n]+\\n)+• [^\\n]+$'))
    for (const s of others) {
      assert(s.output.split('\n')[0].endsWith(' · ' + subject), 'a folded step names the subject')
      assert.match(s.output, en ? /\nScripted demo step\. / : /\n체험 모드의 예시 단계입니다\. /)
      assert.match(s.output, en ? /\[[^\]\n]*to confirm\]/ : /\[확인 필요[^\]\n]*\]/)
      assert(s.output.length <= 700, s.output.length + ' characters in a step')
      assert.equal(s.mode, '체험')
    }
    assert(result.length <= 1800, result.length + ' characters in the deliverable')
    assert(!/undefined|\[object|NaN|「/.test(job.body), job.body)
    const written = job.title + job.body + job.by + job.proof.join('')
    if (en) assert(!hangul.test(written), written)
    else {
      for (const s of flow.steps) assert(hangul.test(s.output.split('\n')[0]) && hangul.test(s.output))
      assert(!/demo draft|Summary by step|to confirm|Scripted|Team rule/.test(job.body), job.body)
    }
  }
})

test('demo draft / different requests give different drafts and the same request the same one', async () => {
  for (const lang of ['en', 'ko']) {
    const runs = []
    for (const [, request] of asked.filter((row) => row[0] === lang))
      runs.push(await demoRun(lang, request))
    assert.equal(new Set(runs.map((r) => r.result)).size, runs.length)
    assert.equal(new Set(runs.map((r) => r.flow.steps[0].output)).size, runs.length)
    // Each kind of request gets its own form of draft, whatever subject it names.
    const forms = runs.map((r) => r.result.split('\n\n')[1].split('\n')[0].split(' · ')[0])
    assert.equal(new Set(forms).size, runs.length, forms.join(' / '))
  }
  for (const [lang, request] of asked) {
    const [a, b] = [await demoRun(lang, request), await demoRun(lang, request)]
    assert.deepEqual(a.flow, b.flow)
    assert.equal(a.job.body, b.job.body)
  }
  const part = { name: 'Leo', task: 'Research', output: 'Sources to check · weekly report\nmore' }
  const final = { request: 'Write the weekly report', lang: 'en', lead: 'Luna', parts: [part] }
  assert.equal(finalDraft(final), finalDraft({ ...final, parts: [{ ...part }] }))
  assert.match(finalDraft(final), /\n\nSummary by step\nLeo · Research · Sources to check\n\n/)
  const step = { request: final.request, lang: 'en', lens: 'research', task: 'Research', tool: 22 }
  assert.equal(
    stepDraft({ ...step, query: 'weekly report' }),
    stepDraft({ ...step, query: 'weekly report' }),
  )
})

test('demo draft / an approved team rule stays on every step and on the deliverable', async () => {
  const rule = 'Always show UTC and KST'
  const en = await demoRun('en', "Prepare next week's beta launch announcement", rule)
  for (const s of en.flow.steps) assert.match(s.output, /[^\n]\n\nTeam rule · Always show UTC and KST$/)
  assert(en.job.body.includes('\n\nTeam rule · Always show UTC and KST\n\n─ Progress record ─\n'))
  const two = '시간은 UTC와 KST로 함께 표기\n출처 없는 수치는 쓰지 않기'
  const ko = await demoRun('ko', '경쟁 서비스 세 곳을 조사해 줘', two)
  for (const s of ko.flow.steps) assert(s.output.endsWith('\n\n팀 기준 · ' + two), s.output)
  // The scripted reply to this request is a self-introduction without the rule line.
  // The rule the earlier steps carried is kept.
  const intro = await demoRun('en', 'Introduce our new product to the community', rule)
  assert.match(intro.result, /^Introduce our new product to the community · demo draft\n/)
  assert.match(intro.result, /\n\nTeam rule · Always show UTC and KST$/)
  const none = await demoRun('en', 'Introduce our new product to the community')
  assert(!/Team rule/.test(none.job.body))
})

test('demo draft / steps follow the task and the owner, and odd requests stay in bounds', async () => {
  // Two analysts get the same task and write from their own specialty.
  const research = await demoRun('en', 'Research the market trends for new subnets', '', 2)
  const [first, second] = research.flow.steps
  assert.equal(first.task, second.task)
  assert.match(
    first.output,
    /^Sources to check · market trends for new subnets\nAngle: Macro indicators /,
  )
  assert.match(second.output, /\nAngle: Research direction and hypothesis testing\n/)
  assert.match(first.output, /\nKeywords saved for SN22: "Research the market trends for new subnets"\n/)
  assert.match(first.output, /SN22 was not searched, so every item above is unverified\.$/)
  assert.match(research.result, /\n\nResearch notes · market trends for new subnets\n/)
  // A solo lead analyses the request. The step is not written as the lead's usual role.
  const solo = demo('ko')
  solo.people = [solo.people[0]]
  const alone = await finish(newFlow('신제품 소개 자료', solo.people[0].id), solo)
  assert.match(alone.steps[0].output, /^핵심 내용 · 신제품 소개 자료\n목표: /)
  assert.match(alone.steps[0].output, /\n맡은 일: 요청을 분석해 핵심 내용을 정리\n/)
  assert.match(
    alone.steps[1].output,
    /\n\n단계별 요약\n루나 · 요청을 분석해 핵심 내용을 정리 · 핵심 내용\n\n/,
  )
  // A payout inside another kind of request adds the check that holds an all-paid notice.
  const notice = await demoRun('en', 'Announce that all reward payouts are complete')
  assert.match(notice.result, /\n\nAnnouncement draft\n/)
  assert.match(notice.result, /\n• If this mentions payouts, the Campaign check result before saying /)
  // A time or a count in the request is repeated. Nothing else is filled in.
  const table = (request) => finalDraft({ request, lead: '루나', parts: [] }).split('\n\n')[1]
  assert.match(
    table('요금제 두 가지를 비교해 줘'),
    /\n기준 \| A \[확인 필요: 이름\] \| B \[확인 필요: 이름\]\n/,
  )
  assert.match(
    table('12월 31일 점검 공지를 준비해 줘'),
    /\n언제: 12월 31일 \[확인 필요: 정확한 날짜\]\n/,
  )
  assert.match(table('이번 주제를 공지로 만들어 줘'), /\n언제: \[확인 필요: 날짜\]\n/)
  const words = 'Prepare the announcement, payout comparison and research plan for '
  for (const [lang, request] of [
    ['en', (words + 'everyone '.repeat(160)).slice(0, 1400)],
    [
      'ko',
      '다음 분기 커뮤니티 캠페인 운영 계획과 보상 지급 비교 조사 보고 공지 '.repeat(40).slice(0, 1400),
    ],
    ['en', 'Line one of the brief\n\n  second line with details  \nthird line'],
    ['ko', '?'],
  ])
    for (const idx of [0, 1, 2, 3, 4]) {
      const { flow, job, result } = await demoRun(lang, request, '', idx)
      assert(officeSchema.safeParse({ ...team(idx, lang), jobs: [job] }).success)
      assert(result.length <= 1800, result.length + ' characters in the deliverable')
      for (const s of flow.steps.slice(0, -1))
        assert(s.output.length <= 700, s.output.length + ' in a step')
      assert(!/undefined|\[object|NaN/.test(job.body), job.body)
      assert(result.split('\n')[0].length <= 75)
    }
  const lined = await demoRun('en', 'Line one of the brief\n\n  second line with details  \nthird line')
  assert.match(
    lined.result,
    /^Line one of the brief · demo draft\nOriginal request: "Line one of the brief /,
  )
  assert.match(lined.result, /\nOriginal request: ".* second line with details third line"\n/)
  assert.match((await demoRun('ko', '?')).result, /^이번 요청 · 체험 초안\n요청 원문: “\?”\n/)
})

test('demo draft / a live run stores the model reply as it came', async () => {
  const reply = '「요청」\n모델이 쓴 결과\n\n팀 기준 · 모델이 인용한 기준'
  const io = ports(true, {
    nets: [],
    replies: [
      '{"steps":[{"owner":"레오","task":"관련 자료와 근거를 조사해 정리"},{"owner":"루나","task":"결과물 작성"}]}',
      reply,
      reply,
      '{"verdict":"pass","note":"확인"}',
    ],
  })
  const flow = await finish(newFlow('다음 주 베타 출시 공지를 준비해 줘', luna.id), io)
  assert.deepEqual(
    flow.steps.map((s) => s.output),
    [reply, reply],
  )
  const job = flowJob(flow, people, { ...base, mode: '실시간' })
  assert(job.body.startsWith(reply + '\n\n─ 진행 기록 ─\n'))
})

// A request that names a transaction. The on-chain teammate reads it on Base, in demo mode too.
const hash = '0x' + 'ab12'.repeat(16)
const analyst = people.find((p) => p.tools.includes(19))
const chainPorts = (script = {}) => {
  const io = ports(false, script)
  // The public SN19 RPC needs no key, so only this net is allowed outside live mode.
  io.can = (staff, net) => net === 19 && staff.tools.includes(19)
  return io
}
const seen = {
  lines: ['[1] 0xab12ab12…12ab12 · 블록 77,755,270에서 확정 · USDC 전송 6건 · 수령 주소 6개 · 합계 60 USDC'],
  proof: ['SN19 · Blockmachine · Base 8453 · 키 없는 공개 RPC · 확정 77755300', '[1] https://basescan.org/tx/' + hash],
}

test('flow / a transaction named in the request gives the on-chain teammate a chain read', () => {
  assert.deepEqual(hashesIn('확인 ' + hash + ' 그리고 ' + hash.toUpperCase().replace('0X', '0x')), [hash])
  assert.deepEqual(hashesIn('0x' + 'a'.repeat(40) + ' 주소만 있음'), [], 'an address is not a transaction')
  assert.equal(hashesIn([1, 2, 3, 4].map((n) => '0x' + String(n).repeat(64)).join(' ')).length, 3)
  const steps = planByRules('이 지급이 제대로 나갔는지 확인해 줘 ' + hash, people, luna.id)
  const step = steps.find((s) => s.ownerId === analyst.id)
  assert.equal(step.tool, 19)
  assert.equal(step.query, hash)
  assert.equal(step.task, '요청에 적힌 거래의 전송 기록을 Base에서 확인')
  assert(!planByRules('이 지급이 제대로 나갔는지 확인해 줘', people, luna.id).some((s) => s.tool === 19))
  // A model plan gets the same step, and a team without that teammate is left alone.
  const plan = parsePlan(
    JSON.stringify({ steps: [{ owner: analyst.name, task: '지급 확인' }, { owner: luna.name, task: '정리' }] }),
    people,
    '확인 ' + hash,
  )
  assert.equal(withChain(plan, '확인 ' + hash, people)[0].tool, 19)
  assert.equal(withChain(plan, '확인 ' + hash, people, 'en')[0].task, 'Read the transfers of the named transactions on Base')
  const others = people.filter((p) => p.id !== analyst.id)
  assert(!planByRules('확인 ' + hash, others, luna.id).some((s) => s.tool === 19))
})

test('flow / a demo run shows what was read on Base and says so in the review', async () => {
  const io = chainPorts({ lookup: async () => seen })
  const flow = await finish(newFlow('이 지급이 제대로 나갔는지 확인해 줘 ' + hash, luna.id), io)
  const step = flow.steps.find((s) => s.tool === 19)
  assert.deepEqual(io.calls.filter((c) => c.net), [{ net: 19, query: hash }])
  assert.match(step.output, /^Base에서 읽은 전송 기록 · SN19 공개 RPC\n\[1\] 0xab12ab12…12ab12 · 블록 77,755,270에서 확정/)
  assert.match(step.output, /캠페인 점검에서 명단과 대조/)
  assert.deepEqual(step.proof, seen.proof)
  const job = flowJob(flow, people, base)
  assert.match(job.body, /Base에서 읽은 기록 · SN19\n\[1\] 0xab12ab12…12ab12/)
  assert.match(job.body, new RegExp(analyst.name + ' · 요청에 적힌 거래의 전송 기록을 Base에서 확인 · Base에서 읽은 전송 기록'))
  assert.match(flow.review.note, /거래 기록은 SN19 공개 RPC로 실제 조회했습니다/)
  assert(job.proof.some((v) => v.includes('https://basescan.org/tx/' + hash)))
  assert(valid(flow).success)
  assert(!/undefined|\[object/.test(job.body))
})

test('flow / when the chain cannot be read the step says so and nothing is claimed', async () => {
  const io = chainPorts({
    lookup: async () => {
      throw Error('공개 RPC 연결 실패')
    },
  })
  const flow = await finish(newFlow('확인해 줘 ' + hash, luna.id), io)
  const step = flow.steps.find((s) => s.tool === 19)
  assert.match(step.proof[0], /^SN19 · 조회 실패 · 공개 RPC 연결 실패/)
  assert(!/Base에서 읽은 전송 기록/.test(step.output))
  assert(!/실제 조회했습니다/.test(flow.review.note))
  assert(!/Base에서 읽은 기록/.test(flowJob(flow, people, base).body))
})

test('flow / an English run reports the chain read in English', async () => {
  const en = team(0, 'en').people
  const io = chainPorts({
    lookup: async () => ({
      lines: ['[1] 0xab12ab12…12ab12 · block 77,755,270, finalized · 6 USDC transfers to 6 addresses · total 60 USDC'],
      proof: ['SN19 · Blockmachine · Base 8453 · public RPC without a key', '[1] https://basescan.org/tx/' + hash],
    }),
  })
  io.people = en
  const flow = await finish(newFlow('Check that this payout went out ' + hash, en[0].id, 'en'), io)
  const job = flowJob(flow, en, base)
  assert.match(job.body, /Read on Base · SN19\n\[1\] 0xab12ab12…12ab12 · block 77,755,270, finalized/)
  assert.match(flow.review.note, /read for real through the public SN19 RPC/)
  assert(!/[\uac00-\ud7a3]/.test(job.body + flow.review.note + flow.steps.map((s) => s.task + s.output).join('')))
})
