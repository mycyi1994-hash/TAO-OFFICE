// Drafts a team run shows in demo mode. Nothing here calls a model or the network, so
// the same request always gives the same text. The drafts are built from the request:
// its subject, what kind of result it asks for and who took which step. Anything the
// demo cannot know is left as a visible placeholder in brackets and never made up.

export type Intent = 'faq' | 'announce' | 'compare' | 'payout' | 'research' | 'plan' | 'report' | 'brief'
// The part of the work a step covers. It follows the task the rule plan gives to a role.
export type Lens =
  'chain' | 'community' | 'records' | 'research' | 'planner' | 'developer' | 'designer' | 'marketing'
export type Part = { name: string; task: string; output: string }

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const flat = (s: string) => s.replace(/\s+/g, ' ').trim()
// A line that starts with 「 is read as an echo of the prompt elsewhere, so the mark is dropped.
const tidy = (s: string) =>
  flat(s.replace(/[「」]/g, ' '))
    .replace(/^[\s\-–—•*#>]+/, '')
    .replace(/[\s.!?。…~,;:]+$/, '')
    .replace(/^["'“‘]([^"'“”‘’]*)["'”’]$/, '$1')
const firstLine = (s: string) =>
  s
    .split('\n')
    // A transaction hash or an address is not part of what the request is about.
    .map((v) => v.replace(/0x[a-f0-9]{40,}/gi, ' ').replace(/\s+/g, ' ').trim())
    .find(Boolean) ?? ''
const headline = (s: string) =>
  s
    .split('\n')
    .map((v) => v.trim())
    .find((v) => v.length > 8 && !v.startsWith('「')) || firstLine(s)

const paying =
  /지급|정산|송금|보상|USDC|\bpay[ -]?outs?\b|\brewards?\b|reconcil|\bsettle|\bpaid\b|\bpayments?\b|\btransfers?\b/i
// Checked in this order. A request that names a deliverable is read by that deliverable,
// so "announce the payout" stays an announcement and "research the payouts" a payout check.
const intents: [Intent, RegExp][] = [
  ['faq', /FAQ|Q&A|자주 묻는|문의|응대|답변|질문|questions?\b|repl(?:y|ies)\b|inquir|helpdesk/i],
  [
    'announce',
    /공지|안내|알림|발표문|보도자료|뉴스레터|트윗|게시글|announc|\bnotice\b|press release|newsletter|tweet|\bposts?\b/i,
  ],
  ['compare', /비교|경쟁|대안|벤치마크|compar|competitor|alternativ|benchmark|versus|\bvs\b/i],
  ['payout', paying],
  [
    'research',
    /조사|리서치|분석|동향|시장|research|investigat|analy[sz]|\btrends?\b|\bmarkets?\b|look into|find out/i,
  ],
  [
    'plan',
    /계획|일정|체크리스트|로드맵|준비물|타임라인|기획|안건|\bplan|schedul|checklist|roadmap|timeline|agenda/i,
  ],
  [
    'report',
    /보고|리포트|요약|회의록|기록|정리|report|summar|\bminutes\b|recap|\bmemo\b|\brecords?\b|write-?up/i,
  ],
]
export function intentOf(request: string): Intent {
  const read = (text: string) => intents.find(([, pattern]) => pattern.test(text))?.[0]
  return read(firstLine(request)) ?? read(request) ?? 'brief'
}

const verbs =
  'prepare|write(?: up)?|draft|create|make|plan|compare|research|build|put together|come up with|' +
  'summari[sz]e|review|check|analy[sz]e|organi[sz]e|outline|announce|investigate|explain|describe|' +
  'develop|produce|generate'
const asking = new RegExp(
  "^(?:(?:please|kindly|can you|could you|would you|let[’']?s|we need to|we should|" +
    'i need you to|i want you to|help (?:me|us)(?: to)?)[,\\s]+)+',
  'i',
)
// "Review of the numbers" names a document, so a verb followed by a preposition stays.
const leading = new RegExp(
  '^(?:' +
    verbs +
    ')\\s+(?!(?:of|for|on|to|in|about|with|from|and|or)\\b)(?:(?:me|us)\\s+)?(?:(?:a|an|the)\\s+)?',
  'i',
)
const second = new RegExp(',?\\s+(?:and then|and|then|&)\\s+(?:' + verbs + ')\\b.*$', 'i')
const closing = /[,\s]+(?:please|thanks|thank you|asap)$/i
const koVerbs =
  '준비|작성|정리|조사|비교|검토|분석|기획|계획|요약|확인|리서치|수립|마련|점검|설명|공유|보고|제안|안내'
// In "공지를 준비해 줘" or "기록을 정리해서 문서로 남겨 줘" the subject comes before the first verb.
const koObject = new RegExp('^(.+?)(?:[을를]|에 대해)?\\s*(' + koVerbs + ')(?:해|하|한)')
const koGive =
  /^(.+?)[을를]?\s*(?:만들어|써|짜|알려|남겨|뽑아|찾아|세워|적어|보내|올려)\s*(?:줘|주세요|주십시오|줄래|주라|봐|보자)/
const koClosing = /\s*(?:부탁(?:해요?|합니다|드립니다|드려요)?|바랍니다)$/

// A short name for what the request is about. When no pattern fits, the request itself is used.
export function subjectOf(request: string) {
  const line = firstLine(request)
  const whole = tidy(line.split(/[.!?。]+\s+/).find((v) => v.length >= 12) ?? line)
  let s = whole.replace(asking, '').replace(closing, '').replace(koClosing, '')
  // "Check that the payout went out" is about the payout going out.
  const lead = s.replace(leading, '').replace(/^(?:that|whether|if)\s+/i, '')
  if (lead !== s) {
    const cut = lead.replace(second, '')
    s = cut.length >= 8 ? cut : lead
  }
  const object = koObject.exec(s)
  const given = koGive.exec(s)
  // "시장 조사해 줘" keeps the verb as a noun, because "시장" alone says too little.
  if (object) s = object[1].trim().length < 4 ? object[1].trim() + ' ' + object[2] : object[1]
  else if (given && given[1].trim().length >= 4) s = given[1]
  s = tidy(s)
  return clip(s.length >= 3 ? s : whole, 60)
}

// "FAQ replies about staking" and "스테이킹 관련 문의 FAQ" are about staking. A question
// reads better with that part alone.
function topicOf(subject: string) {
  const en = subject.match(/^.+\s(?:about|regarding)\s+(?:(?:a|an|the)\s+)?(.{3,})$/i)?.[1]
  const ko = subject.match(/^(.{2,}?)(?:에 대한|에 관한| 관련)\s/)?.[1]
  return en ?? ko ?? subject
}

// A time the request names itself, such as "next week" or "다음 주". It is repeated as
// written and never turned into a date.
const timeEn =
  /\b(?:next|this) (?:week|month|quarter)\b|\b(?:tomorrow|today)\b|\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/i
const timeKo =
  /(?:^|[\s,(])((?:(?:다음|이번) ?(?:주말|주|달)|내일|오늘|모레|[월화수목금토일]요일)(?=$|[\s,.)!?]|에|까지|부터|의|중)|\d{1,2}월 ?\d{1,2}일)/
function timeOf(request: string) {
  const line = firstLine(request)
  const en = timeEn.exec(line)?.[0].replace(/^(?:Next|This|Tomorrow|Today)/, (v) => v.toLowerCase())
  return en ?? timeKo.exec(line)?.[1]
}
// "Compare two plans" asks for two columns. Three when the request gives no number.
const optionsOf = (request: string) =>
  /\b(?:two|2)\b|두 ?(?:곳|개|가지|종|군데)/i.test(request)
    ? 2
    : /\b(?:four|4)\b|네 ?(?:곳|개|가지|종|군데)/i.test(request)
      ? 4
      : 3

type Words = (ko: string, en: string) => string
const words =
  (lang?: 'en'): Words =>
  (ko, en) =>
    lang === 'en' ? en : ko
// A fact the demo cannot know. It stays visible so nobody approves an invented date or number.
const blank =
  (t: Words) =>
  (ko = '', en = '') =>
    t('[확인 필요' + (ko ? ': ' + ko : '') + ']', '[' + (en ? en + ' ' : '') + 'to confirm]')
const quoted = (t: Words, s: string) => t('“' + s + '”', '"' + s + '"')
const named = (t: Words, request: string) => subjectOf(request) || t('이번 요청', 'this request')
const ruled = (t: Words, text: string, rule = '') =>
  text + (rule.trim() ? t('\n\n팀 기준 · ', '\n\nTeam rule · ') + rule.trim() : '')

// How a step feeds the result the request asks for.
const feeds: Record<Intent, [string, string]> = {
  faq: [
    'FAQ 반영: 자주 들어오는 질문부터 배치합니다.',
    'For the FAQ: the most frequent questions come first.',
  ],
  announce: [
    '공지 반영: 출처와 날짜가 확인된 사실만 넣습니다.',
    'For the announcement: only facts with a source and a date go in.',
  ],
  compare: [
    '비교 반영: 모든 대상에 같은 기준과 확인 날짜를 적용합니다.',
    'For the comparison: every option gets the same criteria and check date.',
  ],
  payout: [
    '지급 확인 반영: 캠페인 점검 결과가 맞기 전에는 지급 완료라고 쓰지 않습니다.',
    'For the payout check: nothing is called paid before Campaign check agrees.',
  ],
  research: [
    '조사 반영: 확인 내용마다 출처와 확인 날짜를 남깁니다.',
    'For the research notes: each finding keeps its source and check date.',
  ],
  plan: [
    '계획 반영: 단계마다 담당자와 기한을 정합니다.',
    'For the plan: each step needs an owner and a date.',
  ],
  report: [
    '보고서 반영: 확정 결과와 추정치를 구분합니다.',
    'For the report: confirmed results and estimates stay separate.',
  ],
  brief: [
    '초안 반영: 확인된 내용과 가정을 구분합니다.',
    'For the draft: what is known and what is assumed stay separate.',
  ],
}

// One step of the run. The first line names the result and the subject, because the run
// panel shows that line while the step is folded.
export function stepDraft(o: {
  request: string
  lang?: 'en'
  lens?: Lens
  task: string
  // The owner's specialty. Two people with the same task then write from their own side.
  skill?: string
  tool?: 13 | 19 | 22
  query?: string
  rule?: string
}) {
  const t = words(o.lang)
  const ask = blank(t)
  const subject = named(t, o.request)
  const head = (ko: string, en: string) => t(ko, en) + ' · ' + subject
  const date = ask('날짜', 'date')
  const owner = ask('담당자', 'owner')
  const link = ask('링크', 'link')
  const body: Record<Lens | 'general', string[]> = {
    research: [
      head('확인할 자료와 근거', 'Sources to check'),
      t('• 공식 출처와 최신 변경 내용 ', '• The official source and its latest update ') + link,
      t('• 인용할 날짜와 수치 ', '• Dates and figures that will be quoted ') +
        date +
        ' ' +
        ask('수치', 'figure'),
      t(
        '• 이전 내용에서 달라진 점과 확인한 사람 ',
        '• What changed since the last version, and who confirmed it ',
      ) + owner,
    ],
    community: [
      head('예상 문의와 안내 문구', 'Expected questions'),
      t(
        'Q1. 무엇이 달라지고 나에게 어떤 영향이 있나요?',
        'Q1. What is changing, and how does it affect me?',
      ),
      t('Q2. 언제부터 적용되나요? ', 'Q2. When does it apply? ') + date,
      t('Q3. 누가 대상이고 어떻게 참여하나요? ', 'Q3. Who is it for, and how do they join? ') +
        ask('대상', 'audience'),
      t('안내 문구: ', 'Reply wording: ') +
        quoted(
          t,
          t(
            '문의해 주셔서 감사합니다. 확정된 내용은 공식 채널에 안내하겠습니다 ',
            'Thank you for asking. Confirmed details go in the official channel ',
          ) +
            ask('문의 채널', 'support channel') +
            t(
              '. 개인 정보와 지갑 주소는 공개 댓글에 올리지 말아 주세요.',
              '. Please do not post wallet addresses or personal details in public.',
            ),
        ),
    ],
    chain: [
      head('지급 확인 기준', 'Payout check criteria'),
      t(
        '1. 지급자, 수령 명단, 주소별 약속액을 먼저 고정합니다 ',
        '1. Fix the sender, the recipient roster and the promised amount per address ',
      ) +
        ask('명단', 'roster') +
        '.',
      t(
        '2. 같은 거래의 같은 로그는 한 번만 셉니다.',
        '2. Count the same log of the same transaction once.',
      ),
      t(
        '3. 주소별로 확인합니다. 합계가 맞아도 이중 지급이나 누락이 있을 수 있습니다.',
        '3. Check address by address. A matching total can still hide a double or a missing payout.',
      ),
      t(
        '필요한 기록: 거래 해시 또는 전송 내역 파일 ',
        'Records needed: transaction hashes or a transfer export ',
      ) + link,
      t(
        '캠페인 점검에서 대조하세요. 이 단계에서는 전송 기록을 조회하지 않았습니다.',
        'Reconcile them in Campaign check. This step read no transfer record.',
      ),
    ],
    records: [
      head('결정 사항과 인계', 'Decisions and handoff'),
      t('결정한 일: ', 'Decided: ') + ask('결재 후 확정', 'decision'),
      t('보류한 일: ', 'On hold: ') + ask('미정 항목', 'open item'),
      t('담당자와 기한: ', 'Owner and deadline: ') + owner + ' · ' + date,
      t(
        '함께 남길 것: 각 사실의 출처와 변경 이유',
        'Kept with the record: the source of each fact and the reason for each change.',
      ),
    ],
    planner: [
      head('요구사항과 우선순위', 'Requirements and priorities'),
      t('반드시 필요: ', 'Must have: ') + ask('꼭 달성할 결과 하나', 'one required outcome'),
      t('있으면 좋음: ', 'Should have: ') + ask(),
      t('이번에는 제외: ', 'Not now: ') + ask(),
      t(
        '순서: 사용자 영향, 작업량, 위험 순으로 정합니다.',
        'Order: user impact first, then effort, then risk.',
      ),
      t('요구사항이 충돌할 때 결정할 사람: ', 'Who decides when two requirements conflict: ') + owner,
    ],
    developer: [
      head('기술 타당성과 위험', 'Feasibility and risk'),
      t('가장 작은 동작 범위: ', 'Smallest working version: ') + ask('핵심 흐름 하나', 'one core flow'),
      t('선행 조건: ', 'Depends on: ') + ask('시스템, 권한, 데이터', 'systems, access and data'),
      t(
        '먼저 시험할 것: 실패 조건, 복구 절차, 되돌릴 수 없는 작업',
        'Test first: failure conditions, recovery and anything that cannot be undone.',
      ),
      t('예상 일정: ', 'Estimate: ') + ask('범위 확정 후 산정', 'scope'),
    ],
    designer: [
      head('화면 구성과 사용 흐름', 'Screen layout and flow'),
      t('진입 지점: ', 'Entry point: ') + ask('처음 보게 되는 위치', 'first screen'),
      t('주요 행동: 화면마다 하나 ', 'Main action: one per screen ') + ask('행동', 'action'),
      t(
        '그릴 상태: 비어 있음, 불러오는 중, 오류, 완료',
        'States to draw: empty, loading, error and done.',
      ),
      t('모바일 폭부터 확인 ', 'Check the phone width first ') + ask('대상 기기', 'target devices'),
    ],
    marketing: [
      head('대상 고객과 메시지', 'Audience and message'),
      t('대상: ', 'Audience: ') + ask('먼저 시작할 한 그룹', 'one starting group'),
      t(
        '메시지 순서: 혜택, 해야 할 행동, 마감 ',
        'Message order: the benefit, then the action to take, then the deadline ',
      ) + date,
      t('채널: ', 'Channel: ') + ask('채널', 'channel'),
      t('측정: ', 'Measure: ') + ask('성과를 볼 수치 하나', 'one success number'),
    ],
    general: [
      head('핵심 내용', 'Key points'),
      t('목표: ', 'Goal: ') + ask('원하는 결과', 'outcome'),
      t('대상: ', 'Audience: ') + ask('대상', 'audience'),
      t('제약: ', 'Limits: ') + ask('기한, 예산, 결재', 'deadline, budget and approval'),
      t('맡은 일: ', 'This step: ') + clip(flat(o.task), 120),
    ],
  }
  const [title, ...rest] = body[o.lens ?? 'general']
  const lines = [
    title,
    o.lens && o.skill?.trim() ? t('관점: ', 'Angle: ') + clip(flat(o.skill), 44) : '',
    ...rest,
    t(...feeds[intentOf(o.request)]),
    // The plan saved search keywords for this step. Demo mode never sends them anywhere.
    o.tool && o.query
      ? t('SN' + o.tool + ' 검색어: ', 'Keywords saved for SN' + o.tool + ': ') +
        quoted(t, clip(o.query, 56))
      : '',
    o.tool
      ? t(
          '체험 모드의 예시 단계입니다. SN' +
            o.tool +
            ' 조회 없이 작성했으므로 위 항목은 모두 미확인입니다.',
          'Scripted demo step. SN' + o.tool + ' was not searched, so every item above is unverified.',
        )
      : t(
          '체험 모드의 예시 단계입니다. [확인 필요] 항목은 체험 모드에서 알 수 없습니다.',
          'Scripted demo step. Items in [brackets] are not known in demo mode.',
        ),
  ]
  return ruled(t, lines.filter(Boolean).join('\n'), o.rule)
}

// The skeleton of the result, chosen by what the request asks for.
function skeleton(t: Words, request: string, parts: Part[], lead: string, read = false) {
  const ask = blank(t)
  const intent = intentOf(request)
  const subject = named(t, request)
  const head = (ko: string, en: string) => t(ko, en) + ' · ' + subject
  const date = ask('날짜', 'date')
  const owner = ask('담당자', 'owner')
  const link = ask('링크', 'link')
  const time = timeOf(request)
  const when = time ? time + ' ' + ask('정확한 날짜', 'exact date') : date
  if (intent === 'announce')
    return [
      t('공지 초안', 'Announcement draft'),
      t('제목: ', 'Headline: ') + upper(subject) + ' ' + ask('최종 문구', 'final wording'),
      t('무엇이 달라지나: ', 'What is changing: ') + ask('변경 내용 한 문장', 'one-sentence change'),
      t('언제: ', 'When: ') + when,
      t('누가 대상인가: ', 'Who is affected: ') + ask('대상', 'audience'),
      t('참여 방법: ', 'How to take part: ') + ask('절차', 'steps') + ' ' + link,
      t('문의처: ', 'Where to ask: ') + ask('문의 채널', 'support channel'),
    ]
  if (intent === 'compare') {
    const options = ['A', 'B', 'C', 'D'].slice(0, optionsOf(request))
    const row = (ko: string, en: string, cell = ask()) =>
      [t(ko, en), ...options.map(() => cell)].join(' | ')
    return [
      head('비교표', 'Comparison table'),
      [t('기준', 'Criterion'), ...options.map((v) => v + ' ' + ask('이름', 'name'))].join(' | '),
      row('제공 기능', 'What it offers'),
      row('가격', 'Price'),
      row('강점', 'Strength'),
      row('약점과 위험', 'Weakness or risk'),
      row('출처와 확인 날짜', 'Source and check date', link),
    ]
  }
  if (intent === 'faq')
    return [
      head('FAQ 초안', 'FAQ draft'),
      t(
        'Q1. ' + quoted(t, topicOf(subject)) + '에 대해 가장 먼저 알아야 할 내용은 무엇인가요?',
        'Q1. What should people know first about ' + quoted(t, topicOf(subject)) + '?',
      ),
      'A1. ' + ask('한 문장 답변', 'one-sentence answer'),
      t('Q2. 언제부터 적용되나요?', 'Q2. When does it apply?'),
      'A2. ' + when,
      t('Q3. 누가 대상이고 어떻게 참여하나요?', 'Q3. Who is it for, and how do they take part?'),
      'A3. ' + ask('대상과 참여 방법', 'audience and steps') + ' ' + link,
      t('Q4. 문의는 어디로 하나요?', 'Q4. Where can people ask for help?'),
      'A4. ' +
        ask('문의 채널', 'support channel') +
        t(
          ' 개인 정보와 지갑 주소는 공개 댓글에 올리지 않도록 안내합니다.',
          ' Ask people not to post personal details or wallet addresses in public.',
        ),
    ]
  if (intent === 'payout')
    return [
      head('지급 확인 준비', 'Payout check brief'),
      read
        ? t(
            '아래 거래는 Base에서 실제로 읽었습니다. 전원이 받았는지는 명단과 대조해야 알 수 있습니다.',
            'The transactions below were read on Base. Whether everyone was paid still needs the roster.',
          )
        : t(
            '이 팀 업무에서는 전송 기록을 조회하지 않았으므로 누가 받았는지는 말할 수 없습니다.',
            'This team run read no transfer record, so it cannot say who was paid.',
          ),
      t(
        '업무 도구의 캠페인 점검에서 명단과 전송 기록을 주소별로 대조하세요.',
        'Open Campaign check under Tools and compare the roster with the transfers, address by address.',
      ),
      t('필요한 기록', 'Records needed'),
      t(
        '• 주소별 약속액이 적힌 수령 명단 ',
        '• Recipient roster with the promised amount per address ',
      ) + ask('명단', 'roster'),
      t('• 지급자 주소와 지급 기간 ', '• Sender address and payout period ') + date,
      t('• 거래 해시 또는 전송 내역 파일 ', '• Transaction hashes or a transfer export ') + link,
      t(
        '모든 주소가 맞을 때까지 “전원 지급 완료” 공지는 보류합니다.',
        'Hold any "everyone was paid" notice until every address matches.',
      ),
    ]
  if (intent === 'research')
    return [
      head('조사 메모', 'Research notes'),
      t('이 조사로 내릴 결정: ', 'Decision this supports: ') + ask('결정', 'decision'),
      ...[1, 2, 3].map(
        (n) => t('확인 내용 ', 'Finding ') + n + ': ' + ask() + t(' · 출처 ', ' · source ') + link,
      ),
      t('확인 날짜: ', 'Check date: ') + date,
    ]
  if (intent === 'plan')
    return [
      head('계획', 'Plan'),
      ...[
        ...parts.map((p) => clip(flat(p.task), 70) + t(' · 담당 ', ' · owner ') + p.name),
        t('결과 취합과 검수 · 담당 ', 'Combine the results and review · owner ') + lead,
        t('결재와 전달 · 담당 ', 'Approve and hand over · owner ') + owner,
      ].map((v, i) => i + 1 + '. ' + v + t(' · 기한 ', ' · due ') + date),
      t('목표일: ', 'Target date: ') + when,
    ]
  if (intent === 'report')
    return [
      head('보고서 개요', 'Report outline'),
      t('요약: ', 'Summary: ') + ask('결과 두 문장', 'two-sentence result'),
      t('진행한 일: 아래 단계별 요약 참고', 'What was done: see the summary by step below'),
      t('결과: ', 'Results: ') + ask('수치', 'figures') + t(' · 기간 ', ' · period ') + date,
      t('문제와 위험: ', 'Issues and risks: ') + ask(),
      t('다음 단계: ', 'Next steps: ') + owner + ' · ' + date,
    ]
  return [
    head('작업 초안', 'Working draft'),
    t('목표: ', 'Goal: ') + ask('원하는 결과', 'outcome'),
    t('대상: ', 'Audience: ') + ask('대상', 'audience'),
    t('핵심 내용', 'Key points'),
    ...[1, 2, 3].map((n) => n + '. ' + ask()),
    t('다음 행동: ', 'Next action: ') + owner + ' · ' + date,
  ]
}

const checks: Record<Intent, [string, string]> = {
  faq: [
    '답변이 현재 정책과 맞는지, 발송 전에 확인',
    'Each answer against the current policy, before it is sent to anyone',
  ],
  announce: [
    '문구가 공식 자료와 일치하는지, 누가 게시하는지',
    'The wording against the official source, and who publishes it',
  ],
  compare: [
    '모든 대상에 같은 기준과 확인 날짜를 적용했는지',
    'That every option is judged by the same criteria and check date',
  ],
  payout: [
    '지급 공지 전에 캠페인 점검에서 주소별 결과를 확인했는지',
    'The Campaign check result for every address, before any payout notice',
  ],
  research: ['확인 내용마다 출처와 확인 날짜가 있는지', 'The source and check date behind each finding'],
  plan: ['담당자가 단계와 기한에 동의했는지', 'That each owner accepts the step and the date'],
  report: ['확정 수치와 추정치를 구분했는지', 'Which figures are confirmed and which are estimates'],
  brief: ['목표와 대상이 맞는지', 'The goal and the audience, before more detail is added'],
}

// The result the lead hands to approval: what was asked, a draft to fill in, who did
// what, and what a person must settle before approving.
export function finalDraft(o: {
  request: string
  lang?: 'en'
  lead: string
  parts: Part[]
  // A step holds a search tool, which demo mode never calls.
  unread?: boolean
  // Lines a teammate read from the chain. They are real even in demo mode.
  facts?: string[]
  rule?: string
}) {
  const t = words(o.lang)
  const subject = named(t, o.request)
  const intent = intentOf(o.request)
  // A step's first line ends with the subject. The title above already names it.
  const said = o.parts.map((p) => {
    const first = headline(p.output)
    const result = first.endsWith(' · ' + subject) ? first.slice(0, -subject.length - 3) : first
    return p.name + ' · ' + clip(flat(p.task), 70) + ' · ' + clip(result, 100)
  })
  const confirm = [
    t(
      '[확인 필요]로 표시한 날짜, 수치, 이름, 링크',
      'Every item in [brackets]: dates, numbers, names and links',
    ),
    t(...checks[intent]),
    intent !== 'payout' && paying.test(o.request)
      ? t(
          '지급 내용이 있으면 전원 지급을 알리기 전에 캠페인 점검으로 확인',
          'If this mentions payouts, the Campaign check result before saying everyone was paid',
        )
      : '',
    o.unread
      ? t(
          '외부 자료: 체험 모드에서는 조회하지 않았고 실시간 모드에서 조회할 수 있음',
          'Outside sources: demo mode read none, and a live run can read them',
        )
      : '',
  ]
  const blocks = [
    [
      upper(subject) + t(' · 체험 초안', ' · demo draft'),
      t('요청 원문: ', 'Original request: ') + quoted(t, clip(flat(o.request), 200)),
      t(
        '체험 모드의 예시 초안이며 실시간 모드에서는 SN64가 작성합니다.',
        'This is a scripted demo draft. In live mode SN64 writes it.',
      ),
    ],
    skeleton(t, o.request, o.parts, o.lead, !!o.facts?.length),
    o.facts?.length ? [t('Base에서 읽은 기록 · SN19', 'Read on Base · SN19'), ...o.facts] : [],
    said.length ? [t('단계별 요약', 'Summary by step'), ...said] : [],
    [t('결재 전 확인', 'To confirm before approval'), ...confirm.filter(Boolean).map((v) => '• ' + v)],
  ]
  return ruled(
    t,
    blocks
      .filter((b) => b.length)
      .map((b) => b.join('\n'))
      .join('\n\n'),
    o.rule,
  )
}

// The result of a step that read transactions on Base. Nothing in it is scripted.
export function chainDraft(o: { lang?: 'en'; lines: string[]; rule?: string }) {
  const t = words(o.lang)
  return ruled(
    t,
    [
      t('Base에서 읽은 전송 기록 · SN19 공개 RPC', 'Transfers read on Base · public SN19 RPC'),
      ...o.lines,
      t(
        '체인에서 읽은 사실만 적었습니다. 전원이 받았는지는 캠페인 점검에서 명단과 대조해야 알 수 있습니다.',
        'These are the facts read from the chain. Whether everyone was paid needs the roster, in Campaign check.',
      ),
    ].join('\n'),
    o.rule,
  )
}
