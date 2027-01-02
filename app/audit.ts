import type { Job, Run, Transfer } from './studio'
import type { Source } from '../lib/providers'
import { tr, modeLabel, stageLabel, showDate } from './lang.ts'

export const units = (v: number) => Number((v / 1e6).toFixed(6))
export function micro(v: string) {
  if (!/^\d+(\.\d{1,6})?$/.test(v.trim())) return 0
  const [a, b = ''] = v.trim().split('.'),
    n = Number(a + b.padEnd(6, '0'))
  return Number.isSafeInteger(n) ? n : 0
}
export function parseRoster(raw: string, base: string) {
  const list = raw
    .toLowerCase()
    .split(/[\n;]+/)
    .map((v) => v.trim())
    .filter(Boolean)
  const rows = list.flatMap((line) => {
    const p = line.split(/[,\s]+/).filter(Boolean)
    if (p.length === 2 && !p[1].startsWith('0x')) return [{ address: p[0], amount: micro(p[1]) }]
    return p.map((address) => ({ address, amount: micro(base) }))
  })
  const keys = rows.map((r) => r.address)
  if (
    !rows.length ||
    rows.length > 100 ||
    new Set(keys).size !== rows.length ||
    rows.some((x) => !/^0x[a-f0-9]{40}$/.test(x.address) || /^0x0+$/.test(x.address) || !x.amount) ||
    !Number.isSafeInteger(rows.reduce((s, r) => s + r.amount, 0))
  )
    return null
  return rows
}
export const sampleAddrs = Array.from({ length: 10 }, (_, i) => 'A' + String(i + 1).padStart(2, '0'))
export function sample(k: number): Transfer[] {
  const rows = sampleAddrs
    .slice(0, k === 3 ? 9 : 10)
    .map((a, i) => ({
      key: 'fixture-' + (i === 9 && k === 2 ? 0 : i),
      to: i === 9 && (k === 0 || k === 2) ? 'A01' : a,
      amount: 10000000,
    }))
  if (k === 4) {
    rows[9].to = 'A11'
  }
  return rows
}
export const fakeSocial: Source[] = [
  ...Array.from({ length: 5 }, () => ({
    title: '시연',
    url: '',
    excerpt: '지급 내역은 어디서 확인하나요?',
  })),
  ...Array.from({ length: 2 }, () => ({ title: '시연', url: '', excerpt: '언제 지급되나요?' })),
  { title: '시연', url: '', excerpt: '문의 채널을 알려 주세요.' },
  { title: '시연', url: '', excerpt: 'A10 지갑입니다. 보상을 아직 못 받았어요.', refs: ['A10'] },
]
export const fakeSocialEn: Source[] = [
  ...Array.from({ length: 5 }, () => ({
    title: 'Demo',
    url: '',
    excerpt: 'Where can I check my payout?',
  })),
  ...Array.from({ length: 2 }, () => ({
    title: 'Demo',
    url: '',
    excerpt: 'When will the payout arrive?',
  })),
  { title: 'Demo', url: '', excerpt: 'What is the support channel?' },
  { title: 'Demo', url: '', excerpt: 'Wallet A10 here. I have not received my reward yet.', refs: ['A10'] },
]
export function topics(src: Source[]) {
  const kinds: [string, RegExp][] = [
    [tr('일정', 'Schedule'), /언제|일정|마감|시간|시각|when|date|time|deadline/i],
    [tr('수령 확인', 'Payout check'), /내역|수령|지갑|주소|확인|입금|지급|wallet|payment|paid|claim|receive|payout/i],
    [tr('참여 조건', 'Eligibility'), /조건|참여|신청|대상|방법|eligible|apply|enter|register/i],
    [tr('문의 창구', 'Support channel'), /문의|연락|support|contact/i],
  ]
  const counts = new Map<string, { label: string; count: number; example: string }>()
  for (const doc of src) {
    if (!/[?？]|나요|할까|주세요|문의|어디|어떻게|언제|where|when|how|which|why|what/i.test(doc.excerpt))
      continue
    const key = kinds.find((x) => x[1].test(doc.excerpt))?.[0] || tr('기타', 'Other')
    const v = counts.get(key) || { label: key, count: 0, example: doc.excerpt.slice(0, 145) }
    v.count++
    counts.set(key, v)
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)
}
// What the posts say about missing payouts, and which roster rows they name.
// A post never decides a payout. It tells the reviewer where to look before announcing.
const unpaid =
  /못\s?받|안\s?들어|미지급|미수령|아직.{0,10}(?:안|못)\s?(?:들어|받|왔)|not\s+(?:yet\s+)?(?:received|arrived|been\s+paid|paid|gotten|got)|(?:have|has)\s?n[o'’]?t\s+(?:yet\s+)?(?:received|gotten|got|been\s+paid|arrived|come)|did\s?n[o'’]?t\s+(?:receive|get|arrive)|still\s+(?:waiting|no\s|nothing)|never\s+(?:received|got|arrived)|where\s+is\s+my|missing\s+(?:reward|payout|payment|prize)/i
export function signals(src: Source[], rows: string[]) {
  const index = new Map(rows.map((r, i) => [r, i]))
  const named = new Set<number>()
  let missing = 0
  for (const doc of src) {
    if (!unpaid.test(doc.excerpt)) continue
    missing++
    for (const ref of doc.refs || []) {
      const row = index.get(ref)
      if (row !== undefined) named.add(row)
    }
  }
  return { missing, named: [...named].sort((a, b) => a - b) }
}
// The same short mark the server puts on a post that names a wallet. The roster itself stays in the browser.
export async function rowMark(address: string) {
  const bytes = new TextEncoder().encode('tao-office:' + address.trim().toLowerCase())
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return [...hash.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Terms the model read from the announcement. A figure is kept only when the text itself shows it,
// so a number the model made up never reaches the comparison.
export type Tier = { label: string; winners: number | null; each: number | null }
export type Terms = { tiers: Tier[]; total: number | null; token: string; quote: string }
const words = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
export function checkTerms(res: string, source: string): Terms {
  let obj: Record<string, unknown> = {}
  try {
    obj = JSON.parse(
      res
        .trim()
        .replace(/^\x60{3}(json)?\s*/i, '')
        .replace(/\s*\x60{3}$/, ''),
    )
  } catch {
    throw Error(tr('조건 형식이 맞지 않습니다.', 'The terms are not in the expected format.'))
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj))
    throw Error(tr('조건 형식이 맞지 않습니다.', 'The terms are not in the expected format.'))
  const text = source.normalize('NFKC').replace(/\s+/g, ' ')
  const flat = text.replace(/(\d)[,，](?=\d{3}(?!\d))/g, '$1').toLowerCase()
  const shown = (n: number) =>
    new RegExp('(^|[^\\d.])' + String(n).replace('.', '\\.') + '(?!\\d|\\.\\d)').test(flat) ||
    (Number.isInteger(n) && n <= 20 && new RegExp('\\b' + words[n - 1] + '\\b').test(flat))
  const number = (v: unknown, max: number) => {
    const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN
    return Number.isFinite(n) && n > 0 && n <= max && Math.abs(Math.round(n * 1e6) - n * 1e6) < 1e-3 ? n : null
  }
  const tiers: Tier[] = (Array.isArray(obj.tiers) ? obj.tiers : [])
    .slice(0, 8)
    .flatMap((raw): Tier[] => {
      if (!raw || typeof raw !== 'object') return []
      const item = raw as Record<string, unknown>
      const count = number(item.winners, 100000)
      // A single winner is usually implied ("1st place"), so only a larger count must stand in the text.
      const winners = count !== null && Number.isInteger(count) && (count === 1 || shown(count)) ? count : null
      const amount = number(item.each, 1e9)
      const each = amount !== null && shown(amount) ? amount : null
      if (winners === null && each === null) return []
      const label = typeof item.label === 'string' ? clean(item.label.replace(/[<>]/g, '').trim()).replace(/^(.{1,28})(?:\s[\s\S]*)?$/, '$1').slice(0, 28) : ''
      return [{ label, winners, each }]
    })
  const sum = number(obj.total, 1e12)
  const name = typeof obj.token === 'string' ? obj.token.trim() : ''
  const quote = typeof obj.quote === 'string' ? obj.quote.trim().replace(/\s+/g, ' ') : ''
  return {
    tiers,
    total: sum !== null && shown(sum) ? sum : null,
    token: /^[A-Za-z]{2,10}$/.test(name) && flat.includes(name.toLowerCase()) ? name.toUpperCase() : '',
    quote: quote.length <= 260 && quote.length > 5 && text.includes(quote) ? quote : '',
  }
}
// Compares the announced payouts with the roster, amount by amount. Each row says what the announcement
// promised and what the roster holds, and a gap is a sentence for the reviewer.
export function compareTerms(t: Terms, due: number[]) {
  const rows: { label: string; announced: string; roster: string; ok: boolean }[] = []
  const gaps: string[] = []
  // The announcement is quoted in its own unit. The roster and the chain are always native USDC.
  const unit = t.token || 'USDC'
  const count = (n: number, ko: string, one: string, many: string) => n + tr(ko, n === 1 ? one : many)
  const listed = new Map<number, number>()
  for (const v of due) listed.set(v, (listed.get(v) || 0) + 1)
  const priced = t.tiers.filter((x) => x.each !== null)
  const planned = new Map<number, number | null>()
  for (const tier of priced) {
    const key = Math.round(tier.each! * 1e6)
    const before = planned.get(key)
    planned.set(key, tier.winners === null || before === null ? null : (before || 0) + tier.winners)
  }
  if (due.length) {
    for (const [amount, winners] of planned) {
      const have = listed.get(amount) || 0
      const ok = winners === null ? have > 0 : have === winners
      rows.push({
        label: priced.find((x) => Math.round(x.each! * 1e6) === amount)?.label || '',
        announced: (winners === null ? '' : winners + ' × ') + units(amount) + ' ' + unit,
        roster: count(have, '행', ' row', ' rows'),
        ok,
      })
      if (!ok)
        gaps.push(
          tr(
            '공고의 ' + units(amount) + ' ' + unit + ' 지급은 ' + (winners ?? '1명 이상') + (winners === null ? '' : '명') + ', 명단은 ' + have + '행',
            'The announcement has ' +
              (winners === null ? 'payouts' : count(winners, '', ' payout', ' payouts')) +
              ' of ' +
              units(amount) +
              ' ' +
              unit +
              ' and the roster has ' +
              have,
          ),
        )
    }
    const other = planned.size ? due.filter((v) => !planned.has(v)).length : 0
    if (other)
      gaps.push(
        tr(
          '공고에 없는 금액의 명단 행 ' + other + '개',
          count(other, '', ' roster row has', ' roster rows have') + ' an amount the announcement does not list',
        ),
      )
    const people = t.tiers.every((x) => x.winners !== null) ? t.tiers.reduce((a, x) => a + x.winners!, 0) : 0
    if (people && !planned.size) {
      const ok = people === due.length
      rows.push({
        label: tr('당첨 인원', 'Winners'),
        announced: String(people),
        roster: count(due.length, '행', ' row', ' rows'),
        ok,
      })
      if (!ok)
        gaps.push(
          tr(
            '공고는 ' + people + '명, 명단은 ' + due.length + '행',
            'The announcement says ' + count(people, '', ' winner', ' winners') + ' and the roster has ' + due.length,
          ),
        )
    }
    if (t.total !== null) {
      const sum = due.reduce((a, b) => a + b, 0)
      const ok = Math.round(t.total * 1e6) === sum
      rows.push({
        label: tr('합계', 'Total'),
        announced: t.total + ' ' + unit,
        roster: units(sum) + ' USDC',
        ok,
      })
      if (!ok)
        gaps.push(
          tr(
            '공고 합계 ' + t.total + ' ' + unit + ', 명단 합계 ' + units(sum) + ' USDC',
            'The announcement totals ' + t.total + ' ' + unit + ' and the roster ' + units(sum) + ' USDC',
          ),
        )
    }
  }
  if (t.token && !/^(USDC?|USD)$/.test(t.token))
    gaps.push(
      tr(
        '공고의 지급 자산은 ' + t.token + '입니다. 이 점검은 Base의 네이티브 USDC만 읽습니다.',
        'The announcement pays in ' + t.token + '. This check reads native USDC on Base only.',
      ),
    )
  return { rows, gaps }
}
export const termsLine = (t: Terms) =>
  [
    ...t.tiers.map(
      (x) =>
        (x.label ? x.label + ' ' : '') +
        (x.winners === null ? '' : x.winners + (x.each === null ? tr('명', x.winners === 1 ? ' winner' : ' winners') : ' × ')) +
        (x.each === null ? '' : x.each + ' ' + (t.token || 'USDC')),
    ),
    t.total === null ? '' : tr('합계 ', 'total ') + t.total + ' ' + (t.token || 'USDC'),
  ]
    .filter(Boolean)
    .join(' · ')
export const clean = (s: string) =>
  s
    .replace(/0x[a-f0-9]{40,}/gi, tr('[주소]', '[address]'))
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, tr('[이메일]', '[email]'))
    .replace(/@\w+/g, tr('[계정]', '[account]'))
    .replace(/(^|\D)(?:\+?82[-. ]?|0)1[016789][-. ]?\d{3,4}[-. ]?\d{4}(?!\d)/g, '$1' + tr('[연락처]', '[phone]'))
export const sampleCopy = {
  leadKo: '참여해 주신 분들께 안내드립니다.',
  leadEn: 'A note for everyone who took part.',
  faqKo:
    '지급 내역은 어디서 확인하나요?\n참여한 지갑의 Base 네트워크에서 USDC 전송 기록을 확인해 주세요.',
  faqEn: 'Where can I check my reward?\nCheck your wallet’s USDC transfers on Base.',
  advice: '다음 공지에는 지갑에서 내역을 확인하는 방법과 비공개 문의 경로를 함께 적으세요.',
}
export type Copy = typeof sampleCopy
export const sampleCopyEn: Copy = {
  ...sampleCopy,
  advice:
    'In the next notice, explain how to check the transfer in a wallet and add a private support route.',
}
export function checkCopy(res: string): Copy {
  let obj: Record<string, unknown> = {}
  try {
    obj = JSON.parse(
      res
        .trim()
        .replace(/^\x60{3}(json)?\s*/i, '')
        .replace(/\s*\x60{3}$/, ''),
    )
  } catch {
    throw Error(tr('초안 형식이 맞지 않습니다.', 'The draft is not in the expected format.'))
  }
  const copy = { ...sampleCopy }
  for (const name of Object.keys(copy) as (keyof Copy)[]) {
    const v = obj?.[name]
    if (
      typeof v !== 'string' ||
      !v.trim() ||
      v.length > (name.startsWith('lead') ? 90 : 480) ||
      clean(v) !== v ||
      /[\u200B-\u200F\u202A-\u202E\u2060-\u206F<>]|(?:지급|발송|전송|입금|전달|수령|송금)\s*(?:끝|성공|마침|했|하였|되었습니다|됐다|받았|되었|마무리)|(?:모두|모든|다들|누구나|모든분).{0,12}(?:도착|받았|수령|갔|정산)|(?:every(?:body|one)|all (?:users|participants|winners|recipients)).{0,30}(?:got|received|rewarded)|(?:payments?|funds?|payouts?|rewards?|transfers?) (?:are |were |have been |have all been )?(?:done|made|successful|sent|delivered|received|processed)|[\d０-９]|완료|전원|모두 지급|지급(됐|되었|했습니다|을 마)|송금(됐|되었)|확정|보장|전액|마쳤|paid|complete|settled|guarantee|distributed|all sent|fully delivered|https?:|www\.|0x/i.test(
        v.normalize('NFKC'),
      )
    )
      throw Error(
        tr(
          '초안에 근거 밖의 숫자, 연락처, 링크 또는 지급 확정 표현이 있습니다.',
          'The draft has figures, contact details, links or payout claims beyond the evidence.',
        ),
      )
    copy[name] = v.trim()
  }
  return copy
}
export function overlap(jobs: Job[], logs: Transfer[]) {
  const keys = new Set(logs.map((x) => x.key))
  return jobs
    .filter(
      (j) =>
        (j.mode === '실시간' || j.mode === '온체인 대조') &&
        j.stage === '승인 완료' &&
        j.run?.terminal &&
        j.run?.logIds.some((key) => keys.has(key)),
    )
    .map((j) => j.title)
}
export function gate(args: {
  math: boolean
  exceptions: number
  chain: boolean
  official: boolean
  conflict: boolean
}) {
  return args.math && args.exceptions === 0 && args.chain && args.official && !args.conflict
}
export function actionSet(nets: number[]) {
  const ok = (v: number) => nets.includes(v)
  return {
    faq: ok(13) && ok(64),
    conditions: ok(22),
    pay: ok(19),
    notice: ok(19) && ok(22) && ok(64),
    memory: ok(75),
  }
}
export const publicTime = (iso: string, rule: string) => {
  if (!/utc/i.test(rule) || !/kst/i.test(rule)) return ''
  const d = new Date(iso),
    k = new Date(+d + 9 * 3600000)
  return (
    d.toISOString().slice(0, 16).replace('T', ' ') +
    ' UTC / ' +
    k.toISOString().slice(0, 16).replace('T', ' ') +
    ' KST'
  )
}
export function exportReport(j: Job, internal = true) {
  const r = j.run
  if (!internal) {
    const safeText = (s: string) =>
      clean(s)
        .replace(/https?:\/\/[^\s]+/gi, tr('[링크]', '[link]'))
        .replace(/[<>]/g, '')
    return [
      tr('# TAO Office · 파트너 대조 보고서', '# TAO Office · Partner reconciliation report'),
      modeLabel(j.mode) + ' · ' + stageLabel(j.stage),
      r?.at,
      r?.report ? safeText(r.report) : '',
      r?.ledger?.length
        ? tr('## 익명 대조표\n\n', '## Anonymized reconciliation table\n\n') +
          r.ledger.map(safeText).join('\n\n')
        : '',
      tr(
        '이 보고서는 제공한 거래 내역만 다룹니다. 명단의 신원이나 지갑 소유를 확인하지 않습니다.',
        'This report covers only the supplied transactions. It does not verify identity or wallet ownership.',
      ),
    ]
      .filter(Boolean)
      .join('\n\n')
  }
  return [
    '# ' + j.title,
    showDate(j.date) + ' · ' + modeLabel(j.mode) + ' · ' + stageLabel(j.stage),
    j.body,
    r ? tr('## 주소별 대조 결과\n\n', '## Reconciliation by address\n\n') + r.ledger.join('\n\n') : '',
    r?.official ? tr('## 공식 조건\n\n', '## Official terms\n\n') + r.official : '',
    internal && j.proof.length
      ? tr('## 근거 및 호출 기록\n\n', '## Evidence and call records\n\n') + j.proof.join('\n\n')
      : '',
    internal && r
      ? tr('## 실행 ID\n\n', '## Run ID\n\n') + r.key + ' · ' + r.at + '\n\n' + r.trace?.join('\n\n')
      : '',
    internal && j.revision?.length
      ? tr('## 결재 이력\n\n', '## Approval history\n\n') + j.revision.join('\n\n')
      : '',
  ]
    .filter(Boolean)
    .join('\n\n')
}
export const idFor = (i: number) => 'A' + String(i + 1).padStart(2, '0')
export function summaryLine(passed: boolean, n: number, covered: number, known: boolean) {
  const ko = passed
    ? '제공된 기록에서 대상 ' + n + '개 주소 모두 약속한 금액과 일치합니다.'
    : known
      ? '대상 ' +
        n +
        '개 주소 중 ' +
        covered +
        '개에서 약속액 이상을 확인했습니다. 전체 대조가 끝나면 다시 안내드릴게요.'
      : '지급 내역을 대조하고 있습니다. 확인 후 안내드릴게요.'
  const en = passed
    ? 'The supplied transfers match the promised amounts for all ' + n + ' addresses.'
    : known
      ? 'We verified at least the promised amount for ' +
        covered +
        ' of ' +
        n +
        ' addresses. The review is still in progress.'
      : 'We are reviewing the records before sharing a payout update.'
  return { ko, en }
}
export function stepsFor(r: Run) {
  return [
    [
      '참가자 공지',
      r.steps[0],
      tr('SN19 · 지급 대조 / ', 'SN19 · payout reconciliation / ') +
        (r.team.includes(22)
          ? tr('SN22 · 공식 조건', 'SN22 · official terms')
          : r.official.includes('예시 공고') || r.official.includes('sample announcement')
            ? tr('합성 공고', 'synthetic announcement')
            : tr('담당자 입력', 'entered by the operator')),
    ],
    ['자주 묻는 질문', r.steps[1], r.notes],
    ['파트너 보고서', r.steps[2], r.official],
    [
      '다음 회차 인계',
      r.rule,
      r.restoredRule
        ? tr('SN75 · 승인 기록에서 복원', 'SN75 · restored from the approved record')
        : tr('현재 오피스에서 적용', 'Applied in the current office'),
    ],
  ].filter((v) => v[1])
}

// The private file uses a one-based roster row (zero denotes an outside payment),
// a zero-based index in logIds, and the raw integer USDC amount. Never store addresses.
export function linkLogs(
  addresses: string[],
  logs: Transfer[],
  ids: string[],
): [number, number, number][] {
  const rows = new Map(addresses.map((a, i) => [a.toLowerCase(), i + 1]))
  const events = new Map(ids.map((key, i) => [key.toLowerCase(), i]))
  const seen = new Set<number>()
  const links: [number, number, number][] = []
  for (const t of logs) {
    const id = events.get(t.key.toLowerCase())
    if (id === undefined || seen.has(id) || !Number.isSafeInteger(t.amount) || t.amount < 1) continue
    links.push([rows.get(t.to.toLowerCase()) || 0, id, t.amount])
    seen.add(id)
  }
  return links
}

// Cross-references are derived from the frozen output, including after a new session.
export function evidenceIndex(r: Run) {
  const links: typeof r.allocations = r.allocations || []
  const evidence = [
    { id: 'terms', value: r.official },
    { id: 'questions', value: r.notes },
    { id: 'rule', value: r.rule },
    ...r.ledger.map((v, i) => ({
      id: 'row.' + idFor(i),
      value: v,
      events: links.filter(([n]) => n === i + 1).map(([, i]) => 'event.' + i),
    })),
    ...r.logIds.map((v, i) => ({
      id: 'event.' + i,
      value: v,
      amountMicro: links.find(([, index]) => index === i)?.[2],
    })),
  ]
  const rows = r.ledger.map((_, i) => 'row.' + idFor(i))
  const events = r.logIds.map((_, i) => 'event.' + i)
  const claims = [
    {
      claim_id: 'announcement',
      text: r.steps[0],
      evidence_ids: ['terms', ...rows, ...events, ...(r.rule ? ['rule'] : [])],
    },
    { claim_id: 'faq', text: r.steps[1], evidence_ids: ['questions'] },
    { claim_id: 'partner', text: r.report, evidence_ids: ['terms', ...rows, ...events] },
    { claim_id: 'handoff', text: r.rule, evidence_ids: ['rule'] },
  ].filter((x) => x.text)
  return {
    claims,
    evidence: evidence.filter((x) => x.value || claims.some((c) => c.evidence_ids.includes(x.id))),
  }
}
