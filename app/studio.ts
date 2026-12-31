import type { Flow } from './flow'
import { demoReplyEn, namesEn, skillsEn, templatesEn } from './english.ts'
export type Lang = 'ko' | 'en'
export const colors = [
  '#af8aff',
  '#ff9670',
  '#50cabc',
  '#64bafa',
  '#ff88bc',
  '#f7c762',
  '#9caafc',
  '#88ce70',
  '#ef7358',
  '#d0cced',
]
export const nets = [13, 22, 19, 64, 75] as const
export const catalog = [
  ['Data Universe', '커뮤니티 반응 수집', 'MACROCOSMOS_API_KEY'],
  ['Desearch', '웹 문서와 캠페인 조건 검색', 'DESEARCH_API_KEY'],
  ['Blockmachine', 'Base USDC 지급 내역 확인', '공개 RPC · 키 없이 조회 가능'],
  ['Chutes', 'AI 대화, 보고서 작성', 'CHUTES_API_KEY, CHUTES_MODEL'],
  ['Hippius', '승인본 저장과 다시 불러오기', 'HIPPIUS_ACCESS_KEY, HIPPIUS_SECRET_KEY, HIPPIUS_BUCKET'],
]
export const templates = [
  {
    title: '마케팅 에이전시',
    desc: '커뮤니티와 캠페인 운영',
    roles: ['마케팅 팀장', '리서처', '커뮤니티 매니저', '온체인 분석가', '기록 관리자'],
  },
  {
    title: '스타트업',
    desc: '제품 기획부터 고객 확보까지',
    roles: ['운영 총괄', '제품 기획자', '개발자', '마케터', '디자이너'],
  },
  {
    title: '크립토 리서치',
    desc: '시장 분석과 리스크 검토',
    roles: [
      '리서치 팀장',
      '매크로 분석가',
      '뉴스 에디터',
      '온체인 분석가',
      '리스크 매니저',
      '전략 분석가',
    ],
  },
  {
    title: '크립토 VC',
    desc: '딜 발굴과 투자 검토',
    roles: ['파트너', '심사역', '딜소싱 매니저', '토큰 분석가', '기술 심사역', '시장 조사원'],
  },
  { title: '1인 기업', desc: '일정과 운영을 돕는 소규모 팀', roles: ['비서', '리서처', '마케터'] },
  { title: '빈 오피스', desc: '직접 한 명씩 채용하기', roles: [] },
]
export type Staff = {
  id: string
  name: string
  role: string
  voice: string
  skill: string
  color: number
  portrait?: number
  hair: number
  instructions: string
  tools: number[]
  seat: number
  limit: number
  rank?: string
  model?: string
  memo?: string
}
export type Msg = {
  who: string
  text: string
  mode: string
  speakerId?: string
  proof?: string[]
  at?: number
}
export type Run = {
  key: string
  at: string
  team: number[]
  ledger: string[]
  logIds: string[]
  official: string
  domain: string
  notes: string
  rule: string
  steps: string[]
  report: string
  restoredRule?: boolean
  terminal?: boolean
  trace?: string[]
  reportHash?: string
  allocations?: [number, number, number][]
}
export type Job = {
  id: string
  title: string
  date: string
  by: string
  stage: string
  body: string
  proof: string[]
  rule?: string
  archive?: string
  mode: string
  revision?: string[]
  ownerId?: string
  locked?: boolean
  run?: Run
  participants?: string[]
  parent?: string
  flow?: Flow
}
export type Workspace = {
  title: string
  people: Staff[]
  jobs: Job[]
  chats: Record<string, Msg[]>
  rules: string[]
  practiceRules?: string[]
  day: string
  usage: Record<string, number>
}
export const rulesFor = (db: Workspace, live: boolean) => (live ? db.rules : (db.practiceRules ?? []))
export function remember(db: Workspace, live: boolean, rule: string) {
  const field = live ? 'rules' : 'practiceRules'
  return rule.trim()
    ? {
        ...db,
        [field]: [rule.trim(), ...rulesFor(db, live).filter((r) => r !== rule.trim())].slice(0, 30),
      }
    : db
}
export const chatKey = (id: string, live: boolean) => (live ? 'live:' + id : id)
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
export function specialty(role: string) {
  const jobs: [RegExp, string][] = [
    [/마케팅 팀장|운영 총괄/, '마케팅 전략과 팀 실행 계획'],
    [/제품 기획|기획자/, '인터뷰 설계와 제품 요구사항 정리'],
    [/개발|기술 심사/, '기술 타당성, 구현 계획과 위험 검토'],
    [/디자이너/, '화면 구성과 사용자 경험 설계'],
    [/커뮤니티/, '고객 문의와 커뮤니티 운영'],
    [/기록 관리자/, '문서 관리와 인수인계'],
    [/비서/, '일정 관리와 회의 기록'],
    [/온체인/, '트랜잭션 추적과 지급 내역 대조'],
    [/토큰/, '토큰 분배와 공급 일정 검토'],
    [/리스크/, '시장 위험과 반대 시나리오'],
    [/매크로/, '거시경제 지표와 시장 동향 조사'],
    [/뉴스/, '발표 출처 대조와 뉴스 편집'],
    [/파트너/, '투자 가설 검토와 의사결정'],
    [/딜소싱/, '유망 프로젝트 발굴과 창업자 조사'],
    [/심사역/, '사업성 평가와 투자 검토 메모'],
    [/마케터/, '고객 확보와 캠페인 기획'],
    [/리서치 팀장|전략/, '연구 방향 설정과 가설 검증'],
    [/조사|리서치|리서처/, '경쟁사와 시장 조사'],
  ]
  return [...jobs, ...skillsEn].find(([p]) => p.test(role))?.[1] || role
}
export function person(role: string, i: number, key: string, lang: Lang = 'ko'): Staff {
  const specialization = /온체인|토큰|on-?chain|token/i.test(role)
    ? 19
    : /커뮤니티|뉴스|community|news/i.test(role)
      ? 13
      : /기록|비서|records|assistant/i.test(role)
        ? 75
        : /리서|조사|분석|딜소싱|research|analyst|sourcing/i.test(role)
          ? 22
          : 64
  const en = lang === 'en'
  return {
    id: key,
    name: (en ? namesEn : ['루나', '레오', '민트', '노아', '로지', '하루', '이든', '레아', '테오', '유진'])[i],
    role,
    voice: ['전략적인', '분석적인', '친근한', '꼼꼼한', '차분한'][i % 5],
    skill: specialty(role),
    color: i,
    hair: i % 6,
    portrait: i,
    rank: i === 0 ? '팀장' : '팀원',
    seat: i,
    limit: 30,
    tools: [...new Set([64, specialization])],
    instructions: '',
  }
}
export function team(idx = 0, lang: Lang = 'ko'): Workspace {
  const t = (lang === 'en' ? templatesEn : templates)[idx]
  return {
    title: t.title,
    people: t.roles.map((r, i) => person(r, i, 'p' + i, lang)),
    jobs: [],
    chats: {},
    rules: [],
    day: '',
    usage: {},
  }
}
export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })
export const date = () =>
  new Date().toLocaleString('ko-KR', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
export const demoReply = (
  s: Staff,
  q: string,
  rule: string,
  history: Msg[] = [],
  people: Staff[] = [],
  reports: Job[] = [],
  lang: Lang = 'ko',
) => {
  if (lang === 'en') return demoReplyEn(s, q, rule, history, people, reports)
  const example = q.replace(/\s+/g, ' ').slice(0, 70)
  const exampleText = (v: string) => v + (rule ? '\n\n팀 기준 · ' + rule : '')
  if (/^(고마워|감사|수고|굿|thanks?)/i.test(q))
    return '필요하면 아래에서 팀에 넘기거나 결재 요청을 눌러 주세요.'
  if (/(규칙|회사 기억|우리 원칙).*(뭐|알려|확인|정리)/.test(q))
    return rule
      ? '최근 승인된 기준입니다.\n' + rule
      : '아직 승인된 규칙이 없어요. 결재할 때 다음에 지킬 기준을 적어 주세요.'
  if (/(한 줄|더 짧게|요약해|간단히)/.test(q)) {
    const last = history
      .filter((m) => m.who !== '나')
      .at(-1)
      ?.text.split('\n')
      .find((v) => v.length > 8 && !v.startsWith('「'))
    if (last) return last.slice(0, 135)
  }
  // Answer a discrepancy before matching the broader campaign-planning intent.
  // Only cite the report when this workspace still contains that example.
  if (
    /누락|미지급|이중 지급|중복 지급|초과 지급|못 받/.test(q) &&
    /정산|지급|보상|수령|송금|전송/.test(q)
  ) {
    const report = /Orbit Days/i.test(q)
      ? reports.find(
          (j) => j.id === 'example-0' && j.mode === '예시 업무' && /Orbit Days/i.test(j.title),
        )
      : undefined
    return exampleText(
      report?.body
        ? 'Orbit Days 지급 대조 · 예시 보고서 기준\n\n' + report.body.slice(0, 1800)
        : '지급 누락 확인\n\n수령 명단과 주소별 전송 기록이 필요합니다. 지급 총액만으로는 누락 여부를 알 수 없습니다. 중복 기록을 제외하고, 수령액이 약속액보다 적은 주소부터 확인하세요. 확인 전에는 전원 지급 공지를 보류하세요.',
    )
  }
  if (/(금액|정산|지급|보상|거래내역|온체인)/.test(q) && /온체인|리스크|토큰/.test(s.role))
    return exampleText(
      '확인 순서\n1. 지급자·수령 명단과 주소별 약속액을 고정해요.\n2. 같은 거래의 같은 로그는 한 번만 셉니다. 서로 다른 로그라면 각각 더해요.\n3. 초과액을 빼고 주소별로 확인해요. 한 명이 두 번 받으면 합계가 맞아도 전원 완료 공지를 보류합니다.\n\n아래 캠페인 점검에서 예시 명단을 대조할 수 있어요.',
    )
  if (/문의|커뮤니티|고객|공지|참여자/.test(q) && /커뮤니티|비서|뉴스/.test(s.role))
    return exampleText(
      '응대 초안\n“참여해 주셔서 감사합니다. 현재 수령 기록을 확인하고 있어요. 개인 정보와 지갑 주소는 공개 댓글에 올리지 말아 주세요. 문의는 공식 비공개 채널에 남겨 주세요.”\n\n담당자가 재확인할 항목은 대상 명단, 지급 시각, 전송 기록입니다.',
    )
  if (/기록|정리|회의|전달/.test(q) && /기록|비서/.test(s.role))
    return exampleText(
      '인계 문서\n• 결정한 일과 보류한 일을 분리합니다.\n• 실행 담당자와 검토 마감은 대표가 지정합니다.\n• 자료 출처와 변경 이유를 함께 남겨요.\n\n다음 회차 규칙 후보 · 최종 공고를 기준으로 삼고, 변경 전 조건을 함께 기록한다.',
    )
  if (/준비물|체크리스트|우선순위|캠페인|파트너/.test(q) && /마케팅|마케터|기획|파트너/.test(s.role)) {
    const analyst = people.find((a) => a.id !== s.id && /온체인/.test(a.role))
    return exampleText(
      '캠페인 준비물\n• 모집 전　참여 조건과 마감일, 인당 보상 공고\n• 지급 전　주소별 약속액 명단과 전송 기록 양식\n• 공지 전　미확인 주소 목록, 문의 채널과 FAQ 초안\n\n공고 원문부터 확보해 주세요. ' +
        (analyst
          ? '명단과 전송 기록은 온체인 분석 담당자 ' + analyst.name + '에게 맡겨 주세요.'
          : '지급 전에는 명단과 전송 기록을 대조해 주세요.'),
    )
  }
  if (/(조사|출처|비교|리서치|체크리스트)/.test(q) && /리서처|분석가|심사역/.test(s.role))
    return exampleText(
      '비교표 초안\n대상　공식 공고와 최신 변경 공지\n기준　발행일, 참여 조건, 대상 인원, 지급 예정일\n주의　발표와 실제 지급을 구분하고, 출처가 없는 항목은 미확인으로 표시합니다.\n\n실제 자료를 가져오려면 실시간 모드에서 검색어를 지정해 주세요.',
    )
  if (/^(안녕|하이|hi|hello)/i.test(q))
    return (
      '안녕하세요! ' +
      s.role +
      ' ' +
      s.name +
      '입니다. ' +
      s.skill +
      ' 업무를 담당하고 있어요. 무엇을 준비할까요?'
    )
  if (/(넌 누구|자기소개|무슨 일|역할|뭐해)/.test(q))
    return (
      '저는 ' +
      s.name +
      ', ' +
      s.role +
      '입니다. ' +
      s.skill +
      ' 분야가 주 업무예요. ' +
      (s.instructions || '요청하신 업무를 팀에 전달하거나 보고서로 정리할 수 있어요.')
    )
  if (/(이전|저번|방금|앞에서|마지막).*(질문|요청|대화|업무)/.test(q) && history.length)
    return (
      '앞서 요청한 내용은 “' +
      (history.filter((m) => m.who === '나').at(-1)?.text || '기록 없음') +
      '”입니다.'
    )
  const lead = /마케팅|기획|마케터|디자/.test(s.role)
    ? '핵심 고객을 한 그룹으로 좁히고 목표를 정해요. 첫 공지는 사용자가 얻는 혜택, 해야 할 행동, 마감 순서로 구성하고 반응을 비교하겠습니다.'
    : /커뮤니티|뉴스/.test(s.role)
      ? '커뮤니티의 질문을 참여 방법·마감·보상 확인으로 분류하고 빈도가 높은 순서로 FAQ를 준비하겠습니다. 실제 반응을 분석하려면 SN13 자료가 필요해요.'
      : /온체인|토큰|리스크/.test(s.role)
        ? '먼저 기준 금액과 실제 수령 주소를 대조하겠습니다. 같은 거래를 중복 집계하지 않고, 증빙이 없는 건은 별도로 표시해야 합니다.'
        : /기록|비서/.test(s.role)
          ? '담당자·기한·검토 기준 세 항목으로 나누어 문서화하고 결재 전에는 외부로 공유하지 않겠습니다.'
          : /개발|기술/.test(s.role)
            ? '핵심 사용자 흐름을 하나로 좁혀 작은 기능부터 동작시킨 다음, 실패 조건과 복구 절차를 각각 테스트하겠습니다.'
            : '공식 자료부터 확인하고 비교 대상을 선정하겠습니다. 출처, 확인 날짜, 아직 검증하지 못한 가정을 나눠서 정리할게요.'
  return '「' + example + '」\n' + lead + (rule ? '\n\n팀 기준 · ' + rule : '')
}
export type Transfer = { key: string; to: string; amount: number }
export function reconcile(addrs: string[], expected: number | number[], logs: Transfer[]) {
  const clean = addrs.map((a) => a.trim().toLowerCase())
  const amounts = new Map<string, number>(),
    seen = new Map<string, Transfer>(),
    roster = new Set(clean)
  let extra = 0,
    conflicts = 0,
    duplicates = 0,
    invalid = 0
  for (const log of logs) {
    const l = { ...log, key: log.key.trim().toLowerCase(), to: log.to.trim().toLowerCase() }
    if (!l.key || !l.to || !Number.isSafeInteger(l.amount) || l.amount <= 0) {
      invalid++
      continue
    }
    const prev = seen.get(l.key)
    if (prev) {
      if (prev.to !== l.to || prev.amount !== l.amount) conflicts++
      else duplicates++
      continue
    }
    seen.set(l.key, l)
    if (!roster.has(l.to)) extra++
    amounts.set(l.to, (amounts.get(l.to) || 0) + l.amount)
  }
  const paid = clean.map((a) => amounts.get(a) || 0)
  const total = [...amounts.values()].reduce((a, b) => a + b, 0)
  const due = typeof expected === 'number' ? paid.map(() => expected) : expected
  const recognized = paid.reduce((sum, v, i) => sum + Math.min(due[i] || 0, v), 0)
  const ready =
    clean.length > 0 &&
    !roster.has('') &&
    roster.size === clean.length &&
    due.length === paid.length &&
    due.every((v) => Number.isSafeInteger(v) && v > 0) &&
    Number.isSafeInteger(total) &&
    Number.isSafeInteger(due.reduce((a, b) => a + b, 0))
  return {
    paid,
    total,
    recognized,
    covered: paid.filter((v, i) => v >= due[i]).length,
    exact: paid.filter((v, i) => v === due[i]).length,
    extra,
    count: seen.size,
    conflicts,
    invalid,
    duplicates,
    eligible: ready && paid.every((v, i) => v === due[i]) && !extra && !conflicts && !invalid,
  }
}
