// Team run. A lead splits one request into steps, staff handle them in turn and
// the lead reviews the result before a person approves it. This file has no
// browser or provider access. Everything outside arrives through Ports, so the
// same logic can run in a page today and on a server later.
import type { Job, Staff } from './studio'
import { chainDraft, finalDraft, stepDraft, type Lens } from './demoDraft.ts'

export type FlowStep = {
  id: string
  ownerId: string
  task: string
  tool?: 13 | 19 | 22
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
  // Language of the text this run writes. Korean when absent.
  lang?: 'en'
}
export type Reply = { text: string; mode: string; proof?: string[] }
export type Ports = {
  live: boolean
  people: Staff[]
  talk: (staff: Staff, prompt: string, context: string) => Promise<Reply>
  // Returns numbered source lines for the prompt and the evidence to keep.
  lookup: (net: 13 | 19 | 22, query: string) => Promise<{ lines: string[]; proof: string[] }>
  // Permission of the staff member and a configured provider. False in demo, except for SN19:
  // its public RPC needs no key, so a teammate who holds it can read the chain in any mode.
  can: (staff: Staff, net: number) => boolean
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
type Tongue = { lang?: 'en' }
const pick = (flow: Tongue) => (ko: string, en: string) => (flow.lang === 'en' ? en : ko)
const scrub = (s: string) =>
  s
    .replace(/0x[a-f0-9]{40,}/gi, ' ')
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, ' ')
    .replace(/@\w+/g, ' ')
    .replace(/(?:\+?82[-. ]?|0)1[016789][-. ]?\d{3,4}[-. ]?\d{4}/g, ' ')
// Search providers receive keywords only, never an address, handle or phone number.
export const keywords = (s: string) => scrub(s.split('\n')[0]).replace(/\s+/g, ' ').trim().slice(0, 100)
// Scripted demo replies end with the approved team rule. A demo run keeps that line.
const ruleOf = (s = '') => s.match(/\n\n(?:팀 기준|Team rule) · ([\s\S]+)$/)?.[1]

// Checked in this order, so an on-chain analyst is not read as a general researcher.
// Each pattern covers the Korean and the English role and request words.
const kinds: {
  key: Lens
  who: RegExp
  when: RegExp
  task: [string, string]
  order: number
  tool?: 13 | 19 | 22
}[] = [
  {
    key: 'chain',
    who: /온체인|토큰|리스크|on-?chain|token|risk/i,
    when: /지급|정산|보상|거래|온체인|USDC|토큰|위험|리스크|송금|payout|payment|paid|settle|reward|transaction|on-?chain|token|risk|transfer|0x[a-f0-9]{64}/i,
    task: ['지급과 거래 기록의 확인 기준을 정리', 'Set the criteria for checking payouts and transfers'],
    order: 3,
  },
  {
    key: 'community',
    who: /커뮤니티|뉴스|community|news/i,
    when: /공지|문의|커뮤니티|고객|FAQ|반응|참여자|안내|응대|announce|notice|question|community|customer|reaction|participant|support|repl/i,
    task: ['예상 문의와 안내 문구를 정리', 'Draft the expected questions and reply wording'],
    order: 2,
    tool: 13,
  },
  {
    key: 'records',
    who: /기록|비서|records|assistant/i,
    when: /기록|회의|인계|일정|보관|문서|record|meeting|minutes|handoff|schedule|archive|document/i,
    task: ['결정 사항과 인계 문서를 정리', 'Write up the decisions and the handoff document'],
    order: 6,
  },
  {
    key: 'research',
    who: /리서|조사|분석|심사역|딜소싱|매크로|전략|research|analyst|associate|sourcing|macro|strategy/i,
    when: /조사|리서치|비교|경쟁|시장|출처|동향|분석|자료|사례|research|compar|competitor|market|source|trend|analy|evidence|data/i,
    task: ['관련 자료와 근거를 조사해 정리', 'Research the sources and evidence'],
    order: 1,
    tool: 22,
  },
  {
    key: 'planner',
    who: /기획|planner/i,
    when: /기획|요구사항|인터뷰|기능|제품|로드맵|requirement|interview|feature|product|roadmap/i,
    task: ['요구사항과 우선순위를 정리', 'Organise the requirements and priorities'],
    order: 4,
  },
  {
    key: 'developer',
    who: /개발|기술|developer|technical/i,
    when: /개발|구현|기술|버그|API|성능|보안|develop|implement|technical|bug|performance|security/i,
    task: ['기술 타당성과 구현 위험을 검토', 'Review technical feasibility and implementation risk'],
    order: 5,
  },
  {
    key: 'designer',
    who: /디자이너|designer/i,
    when: /디자인|화면|UX|UI|사용성|design|screen|usability/i,
    task: ['화면 구성과 사용 흐름을 제안', 'Propose the screen layout and user flow'],
    order: 5,
  },
  {
    key: 'marketing',
    who: /마케터|마케팅|marketer|marketing/i,
    when: /마케팅|캠페인|홍보|출시|채널|메시지|marketing|campaign|promot|launch|channel|message/i,
    task: ['대상 고객과 전달 메시지를 정리', 'Define the target customer and the message'],
    order: 4,
  },
]
const kindOf = (p: Staff) => kinds.find((k) => k.who.test(p.role))

export function newFlow(request: string, leadId: string, lang?: 'en'): Flow {
  const flow: Flow = {
    request: clip(request.trim(), 1400),
    leadId,
    phase: 'plan',
    steps: [],
    reviews: 0,
    log: [],
  }
  return lang === 'en' ? { ...flow, lang } : flow
}

// Transaction hashes named in a request, at most three.
export const hashesIn = (s: string) =>
  [...new Set(s.toLowerCase().match(/0x[a-f0-9]{64}(?![a-f0-9])/g) ?? [])].slice(0, 3)
// When the request names a transaction, the on-chain teammate reads it on Base instead of only
// describing what to check. This holds for a rule plan and for a model plan.
export function withChain(steps: FlowStep[], request: string, people: Staff[], lang?: 'en'): FlowStep[] {
  const hashes = hashesIn(request)
  if (!hashes.length) return steps
  const at = steps.findIndex((s) => {
    const p = people.find((x) => x.id === s.ownerId)
    return !s.tool && !!p && p.tools.includes(19) && kindOf(p)?.key === 'chain'
  })
  if (at < 0) return steps
  return steps.map((s, i) =>
    i === at
      ? {
          ...s,
          task: pick({ lang })(
            '요청에 적힌 거래의 전송 기록을 Base에서 확인',
            'Read the transfers of the named transactions on Base',
          ),
          tool: 19,
          query: hashes.join(' '),
        }
      : s,
  )
}

// Deterministic plan. Used in demo mode and whenever a model plan cannot be trusted.
export function planByRules(request: string, people: Staff[], leadId: string, lang?: 'en'): FlowStep[] {
  const t = pick({ lang })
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
      task: kind
        ? t(...kind.task)
        : t(
            clip(p.skill || p.role, 60) + ' 관점에서 검토',
            'Review from the side of ' + clip(p.skill || p.role, 60),
          ),
      tool: kind?.tool && p.tools.includes(kind.tool) ? kind.tool : undefined,
      query: kind?.tool && p.tools.includes(kind.tool) ? keywords(request) : undefined,
      status: '대기',
      tries: 0,
    }))
  if (!steps.length && lead)
    steps.push({
      id: '',
      ownerId: lead.id,
      task: t('요청을 분석해 핵심 내용을 정리', 'Analyse the request and list the key points'),
      status: '대기',
      tries: 0,
    })
  if (lead)
    steps.push({
      id: '',
      ownerId: lead.id,
      task: t(
        '앞 단계 결과를 모아 요청에 답하는 결과물을 작성',
        'Combine the earlier results into the deliverable',
      ),
      status: '대기',
      tries: 0,
    })
  // What was read on the chain comes first, so the later steps can build on it.
  return withChain(steps, request, people, lang)
    .sort((a, b) => Number(b.tool === 19) - Number(a.tool === 19))
    .map((s, i) => ({ ...s, id: 's' + (i + 1) }))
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

const planPrompt = (flow: Tongue) =>
  pick(flow)(
    '아래 요청을 팀이 처리할 단계로 나누세요. JSON 객체 하나로만 답하세요. 형식은 {"steps":[{"owner":"이름","task":"할 일 한 문장","tool":"web 또는 x 또는 none","query":"검색어"}]} 입니다. 2~4단계로 나누고 owner에는 참고 자료의 팀원 이름만 쓰세요. 한 사람은 최대 두 번 맡습니다. 마지막 단계는 앞 단계 결과를 모아 결과물을 작성하는 일입니다. tool은 그 팀원이 가진 도구만 고르세요. web은 공개 웹 문서 검색, x는 X 게시물 수집입니다. 검색어는 고유명사 중심으로 100자 이하로 쓰고 개인 정보와 지갑 주소는 넣지 마세요.',
    'Split the request below into steps for the team. Answer with one JSON object only, in the form {"steps":[{"owner":"name","task":"one sentence","tool":"web or x or none","query":"search keywords"}]}. Use 2 to 4 steps. owner must be a teammate name from the reference material, and one person takes at most two steps. The last step combines the earlier results into the deliverable. Choose only a tool that teammate holds: web searches public web documents and x collects X posts. Keep the keywords under 100 characters, built around proper nouns, with no personal data or wallet addresses.',
  )
const reviewPrompt = (flow: Tongue) =>
  pick(flow)(
    '팀이 만든 결과를 검수하세요. JSON 객체 하나로만 답하세요. 형식은 {"verdict":"pass 또는 rework","target":"다시 작성할 팀원 이름","note":"이유 한 문장"} 입니다. 요청에서 빠진 항목, 근거 없는 수치나 단정, 앞뒤가 맞지 않는 내용이 있을 때만 rework를 고르고 그 밖에는 pass를 고르세요.',
    'Review what the team produced. Answer with one JSON object only, in the form {"verdict":"pass or rework","target":"name of the teammate who should rewrite","note":"one sentence with the reason"}. Choose rework only when something the request asked for is missing, a figure or claim has no support, or parts contradict each other. Otherwise choose pass.',
  )

const say = (flow: Flow, line: string) => [...flow.log, clip(line, 300)].slice(-30)
const nameOf = (people: Staff[], id: string, flow: Tongue = {}) =>
  people.find((p) => p.id === id)?.name ?? pick(flow)('팀원', 'Teammate')
const record = (flow: Flow, people: Staff[], only?: (s: FlowStep) => boolean) =>
  flow.steps
    .filter((s) => s.status === '완료' && s.output && (!only || only(s)))
    .map((s) => nameOf(people, s.ownerId) + ' · ' + s.task + '\n' + clip(s.output!, 2600))
    .join('\n\n')

async function plan(flow: Flow, lead: Staff, ports: Ports): Promise<Flow> {
  const team = ports.live ? ports.people.filter((p) => p.tools.includes(64)) : ports.people
  const t = pick(flow)
  if (!team.some((p) => p.id === lead.id))
    throw Error(
      t(lead.name + '에게 SN64 사용 권한이 필요합니다.', lead.name + ' needs SN64 permission.'),
    )
  let steps: FlowStep[] | null = null
  let by = t('역할 기준 배정', 'Assigned by role')
  if (ports.live) {
    const roster = team
      .map((p) => {
        const tools = [ports.can(p, 22) ? 'web' : '', ports.can(p, 13) ? 'x' : ''].filter(Boolean)
        return (
          p.name +
          ' · ' +
          p.role +
          ' · ' +
          p.skill +
          t(' · 도구 ', ' · tools ') +
          (tools.join(', ') || t('없음', 'none'))
        )
      })
      .join('\n')
    const reply = await ports.talk(
      lead,
      planPrompt(flow),
      t('팀원\n', 'Team\n') + roster + t('\n\n요청\n', '\n\nRequest\n') + flow.request,
    )
    steps = parsePlan(reply.text, team, flow.request)
    steps &&= withChain(steps, flow.request, team, flow.lang)
    by = steps
      ? reply.mode
      : t(
          '역할 기준 배정 · 계획 응답을 해석하지 못함',
          'Assigned by role · the plan reply could not be read',
        )
  }
  steps ??= planByRules(flow.request, team, lead.id, flow.lang)
  return {
    ...flow,
    phase: 'work',
    steps,
    planBy: clip(by, 90),
    log: say(
      flow,
      t(
        lead.name + ' · 업무를 ' + steps.length + '단계로 나눔 · ' + by,
        lead.name + ' · split the work into ' + steps.length + ' steps · ' + by,
      ),
    ),
  }
}

async function work(flow: Flow, lead: Staff, ports: Ports): Promise<Flow> {
  const at = flow.steps.findIndex((s) => s.status !== '완료')
  if (at < 0) return { ...flow, phase: 'review' }
  const step = flow.steps[at]
  const t = pick(flow)
  const owner = ports.people.find((p) => p.id === step.ownerId) ?? lead
  const last = at === flow.steps.length - 1
  const earlier = record(flow, ports.people, (s) => s.id !== step.id)
  let sources: { lines: string[]; proof: string[] } = { lines: [], proof: [] }
  let missing = ''
  if (step.tool && ports.can(owner, step.tool)) {
    try {
      sources = await ports.lookup(step.tool, step.query || keywords(flow.request))
      if (!sources.lines.length) missing = 'SN' + step.tool + t(' · 조회 결과 없음', ' · no results')
    } catch (e) {
      missing =
        'SN' +
        step.tool +
        t(' · 조회 실패 · ', ' · lookup failed · ') +
        (e instanceof Error ? e.message : t('원인 미상', 'unknown cause'))
    }
  }
  const context = [
    t('전체 요청\n', 'Full request\n') + flow.request,
    earlier ? t('앞 단계 결과\n', 'Earlier results\n') + earlier.slice(-7800) : '',
    sources.lines.length
      ? t('조회한 공개 자료\n', 'Public sources found\n') + sources.lines.join('\n').slice(0, 3500)
      : '',
  ]
    .filter(Boolean)
    .join('\n\n')
  const prompt = !ports.live
    ? // Demo scripts answer by role for a step and by request for the closing result.
      last
      ? flow.request
      : step.task
    : t(
        '팀 업무의 한 단계를 맡았습니다. 맡은 일은 「' +
          step.task +
          '」입니다. ' +
          (step.note
            ? '검수 의견을 반영해 다시 작성하세요. 검수 의견은 「' + step.note + '」입니다. '
            : '') +
          (last
            ? '앞 단계 결과를 모아 요청에 직접 답하는 최종 결과물을 작성하세요. 새 사실을 더하지 말고 확인되지 않은 항목은 따로 표시하세요. 앞 단계의 근거 번호 [번호]는 그대로 옮겨 적으세요. '
            : '앞 단계 내용을 반복하지 말고 맡은 일의 결과만 작성하세요. ') +
          (sources.lines.length
            ? '조회한 공개 자료에서 확인한 사실에는 [번호]로 근거를 표시하세요.'
            : missing
              ? '자료를 조회하지 못했습니다. 확인되지 않은 내용은 추정이라고 밝히세요.'
              : ''),
        'You have one step of a team task. Your step is "' +
          step.task +
          '". ' +
          (step.note ? 'Rewrite it to address the review comment: "' + step.note + '". ' : '') +
          (last
            ? 'Combine the earlier results into the final deliverable that answers the request directly. Add no new facts and list unverified items separately. Carry over the source numbers [number] of the earlier steps. '
            : 'Do not repeat the earlier steps. Write only the result of your step. ') +
          (sources.lines.length
            ? 'Mark each fact confirmed in the public sources with its [number].'
            : missing
              ? 'No source could be read. State clearly where something is an assumption.'
              : ''),
      )
  const reply = await ports.talk(owner, prompt, context)
  let text = reply.text.trim()
  // Demo replies are fixed role scripts that do not know the request. The run still asks
  // for one, for its pacing, mode and team rule, and shows a draft built from the request.
  if (!ports.live) {
    const done = flow.steps.filter((s) => s.id !== step.id && s.status === '완료')
    const rule = ruleOf(text) ?? done.map((s) => ruleOf(s.output)).find(Boolean)
    text = last
      ? finalDraft({
          request: flow.request,
          lang: flow.lang,
          lead: owner.name,
          parts: done.map((s) => ({
            name: nameOf(ports.people, s.ownerId, flow),
            task: s.task,
            output: s.output ?? '',
          })),
          unread: flow.steps.some((s) => s.tool && s.tool !== 19),
          facts: flow.steps
            .filter((s) => s.tool === 19 && s.id !== step.id)
            .flatMap((s) => (s.output ?? '').split('\n').filter((line) => /^\[\d+\] /.test(line))),
          rule,
        })
      : sources.lines.length
        ? // A chain read is real in demo mode too, so its result is shown as read.
          chainDraft({ lang: flow.lang, lines: sources.lines, rule })
        : stepDraft({
          request: flow.request,
          lang: flow.lang,
          // The rule plan names the task by role, so the task tells which part this step covers.
          lens: kinds.find((k) => k.task.includes(step.task))?.key,
          task: step.task,
          skill: owner.skill,
          tool: step.tool,
          query: step.query,
          rule,
        })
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
    log: say(
      flow,
      owner.name +
        ' · ' +
        step.task +
        (step.tries ? t(' · 다시 작성', ' · rewritten') : t(' · 완료', ' · done')),
    ),
  }
}

async function review(flow: Flow, lead: Staff, ports: Ports): Promise<Flow> {
  const count = flow.steps.length
  const t = pick(flow)
  if (!ports.live) {
    const chainRead = flow.steps.some(
      (s) => s.tool === 19 && s.proof?.some((p) => p.startsWith('SN19 · Blockmachine')),
    )
    const note =
      t('계획한 ' + count + '단계가 모두 끝났습니다.', 'All ' + count + ' planned steps are finished.') +
      (chainRead
        ? t(
            ' 거래 기록은 SN19 공개 RPC로 실제 조회했습니다.',
            ' The transaction records were read for real through the public SN19 RPC.',
          )
        : '') +
      (flow.steps.some((s) => s.tool && s.tool !== 19)
        ? chainRead
          ? t(
              ' 체험 모드에서는 그 밖의 외부 자료를 조회하지 않았습니다.',
              ' Demo mode did not read any other outside source.',
            )
          : t(
              ' 체험 모드에서는 외부 자료를 조회하지 않았습니다.',
              ' Demo mode did not read any outside source.',
            )
        : '')
    return {
      ...flow,
      phase: 'done',
      reviews: flow.reviews + 1,
      review: { verdict: '통과', note, mode: '체험' },
      log: say(flow, lead.name + t(' · 검수 · 통과', ' · review · passed')),
    }
  }
  const reply = await ports.talk(
    lead,
    reviewPrompt(flow),
    (
      t('전체 요청\n', 'Full request\n') +
      flow.request +
      t('\n\n단계별 결과\n', '\n\nResults by step\n') +
      record(flow, ports.people)
    ).slice(0, 13000),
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
        note: t(
          '검수 응답을 해석하지 못했습니다. 결재 전에 직접 확인해 주세요.',
          'The review reply could not be read. Check the result yourself before approving.',
        ),
        mode,
      },
      log: say(flow, lead.name + t(' · 검수 응답 해석 실패', ' · the review reply could not be read')),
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
            ? {
                ...s,
                status: '재작업',
                note: t(
                  '앞 단계가 수정되었습니다. 최종 결과물에 반영하세요.',
                  'An earlier step changed. Reflect it in the final result.',
                ),
              }
            : s,
      ),
      log: say(
        flow,
        t(
          lead.name + ' · 검수 · ' + nameOf(ports.people, target.ownerId) + '에게 재작업 요청',
          lead.name + ' · review · rework requested from ' + nameOf(ports.people, target.ownerId, flow),
        ),
      ),
    }
  }
  return {
    ...flow,
    phase: 'done',
    reviews: flow.reviews + 1,
    review: { verdict: v.rework ? '재작업' : '통과', note: v.note, target: target?.ownerId, mode },
    log: say(
      flow,
      lead.name +
        (v.rework
          ? t(' · 검수 · 의견 남김', ' · review · comment left')
          : t(' · 검수 · 통과', ' · review · passed')),
    ),
  }
}

// Performs exactly one unit of work and returns the next state. The caller saves
// after every call, so a stopped run continues from the same unit.
export async function advance(flow: Flow, ports: Ports): Promise<Flow> {
  const lead = ports.people.find((p) => p.id === flow.leadId)
  if (!lead)
    throw Error(
      pick(flow)(
        '총괄 담당자를 찾을 수 없습니다. 팀 구성을 확인해 주세요.',
        'The lead could not be found. Check the team.',
      ),
    )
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
  const t = pick(flow)
  const who = (id: string) => nameOf(people, id, flow)
  const { done, total } = progress(flow)
  const final = flow.steps.at(-1)
  const finished = flow.phase === 'done' && !!final?.output
  const trail = flow.steps
    .map((s, i) => {
      const head =
        i +
        1 +
        '. ' +
        who(s.ownerId) +
        ' · ' +
        s.task +
        (s.tries > 1 ? t(' · 다시 작성', ' · rewritten') : '') +
        (cut(s) ? t(' · 길이 한도로 잘림', ' · cut at the length limit') : '')
      if (s.status !== '완료' || !s.output)
        return (
          head +
          '\n' +
          (s.status === '재작업' ? t('다시 작성 대기', 'waiting for a rewrite') : t('대기', 'waiting'))
        )
      return (
        head +
        '\n' +
        (finished && s.id === final?.id
          ? t('최종 결과물은 위와 같습니다.', 'The final result is shown above.')
          : s.output)
      )
    })
    .join('\n\n')
  const body = finished
    ? [
        final!.output,
        cut(final!)
          ? t(
              '결과물이 길이 한도에서 중단되었습니다. 이어서 요청해 주세요.',
              'The result stopped at the length limit. Ask for the rest.',
            )
          : '',
        flow.review?.verdict === '재작업' ? t('검수 메모 · ', 'Review note · ') + flow.review.note : '',
        t('─ 진행 기록 ─\n', '─ Progress record ─\n') +
          trail +
          (flow.review
            ? t('\n\n검수 · ', '\n\nReview · ') +
              who(flow.leadId) +
              ' · ' +
              (flow.review.verdict === '통과' ? t('통과', 'passed') : t('의견 남김', 'comment left')) +
              (flow.review.note ? ' · ' + flow.review.note : '')
            : ''),
      ]
        .filter(Boolean)
        .join('\n\n')
    : (total
        ? t(
            '팀 업무 진행 중 · ' + done + ' / ' + total + '단계 완료',
            'Team task in progress · ' + done + ' / ' + total + ' steps done',
          )
        : t('팀 업무 계획 대기', 'Team task waiting for the plan')) + (trail ? '\n\n' + trail : '')
  // Stored mode labels stay Korean. An English record shows them in English.
  const shown = (mode = '') =>
    flow.lang === 'en'
      ? mode
          .replace('길이 한도로 잘림', 'cut at the length limit')
          .replace('체험', 'Demo')
          .replace('토큰', 'tokens')
      : mode
  return {
    id: base.id,
    date: base.date,
    title: clip(base.title || flow.request.split('\n')[0], 160),
    by: clip(owners.map(who).join(', '), 250),
    stage: finished ? '검토 대기' : '진행 중',
    body: clip(body, 32000),
    proof: [
      ...flow.log.slice(-8),
      ...flow.steps.flatMap((s) =>
        (s.proof ?? []).map((v) => who(s.ownerId) + ' / ' + shown(s.mode) + ' ' + v),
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
