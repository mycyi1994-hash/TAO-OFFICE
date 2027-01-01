// English demo data. It mirrors the Korean templates and scripted replies in
// studio.ts, so an English workspace starts with people, tasks and answers a
// judge can read. No runtime imports: tests load this file directly.
import type { Job, Msg, Staff } from './studio'

export const catalogEn = [
  ['Data Universe', 'Collects community reactions', 'MACROCOSMOS_API_KEY'],
  ['Desearch', 'Searches web documents and campaign terms', 'DESEARCH_API_KEY'],
  ['Blockmachine', 'Checks Base USDC payouts', 'Public RPC · works without a key'],
  ['Chutes', 'Staff conversations and report writing', 'CHUTES_API_KEY, CHUTES_MODEL'],
  [
    'Hippius',
    'Stores approved records and reads them back',
    'HIPPIUS_ACCESS_KEY, HIPPIUS_SECRET_KEY, HIPPIUS_BUCKET',
  ],
]
export const templatesEn = [
  {
    title: 'Marketing agency',
    desc: 'Community and campaign operations',
    roles: ['Marketing Lead', 'Researcher', 'Community Manager', 'On-chain Analyst', 'Records Manager'],
  },
  {
    title: 'Startup',
    desc: 'From product planning to first customers',
    roles: ['Operations Lead', 'Product Planner', 'Developer', 'Marketer', 'Designer'],
  },
  {
    title: 'Crypto research',
    desc: 'Market analysis and risk review',
    roles: [
      'Research Lead',
      'Macro Analyst',
      'News Editor',
      'On-chain Analyst',
      'Risk Manager',
      'Strategy Analyst',
    ],
  },
  {
    title: 'Crypto VC',
    desc: 'Deal sourcing and investment review',
    roles: [
      'Partner',
      'Investment Associate',
      'Deal Sourcing Manager',
      'Token Analyst',
      'Technical Reviewer',
      'Market Researcher',
    ],
  },
  {
    title: 'Solo business',
    desc: 'A small team for schedule and operations',
    roles: ['Assistant', 'Researcher', 'Marketer'],
  },
  { title: 'Empty office', desc: 'Add teammates one by one', roles: [] },
]
export const namesEn = ['Luna', 'Leo', 'Mint', 'Noah', 'Rosie', 'Haru', 'Eden', 'Leah', 'Theo', 'Eugene']
export const skillsEn: [RegExp, string][] = [
  [/marketing lead|operations lead/i, 'Marketing strategy and team execution plans'],
  [/planner/i, 'Interview design and product requirements'],
  [/developer|technical/i, 'Technical feasibility, implementation plans and risk review'],
  [/designer/i, 'Screen layout and user experience design'],
  [/community/i, 'Customer questions and community operations'],
  [/records/i, 'Document management and handoffs'],
  [/assistant/i, 'Scheduling and meeting notes'],
  [/on-?chain/i, 'Transaction tracing and payout reconciliation'],
  [/token/i, 'Token distribution and supply schedule review'],
  [/risk/i, 'Market risk and counter-scenarios'],
  [/macro/i, 'Macro indicators and market trends'],
  [/news/i, 'Source checks for announcements and news editing'],
  [/partner/i, 'Investment thesis review and decisions'],
  [/sourcing/i, 'Finding promising projects and researching founders'],
  [/associate/i, 'Business assessment and investment memos'],
  [/marketer/i, 'Customer acquisition and campaign planning'],
  [/research lead|strategy/i, 'Research direction and hypothesis testing'],
  [/research|analyst/i, 'Competitor and market research'],
]

// [title, people by index, stage, time, body]. Stage and the stored date keep their Korean form.
export const exampleRowsEn: [string, number[], Job['stage'], string, string][] = [
  [
    'Orbit Days campaign results report',
    [0, 3],
    '검토 대기',
    '오후 4:20',
    'Draft for partner review\n\nWe promised 10 USDC each to ten people. The transfers total 100 USDC, but A01 received 20 USDC and A10 has no payout record. Only 90 USDC of the promised amount is confirmed.\n\nHold the "everyone was paid" notice and have operations check the missing payout first. You can compare the sample by address in Campaign check.',
  ],
  [
    'Web3 competitor research and trend analysis',
    [1],
    '진행 중',
    '오후 3:05',
    'Scope\n\nCommunity operations tools and payout reconciliation tools are studied separately. The criteria are duplicate detection, payout evidence tracking, bilingual notices and report export.\n\nNext step\nCheck official documents and price lists, and attach the check date and source to each item.',
  ],
  [
    'Community FAQ update',
    [2],
    '검토 대기',
    '오후 1:30',
    'Q. Where can I check my reward?\nCheck the USDC transfers of your participating wallet on the Base network.\n\nQ. What if I cannot see it?\nSend a request through the official private channel. Do not post wallet addresses or personal details in public comments.',
  ],
  [
    'Weekly marketing strategy meeting minutes',
    [4, 0, 2],
    '승인 완료',
    '오전 11:00',
    'Decisions\nThe notice draft and the payout records are reviewed separately. The campaign report lists unverified items on their own.\n\nFollow-ups\nLuna writes the results report and Mint prepares the frequent questions. Rosie archives the two approved documents.',
  ],
  [
    'Base USDC reward payout reconciliation',
    [3],
    '승인 완료',
    '오전 9:45',
    'Finalized logs were reviewed against the sample roster. The promised amount is checked per address, apart from the total, and evidence entered twice is counted once.',
  ],
]
export const exampleProofEn = 'A sample task for trying the product. No real API was called.'

const has = (text: string, pattern: RegExp) => pattern.test(text)
export function demoReplyEn(
  s: Staff,
  q: string,
  rule: string,
  history: Msg[] = [],
  people: Staff[] = [],
  reports: Job[] = [],
) {
  const example = q.replace(/\s+/g, ' ').slice(0, 70)
  const withRule = (v: string) => v + (rule ? '\n\nTeam rule · ' + rule : '')
  if (/^(thanks?|thank you|great|nice)/i.test(q))
    return 'If needed, hand this to the team or send it for approval below.'
  if (/(rule|company memory|principle)/i.test(q) && /(what|show|tell|list|check)/i.test(q))
    return rule
      ? 'The most recently approved rule.\n' + rule
      : 'No rule has been approved yet. Add one when you approve a task.'
  if (/(one line|shorter|summari[sz]e|briefly)/i.test(q)) {
    const last = history
      .filter((m) => m.who !== '나')
      .at(-1)
      ?.text.split('\n')
      .find((v) => v.length > 8 && !v.startsWith('「'))
    if (last) return last.slice(0, 135)
  }
  // Answer a discrepancy before the broader campaign-planning intent.
  // Only cite the report when this workspace still contains that example.
  if (
    has(
      q,
      /missing|unpaid|double pa|duplicate pa|paid twice|overpa|did(n't| not) receive|not received/i,
    ) &&
    has(q, /settle|pay|paid|reward|receiv|transfer/i)
  ) {
    const report = /Orbit Days/i.test(q)
      ? reports.find(
          (j) => j.id === 'example-0' && j.mode === '예시 업무' && /Orbit Days/i.test(j.title),
        )
      : undefined
    return withRule(
      report?.body
        ? 'Orbit Days payout reconciliation · from the sample report\n\n' + report.body.slice(0, 1800)
        : 'Checking a missing payout\n\nI need the recipient list and the transfers for each address. The total alone cannot show a missing payout. Leave out duplicate records, then start with the addresses that received less than promised. Hold the "everyone was paid" notice until this is checked.',
    )
  }
  if (has(q, /amount|settle|pay|reward|transaction|on-?chain/i) && has(s.role, /on-?chain|risk|token/i))
    return withRule(
      'Order of checks\n1. Fix the sender, the recipient list and the promised amount per address.\n2. Count the same log of the same transaction once. Different logs are added separately.\n3. Remove any excess and check address by address. If one person was paid twice, hold the "all paid" notice even when the total matches.\n\nYou can reconcile the sample roster in Campaign check.',
    )
  if (
    has(q, /question|community|customer|notice|announce|participant|faq|repl/i) &&
    has(s.role, /community|assistant|news/i)
  )
    return withRule(
      'Reply draft\n"Thank you for taking part. We are checking the payout records now. Please do not post personal details or wallet addresses in public comments. Send questions through the official private channel."\n\nThe owner should recheck the recipient list, the payout time and the transfer records.',
    )
  if (has(q, /record|minutes|meeting|handoff|decision/i) && has(s.role, /records|assistant/i))
    return withRule(
      'Handoff document\n• Separate what was decided from what is on hold.\n• The owner names who acts and the review deadline.\n• Keep the source and the reason for each change.\n\nRule candidate for the next round · Use the final announcement as the baseline and record the terms before the change.',
    )
  if (
    has(q, /checklist|priorit|campaign|partner|prepare|launch/i) &&
    has(s.role, /marketing|marketer|planner|partner/i)
  ) {
    const analyst = people.find((a) => a.id !== s.id && /on-?chain/i.test(a.role))
    return withRule(
      'Campaign checklist\n• Before recruiting　Terms, deadline and the reward per person\n• Before payout　A roster with the promised amount per address and a transfer record form\n• Before the notice　Unverified addresses, the support channel and an FAQ draft\n\nSecure the original announcement first. ' +
        (analyst
          ? 'Leave the roster and transfer records to the on-chain analyst, ' + analyst.name + '.'
          : 'Reconcile the roster and the transfer records before payout.'),
    )
  }
  if (
    has(q, /research|source|compar|checklist|competitor|evidence/i) &&
    has(s.role, /research|analyst|associate/i)
  )
    return withRule(
      'Comparison table draft\nScope　The official announcement and the latest change notice\nCriteria　Date issued, eligibility, number of recipients and planned payout date\nCaution　Separate what was announced from what was paid, and mark items without a source as unverified.\n\nTo bring in real sources, set search keywords in live mode.',
    )
  if (/^(hi|hello|hey)\b/i.test(q))
    return (
      'Hello. I am ' +
      s.name +
      ', ' +
      s.role +
      '. I handle ' +
      s.skill.toLowerCase() +
      '. What should I prepare?'
    )
  if (/(who are you|introduce|your role|what do you do|about you)/i.test(q))
    return (
      'I am ' +
      s.name +
      ', ' +
      s.role +
      '. My main work is ' +
      s.skill.toLowerCase() +
      '. ' +
      (s.instructions || 'I can pass your request to the team or write it up as a report.')
    )
  if (/(previous|last|earlier|just now).*(question|request|chat|task)/i.test(q) && history.length)
    return (
      'Your earlier request was "' +
      (history.filter((m) => m.who === '나').at(-1)?.text || 'no record') +
      '".'
    )
  const lead = has(s.role, /marketing|planner|marketer|design/i)
    ? 'I will narrow the target to one customer group and set a goal. The first notice goes in the order of benefit, action and deadline, and we compare the response.'
    : has(s.role, /community|news/i)
      ? 'I will sort community questions into how to join, the deadline and reward checks, and prepare an FAQ from the most frequent. Analysing real reactions needs SN13 data.'
      : has(s.role, /on-?chain|token|risk/i)
        ? 'I will first match the promised amount against the addresses that received it. The same transaction is not counted twice, and anything without evidence is marked separately.'
        : has(s.role, /records|assistant/i)
          ? 'I will document it under owner, deadline and review criteria, and share nothing outside before approval.'
          : has(s.role, /developer|technical/i)
            ? 'I will narrow it to one core user flow, make the smallest feature work first, then test failure conditions and recovery separately.'
            : 'I will check official sources first and choose what to compare. Sources, check dates and unverified assumptions are listed separately.'
  return '「' + example + '」\n' + lead + (rule ? '\n\nTeam rule · ' + rule : '')
}

// Messages the server returns are Korean. The English interface translates them on arrival,
// so the worker routes and provider adapters stay unchanged.
const serverExact: Record<string, string> = {
  '로그인하세요.': 'Sign in first.',
  '로그인이 필요합니다.': 'Sign-in is required.',
  '메시지와 직원 설정을 확인하세요.': 'Check the message and the teammate settings.',
  '이 직원의 Chutes 권한이 꺼져 있습니다.': 'This teammate does not have Chutes permission.',
  'Chutes 설정이 필요합니다.': 'Chutes is not configured.',
  '오늘의 AI 호출 한도를 확인하세요.': "Today's AI call limit has been reached.",
  'SN64 응답을 받지 못했어요. 다시 시도하세요.': 'No reply from SN64. Try again.',
  '저장할 승인 기록을 확인하세요.': 'Check the approved record to save.',
  '요청 한도에 도달했습니다.': 'The request limit has been reached.',
  '대조한 실제 캠페인 기록만 사용할 수 있어요.': 'Only a reconciled live campaign record can be used.',
  'Hippius 기록 확인 실패 · 비공개 버킷과 접근 권한을 점검하세요.':
    'Hippius record check failed · check the private bucket and access rights.',
  '사용할 수 없는 경로입니다.': 'This route is not available.',
  '잘못된 요청입니다.': 'Invalid request.',
  '공개 검증만 지원합니다.': 'Only the public check is supported.',
  '30초 후에 다시 대조해 주세요.': 'Run the check again in 30 seconds.',
  '공개 거래 대조에 실패했습니다. 잠시 후 다시 시도하세요.':
    'The public transfer check failed. Try again shortly.',
  '저장 가능한 데이터 범위를 벗어났어요. 기록을 백업한 후 다시 확인해 주세요.':
    'The data is outside what can be saved. Back up the records and check again.',
  '저장 한도를 초과했어요. 이전 대화나 업무를 백업한 뒤 정리해 주세요.':
    'The storage limit is exceeded. Back up and clear older chats or tasks.',
  '다른 창에서 변경했어요. 백업하고 새로고침하세요.':
    'It was changed in another window. Back up and reload.',
  '검색어나 입력한 지급 자료를 다시 확인하세요.':
    'Check the search keywords or the payout data you entered.',
  '오늘의 서비스별 요청 한도에 도달했어요.': "Today's request limit for this service has been reached.",
  '서비스에 연결하지 못했어요. 잠시 후 다시 시도하세요.':
    'Could not reach the service. Try again shortly.',
  '요청 한도를 확인하세요.': 'Check the request limit.',
  '크레딧을 확인하세요.': 'Check the credit balance.',
  '제공사 서버에 오류가 발생했습니다. 잠시 후 다시 시도하세요.':
    'The provider had a server error. Try again shortly.',
  '인증과 입력값을 확인하세요.': 'Check the credentials and the input.',
  'SN22 키가 없습니다.': 'The SN22 key is missing.',
  '검색 응답을 해석할 수 없습니다.': 'The search response could not be read.',
  'SN13 키가 없습니다.': 'The SN13 key is missing.',
  'SN13에서 게시물을 조회하지 못했어요.': 'SN13 could not fetch posts.',
  '소셜 데이터 응답을 해석할 수 없습니다.': 'The social data response could not be read.',
  'SN64 키 또는 모델이 없습니다.': 'The SN64 key or model is missing.',
  'SN64 모델이 답변을 쓰기 전에 길이 한도에 도달했습니다. 다른 모델을 선택해 주세요.':
    'The SN64 model reached the length limit before writing an answer. Choose another model.',
  'SN64가 빈 응답을 반환했습니다.': 'SN64 returned an empty reply.',
  '성공 거래가 아닙니다.': 'Not a successful transaction.',
  '로그 인덱스 확인 실패': 'Log index check failed',
  '지급액 범위 초과': 'Amount out of range',
  '검증할 거래와 기간을 확인하세요.': 'Check the transactions and the period to verify.',
  'Base 메인넷이 아닙니다.': 'This is not Base mainnet.',
  '확정 블록을 확인할 수 없습니다.': 'The finalized block could not be read.',
  '검토할 지급 이벤트가 너무 많습니다. 256건 이하로 나눠 주세요.':
    'Too many payout events to review. Split them into 256 or fewer.',
  '공개 확정 블록을 조회할 수 없어요.': 'The public finalized block could not be read.',
  '해당 블록에서 대조할 전송을 찾지 못했어요. 잠시 후 다시 시도하세요.':
    'No transfer to check was found in that block. Try again shortly.',
  '영수증과 이벤트를 대조할 수 없어요.': 'The receipt and the event could not be matched.',
  '확정 대기': 'not finalized yet',
  '블록 정보 또는 지급 기간 불일치': 'block data or payout period mismatch',
  '허용된 지급자의 USDC 로그 없음': 'no USDC log from the allowed sender',
  '실패 또는 조회 불가': 'failed or could not be read',
  '검색 결과': 'Search result',
}
const serverPatterns: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^제공사 응답 (\d+) · (.+)$/, (m) => 'Provider response ' + m[1] + ' · ' + serverText(m[2])],
  [/^Base RPC에서 (\S+) 조회에 실패했습니다\.$/, (m) => 'The Base RPC call ' + m[1] + ' failed.'],
  [/^거래 (\d+) · (.+)$/, (m) => 'Transaction ' + m[1] + ' · ' + serverText(m[2])],
  [/^X · 날짜 미상$/, () => 'X · date unknown'],
]
// The server hides personal details in a source with Korean marks. English shows them in English.
const masks: [string, string][] = [
  ['[주소]', '[address]'],
  ['[이메일]', '[email]'],
  ['[계정]', '[account]'],
  ['[연락처]', '[phone]'],
]
export const maskText = (text: string) => masks.reduce((t, [ko, en]) => t.replaceAll(ko, en), text)
export function serverText(text: string): string {
  const exact = serverExact[text]
  if (exact) return exact
  for (const [pattern, write] of serverPatterns) {
    const m = text.match(pattern)
    if (m) return write(m)
  }
  return text
}
