// Team run. A lead splits one request into steps, staff handle them in turn and
// the lead reviews the result before a person approves it. This file has no
// browser or provider access. Everything outside arrives through Ports, so the
// same logic can run in a page today and on a server later.
import type { Job, Staff } from './studio'

export type FlowStep = {
  id: string
  ownerId: string
  task: string
  tool?: 13 | 22
  query?: string
  status: '대기' | '완료' | '재작업'
  output?: string
  mode?: string
  proof?: string[]
  note?: string
  tries: number
}
export type Flow = {
  request: string
  leadId: string
  phase: 'plan' | 'work' | 'review' | 'done'
  steps: FlowStep[]
  planBy?: string
  review?: { verdict: '통과' | '재작업'; note: string; target?: string; mode?: string }
  reviews: number
  error?: string
  log: string[]
}
export type Reply = { text: string; mode: string; proof?: string[] }
export type Ports = {
  live: boolean
  people: Staff[]
  talk: (staff: Staff, prompt: string, context: string) => Promise<Reply>
  // Returns numbered source lines for the prompt and the evidence to keep.
  lookup: (net: 13 | 22, query: string) => Promise<{ lines: string[]; proof: string[] }>
  // Permission of the staff member and a configured provider. Always false in demo.
  can: (staff: Staff, net: number) => boolean
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const scrub = (s: string) =>
  s
    .replace(/0x[a-f0-9]{40,}/gi, ' ')
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, ' ')
    .replace(/@\w+/g, ' ')
    .replace(/(?:\+?82[-. ]?|0)1[016789][-. ]?\d{3,4}[-. ]?\d{4}/g, ' ')
// Search providers receive keywords only, never an address, handle or phone number.
export const keywords = (s: string) => scrub(s.split('\n')[0]).replace(/\s+/g, ' ').trim().slice(0, 100)
const headline = (s = '') =>
  s
    .split('\n')
    .map((v) => v.trim())
    .find((v) => v.length > 8 && !v.startsWith('「')) ||
  s.trim().split('\n')[0] ||
  ''

// Checked in this order, so an on-chain analyst is not read as a general researcher.
const kinds: { who: RegExp; when: RegExp; task: string; order: number; tool?: 13 | 22 }[] = [
  {
    who: /온체인|토큰|리스크/,
    when: /지급|정산|보상|거래|온체인|USDC|토큰|위험|리스크|송금/i,
    task: '지급과 거래 기록의 확인 기준을 정리',
    order: 3,
  },
  {
    who: /커뮤니티|뉴스/,
    when: /공지|문의|커뮤니티|고객|FAQ|반응|참여자|안내|응대/i,
    task: '예상 문의와 안내 문구를 정리',
    order: 2,
    tool: 13,
  },
  {
    who: /기록|비서/,
    when: /기록|회의|인계|일정|보관|문서/,
    task: '결정 사항과 인계 문서를 정리',
    order: 6,
  },
  {
    who: /리서|조사|분석|심사역|딜소싱|매크로|전략/,
    when: /조사|리서치|비교|경쟁|시장|출처|동향|분석|자료|사례/,
    task: '관련 자료와 근거를 조사해 정리',
    order: 1,
    tool: 22,
  },
  {
    who: /기획/,
    when: /기획|요구사항|인터뷰|기능|제품|로드맵/,
    task: '요구사항과 우선순위를 정리',
    order: 4,
  },
  {
    who: /개발|기술/,
    when: /개발|구현|기술|버그|API|성능|보안/i,
    task: '기술 타당성과 구현 위험을 검토',
    order: 5,
  },
  {
    who: /디자이너/,
    when: /디자인|화면|UX|UI|사용성/i,
    task: '화면 구성과 사용 흐름을 제안',
    order: 5,
  },
  {
    who: /마케터|마케팅/,
    when: /마케팅|캠페인|홍보|출시|채널|메시지/,
    task: '대상 고객과 전달 메시지를 정리',
    order: 4,
  },
]
const kindOf = (p: Staff) => kinds.find((k) => k.who.test(p.role))
const closing = '앞 단계 결과를 모아 요청에 답하는 결과물을 작성'

export function newFlow(request: string, leadId: string): Flow {
  return { request: clip(request.trim(), 1400), leadId, phase: 'plan', steps: [], reviews: 0, log: [] }
}

// Deterministic plan. Used in demo mode and whenever a model plan cannot be trusted.
export function planByRules(request: string, people: Staff[], leadId: string): FlowStep[] {
  const lead = people.find((p) => p.id === leadId) ?? people[0]
  const others = people.filter((p) => p.id !== lead?.id)
  const rated = others.map((p, at) => {
    const kind = kindOf(p)
    return { p, kind, at, hit: !!kind?.when.test(request) }
  })
  let picked = rated.filter((x) => x.hit)
  // A second viewpoint keeps a one-person answer from passing as team work.
  if (picked.length < 2)
    picked = [
      ...picked,
      ...rated
        .filter((x) => !x.hit)
        .sort((a, b) => (a.kind?.order ?? 9) - (b.kind?.order ?? 9) || a.at - b.at),
    ].slice(0, 2)
  const steps: FlowStep[] = picked
    .slice(0, 3)
    .sort((a, b) => (a.kind?.order ?? 9) - (b.kind?.order ?? 9) || a.at - b.at)
    .map(({ p, kind }) => ({
      id: '',
      ownerId: p.id,
      task: kind?.task ?? clip(p.skill || p.role, 60) + ' 관점에서 검토',
      tool: kind?.tool && p.tools.includes(kind.tool) ? kind.tool : undefined,
      query: kind?.tool && p.tools.includes(kind.tool) ? keywords(request) : undefined,
      status: '대기',
      tries: 0,
    }))
  if (!steps.length && lead)
    steps.push({
      id: '',
      ownerId: lead.id,
      task: '요청을 분석해 핵심 내용을 정리',
      status: '대기',
      tries: 0,
    })
  if (lead) steps.push({ id: '', ownerId: lead.id, task: closing, status: '대기', tries: 0 })
  return steps.map((s, i) => ({ ...s, id: 's' + (i + 1) }))
}

function json(text: string) {
  const body = text.match(/\{[\s\S]*\}/)?.[0]
  if (!body) return null
  try {
    const value: unknown = JSON.parse(body)
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

// A model plan is accepted only when every step names a real teammate and a task.
export function parsePlan(text: string, people: Staff[], request: string): FlowStep[] | null {
  const list = json(text)?.steps
  if (!Array.isArray(list) || list.length < 2 || list.length > 5) return null
  const steps: FlowStep[] = []
  for (const item of list as Record<string, unknown>[]) {
    const owner = people.find((p) => p.name === String(item?.owner ?? '').trim())
    const task = String(item?.task ?? '')
      .replace(/\s+/g, ' ')
      .trim()
    if (!owner || !task) return null
    const wanted = item.tool === 'web' ? 22 : item.tool === 'x' ? 13 : undefined
    const tool = wanted && owner.tools.includes(wanted) ? wanted : undefined
    steps.push({
      id: 's' + (steps.length + 1),
      ownerId: owner.id,
      task: clip(task, 200),
      tool,
      query: tool ? keywords(String(item.query ?? '')) || keywords(request) : undefined,
      status: '대기',
      tries: 0,
    })
  }
  return steps
}

export function parseReview(text: string, steps: FlowStep[], people: Staff[]) {
  const v = json(text)
  if (!v || !['pass', 'rework'].includes(String(v.verdict))) return null
  const person = people.find((p) => p.name === String(v.target ?? '').trim())
  const target = person && steps.findLast((s) => s.ownerId === person.id)
  return {
    rework: v.verdict === 'rework' && !!target,
    target,
    note: clip(
      String(v.note ?? '')
        .replace(/\s+/g, ' ')
        .trim(),
      400,
    ),
  }
}

const planPrompt =
  '아래 요청을 팀이 처리할 단계로 나누세요. JSON 객체 하나로만 답하세요. 형식은 {"steps":[{"owner":"이름","task":"할 일 한 문장","tool":"web 또는 x 또는 none","query":"검색어"}]} 입니다. 2~4단계로 나누고 owner에는 참고 자료의 팀원 이름만 쓰세요. 한 사람은 최대 두 번 맡습니다. 마지막 단계는 앞 단계 결과를 모아 결과물을 작성하는 일입니다. tool은 그 팀원이 가진 도구만 고르세요. web은 공개 웹 문서 검색, x는 X 게시물 수집입니다. 검색어는 고유명사 중심으로 100자 이하로 쓰고 개인 정보와 지갑 주소는 넣지 마세요.'
const reviewPrompt =
  '팀이 만든 결과를 검수하세요. JSON 객체 하나로만 답하세요. 형식은 {"verdict":"pass 또는 rework","target":"다시 작성할 팀원 이름","note":"이유 한 문장"} 입니다. 요청에서 빠진 항목, 근거 없는 수치나 단정, 앞뒤가 맞지 않는 내용이 있을 때만 rework를 고르고 그 밖에는 pass를 고르세요.'

const say = (flow: Flow, line: string) => [...flow.log, clip(line, 300)].slice(-30)
const nameOf = (people: Staff[], id: string) => people.find((p) => p.id === id)?.name ?? '팀원'
const record = (flow: Flow, people: Staff[], only?: (s: FlowStep) => boolean) =>
  flow.steps
    .filter((s) => s.status === '완료' && s.output && (!only || only(s)))
    .map((s) => nameOf(people, s.ownerId) + ' · ' + s.task + '\n' + clip(s.output!, 2600))
    .join('\n\n')

async function plan(flow: Flow, lead: Staff, ports: Ports): Promise<Flow> {
  const team = ports.live ? ports.people.filter((p) => p.tools.includes(64)) : ports.people
  if (!team.some((p) => p.id === lead.id)) throw Error(lead.name + '에게 SN64 사용 권한이 필요합니다.')
  let steps: FlowStep[] | null = null
  let by = '역할 기준 배정'
  if (ports.live) {
    const roster = team
      .map((p) => {
        const tools = [ports.can(p, 22) ? 'web' : '', ports.can(p, 13) ? 'x' : ''].filter(Boolean)
        return p.name + ' · ' + p.role + ' · ' + p.skill + ' · 도구 ' + (tools.join(', ') || '없음')
      })
      .join('\n')
    const reply = await ports.talk(lead, planPrompt, '팀원\n' + roster + '\n\n요청\n' + flow.request)
    steps = parsePlan(reply.text, team, flow.request)
    by = steps ? reply.mode : '역할 기준 배정 · 계획 응답을 해석하지 못함'
  }
  steps ??= planByRules(flow.request, team, lead.id)
  return {
    ...flow,
    phase: 'work',
    steps,
    planBy: clip(by, 90),
    log: say(flow, lead.name + ' · 업무를 ' + steps.length + '단계로 나눔 · ' + by),
  }
}

async function work(flow: Flow, lead: Staff, ports: Ports): Promise<Flow> {
  const at = flow.steps.findIndex((s) => s.status !== '완료')
  if (at < 0) return { ...flow, phase: 'review' }
  const step = flow.steps[at]
  const owner = ports.people.find((p) => p.id === step.ownerId) ?? lead
  const last = at === flow.steps.length - 1
  const earlier = record(flow, ports.people, (s) => s.id !== step.id)
  let sources: { lines: string[]; proof: string[] } = { lines: [], proof: [] }
  let missing = ''
  if (step.tool && ports.can(owner, step.tool)) {
    try {
      sources = await ports.lookup(step.tool, step.query || keywords(flow.request))
      if (!sources.lines.length) missing = 'SN' + step.tool + ' · 조회 결과 없음'
    } catch (e) {
      missing = 'SN' + step.tool + ' · 조회 실패 · ' + (e instanceof Error ? e.message : '원인 미상')
    }
  }
  const context = [
    '전체 요청\n' + flow.request,
    earlier ? '앞 단계 결과\n' + earlier.slice(-7800) : '',
    sources.lines.length ? '조회한 공개 자료\n' + sources.lines.join('\n').slice(0, 3500) : '',
  ]
    .filter(Boolean)
    .join('\n\n')
  const prompt = ports.live
    ? '팀 업무의 한 단계를 맡았습니다. 맡은 일은 「' +
      step.task +
      '」입니다. ' +
      (step.note
        ? '검수 의견을 반영해 다시 작성하세요. 검수 의견은 「' + step.note + '」입니다. '
        : '') +
      (last
        ? '앞 단계 결과를 모아 요청에 직접 답하는 최종 결과물을 작성하세요. 새 사실을 더하지 말고 확인되지 않은 항목은 따로 표시하세요. '
        : '앞 단계 내용을 반복하지 말고 맡은 일의 결과만 작성하세요. ') +
      (sources.lines.length
        ? '조회한 공개 자료에서 확인한 사실에는 [번호]로 근거를 표시하세요.'
        : missing
          ? '자료를 조회하지 못했습니다. 확인되지 않은 내용은 추정이라고 밝히세요.'
          : '')
    : // Demo scripts answer by role for a step and by request for the closing result.
      last
      ? flow.request
      : step.task
  const reply = await ports.talk(owner, prompt, context)
  let text = reply.text.trim()
  // Demo replies come from fixed role scripts. Drop their echo of the prompt, and
  // let the closing step list what each person produced.
  if (!ports.live) text = text.replace(/^「[^\n]*」\n/, '')
  if (!ports.live && last) {
    const lines = flow.steps
      .filter((s) => s.id !== step.id && s.status === '완료')
      .map((s) => nameOf(ports.people, s.ownerId) + ' · ' + clip(headline(s.output), 140))
    if (lines.length) text += '\n\n단계별 요약\n' + lines.join('\n')
  }
  const steps = flow.steps.map((s, i): FlowStep =>
    i === at
      ? {
          ...s,
          ownerId: owner.id,
          status: '완료',
          output: clip(text, 3400),
          mode: clip(reply.mode, 90),
          proof: [missing, ...sources.proof, ...(reply.proof ?? [])]
            .filter(Boolean)
            .map((v) => clip(v, 1600))
            .slice(0, 10),
          tries: s.tries + 1,
        }
      : s,
  )
  return {
    ...flow,
    steps,
    phase: steps.every((s) => s.status === '완료') ? 'review' : 'work',
    log: say(flow, owner.name + ' · ' + step.task + (step.tries ? ' · 다시 작성' : ' · 완료')),
  }
}

async function review(flow: Flow, lead: Staff, ports: Ports): Promise<Flow> {
  const count = flow.steps.length
  if (!ports.live) {
    const note =
      '계획한 ' +
      count +
      '단계가 모두 끝났습니다.' +
      (flow.steps.some((s) => s.tool) ? ' 체험 모드에서는 외부 자료를 조회하지 않았습니다.' : '')
    return {
      ...flow,
      phase: 'done',
      reviews: flow.reviews + 1,
      review: { verdict: '통과', note, mode: '체험' },
      log: say(flow, lead.name + ' · 검수 · 통과'),
    }
  }
  const reply = await ports.talk(
    lead,
    reviewPrompt,
    ('전체 요청\n' + flow.request + '\n\n단계별 결과\n' + record(flow, ports.people)).slice(0, 13000),
  )
  const v = parseReview(reply.text, flow.steps, ports.people)
  const mode = clip(reply.mode, 90)
  if (!v)
    return {
      ...flow,
      phase: 'done',
      reviews: flow.reviews + 1,
      review: {
        verdict: '통과',
        note: '검수 응답을 해석하지 못했습니다. 결재 전에 직접 확인해 주세요.',
        mode,
      },
      log: say(flow, lead.name + ' · 검수 응답 해석 실패'),
    }
  const target = v.target
  // One rework round. A second objection goes to the human reviewer with the note attached.
  if (v.rework && target && flow.reviews < 1) {
    const final = flow.steps.at(-1)!
    return {
      ...flow,
      phase: 'work',
      reviews: flow.reviews + 1,
      review: { verdict: '재작업', note: v.note, target: target.ownerId, mode },
      steps: flow.steps.map((s): FlowStep =>
        s.id === target.id
          ? { ...s, status: '재작업', note: v.note }
          : s.id === final.id
            ? { ...s, status: '재작업', note: '앞 단계가 수정되었습니다. 최종 결과물에 반영하세요.' }
            : s,
      ),
      log: say(
        flow,
        lead.name + ' · 검수 · ' + nameOf(ports.people, target.ownerId) + '에게 재작업 요청',
      ),
    }
  }
  return {
    ...flow,
    phase: 'done',
    reviews: flow.reviews + 1,
    review: { verdict: v.rework ? '재작업' : '통과', note: v.note, target: target?.ownerId, mode },
    log: say(flow, lead.name + ' · 검수 · ' + (v.rework ? '의견 남김' : '통과')),
  }
}

// Performs exactly one unit of work and returns the next state. The caller saves
// after every call, so a stopped run continues from the same unit.
export async function advance(flow: Flow, ports: Ports): Promise<Flow> {
  const lead = ports.people.find((p) => p.id === flow.leadId)
  if (!lead) throw Error('총괄 담당자를 찾을 수 없습니다. 팀 구성을 확인해 주세요.')
  const next = { ...flow, error: undefined }
  if (flow.phase === 'plan') return plan(next, lead, ports)
  if (flow.phase === 'work') return work(next, lead, ports)
  if (flow.phase === 'review') return review(next, lead, ports)
  return next
}

// A reply that stopped at the provider's length limit. The reviewer must be told.
export const cut = (s: FlowStep) => !!s.mode?.includes('잘림')
export function progress(flow: Flow) {
  return { done: flow.steps.filter((s) => s.status === '완료').length, total: flow.steps.length }
}

// The job is what the rest of the office reads: lists, previews, review and export.
export function flowJob(
  flow: Flow,
  people: Staff[],
  base: { id: string; date: string; mode: string; title?: string; revision?: string[] },
): Job {
  const owners = [...new Set([flow.leadId, ...flow.steps.map((s) => s.ownerId)])]
  const { done, total } = progress(flow)
  const final = flow.steps.at(-1)
  const finished = flow.phase === 'done' && !!final?.output
  const trail = flow.steps
    .map((s, i) => {
      const head =
        i +
        1 +
        '. ' +
        nameOf(people, s.ownerId) +
        ' · ' +
        s.task +
        (s.tries > 1 ? ' · 다시 작성' : '') +
        (cut(s) ? ' · 길이 한도로 잘림' : '')
      if (s.status !== '완료' || !s.output)
        return head + '\n' + (s.status === '재작업' ? '다시 작성 대기' : '대기')
      return head + '\n' + (finished && s.id === final?.id ? '최종 결과물은 위와 같습니다.' : s.output)
    })
    .join('\n\n')
  const body = finished
    ? [
        final!.output,
        cut(final!) ? '결과물이 길이 한도에서 중단되었습니다. 이어서 요청해 주세요.' : '',
        flow.review?.verdict === '재작업' ? '검수 메모 · ' + flow.review.note : '',
        '─ 진행 기록 ─\n' +
          trail +
          (flow.review
            ? '\n\n검수 · ' +
              nameOf(people, flow.leadId) +
              ' · ' +
              (flow.review.verdict === '통과' ? '통과' : '의견 남김') +
              (flow.review.note ? ' · ' + flow.review.note : '')
            : ''),
      ]
        .filter(Boolean)
        .join('\n\n')
    : '팀 업무 ' +
      (total ? '진행 중 · ' + done + ' / ' + total + '단계 완료' : '계획 대기') +
      (trail ? '\n\n' + trail : '')
  return {
    id: base.id,
    date: base.date,
    title: clip(base.title || flow.request.split('\n')[0], 160),
    by: clip(owners.map((id) => nameOf(people, id)).join(', '), 250),
    stage: finished ? '검토 대기' : '진행 중',
    body: clip(body, 32000),
    proof: [
      ...flow.log.slice(-8),
      ...flow.steps.flatMap((s) =>
        (s.proof ?? []).map((v) => nameOf(people, s.ownerId) + ' / ' + (s.mode ?? '') + ' ' + v),
      ),
    ]
      .map((v) => clip(v, 4200))
      .slice(0, 32),
    mode: base.mode,
    revision: base.revision ?? [],
    ownerId: flow.leadId,
    participants: owners.slice(0, 10),
    flow,
  }
}
