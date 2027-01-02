'use client'
import { useState, useMemo, useEffect } from 'react'
import {
  ScanLine,
  ShieldCheck,
  TriangleAlert,
  ClipboardCheck,
  FlaskConical,
  Radio,
  RotateCw,
  Info,
  ArrowRight,
  BookOpen,
  RefreshCw,
} from 'lucide-react'
import { Sheet, Desk, Notice, Field, err, Busy, DD } from './common'
import { date, uid, rulesFor, catalog, nets, Transfer, Job, reconcile, Run, Staff } from './studio'
import { Portrait } from './room'
import type { Source } from '../lib/providers'
import {
  type Copy,
  type Terms,
  checkCopy,
  checkTerms,
  compareTerms,
  termsLine,
  signals,
  rowMark,
  clean,
  publicTime,
  gate,
  idFor,
  sampleAddrs,
  sample,
  units,
  topics,
  parseRoster,
  overlap,
  sampleCopy,
  sampleCopyEn,
  fakeSocial,
  fakeSocialEn,
  summaryLine,
  actionSet,
  linkLogs,
} from './audit'
import { Memos, Ledger, RunPanel } from './reviewData'
import { tr, english, modeLabel } from './lang'
import { maskText, serverText } from './english'
import { findPayout, readTransfers, type Issue } from './ledger'
const cases = ['중복 지급', '정상 지급', '영수증 중복', '확정 대기', '명단 외 지급']
const casesEn = [
  'Double payment',
  'Exact match',
  'Repeated receipt',
  'Pending finality',
  'Off-roster payment',
]
const label = ['문의 수집', '공고 확인', '지급 대조', '문안 작성', '규칙 인계']
const labelEn = [
  'Collect questions',
  'Check announcement',
  'Reconcile payouts',
  'Write copy',
  'Hand off rule',
]
const steps = [
  '문의 분석과 FAQ를 제외했어요.',
  '공식 지급 조건을 확인할 수 없어요.',
  '실제 지급 여부를 판단할 수 없어요.',
  '대조표는 남고 공지 작성은 중단돼요.',
  '지난 규칙을 읽거나 다음 회차로 넘기지 않아요.',
]
const stepsEn = [
  'Question analysis and the FAQ are left out.',
  'The official payout terms cannot be confirmed.',
  'Actual payouts cannot be judged.',
  'The reconciliation table stays and notice writing stops.',
  'The last rule is not read or passed to the next round.',
]
const demoNotes = [
  'A01이 20 USDC를 받았고 A10 기록은 없어요.',
  '10개 주소가 각각 약속한 금액을 받았어요.',
  '같은 로그를 한 번 제외했어요. A10 지급은 미확인입니다.',
  'A10의 거래가 아직 확정되지 않았어요.',
  'A11은 명단 밖의 주소예요. A10의 기록은 없어요.',
]
const demoNotesEn = [
  'A01 received 20 USDC and A10 has no record.',
  'Each of the 10 addresses received the promised amount.',
  'The same log was excluded once. The A10 payout is unconfirmed.',
  'The A10 transaction is not finalized yet.',
  'A11 is an address outside the roster. A10 has no record.',
]
function Agents({
  demo,
  active,
  choose,
  people,
  netStatus,
  marks,
}: {
  demo: boolean
  active: number[]
  choose: (n: number[]) => void
  people: Staff[]
  netStatus: (n: number) => boolean | undefined
  marks: Record<number, string>
}) {
  return (
    <div className="subnets assignments">
      {nets.map((n, i) => {
        const agent = people.find((s) => s.tools.includes(n)),
          enabled = demo ? active.includes(n) : netStatus(n)
        const state = demo
          ? enabled
            ? tr('켜짐', 'On')
            : tr('꺼짐', 'Off')
          : marks[n] || (enabled ? tr('대기', 'Ready') : tr('미설정', 'Not set up'))
        return (
          <button
            key={n}
            className={enabled ? 'netOn' : ''}
            aria-pressed={!!enabled}
            disabled={!demo}
            title={agent?.name + ' · ' + catalog[i][0]}
            onClick={() => choose(enabled ? active.filter((x) => x !== n) : [...active, n])}
          >
            <span className="flex faceName">
              {agent ? <Portrait p={agent} size={23} /> : <Info size={15} />}
              <b>{agent?.name || tr('미배정', 'Unassigned')}</b>
            </span>
            <span>{(english() ? labelEn : label)[i]}</span>
            <small>
              SN{n} · {state}
            </small>
          </button>
        )
      })}
    </div>
  )
}
export function Campaign({
  d,
  close,
  show,
  open,
}: {
  d: Desk
  close: () => void
  show: (j: Job) => void
  open?: 'demo' | 'real'
}) {
  const [mode, toggle] = useState(open === 'real' || (!open && d.live) ? 'live' : 'demo'),
    demo = mode === 'demo'
  // Outside live mode the real tab still reads transfers. The public SN19 RPC needs no key and
  // answers the browser directly, so this also works in the standalone demo.
  const chain = !demo && !d.live,
    full = !demo && !chain
  const [example, setExample] = useState<{ hash: string; block: number }>(),
    [form, showForm] = useState(true)
  const [idx, choose] = useState(0),
    [on, enable] = useState<number[]>([...nets])
  const [query, querySet] = useState(''),
    [domain, domainSet] = useState(''),
    [sender, senderSet] = useState(''),
    [add, setAdd] = useState(''),
    [tx, setTx] = useState(''),
    [qty, price] = useState('10'),
    [days, period] = useState(7)
  // The payout period starts as the last 30 days, so a recent campaign needs no typing here.
  const kst = (t: number) => new Date(t + 9 * 3600000).toISOString().slice(0, 16)
  const [start, from] = useState(() => kst(Date.now() - 30 * 86400000)),
    // The end is the last minute of today in KST, so a payout sent after this opened is still inside.
    [end, until] = useState(() => kst(Date.now()).slice(0, 11) + '23:59')
  const [busy, pending] = useState(''),
    [error, alert] = useState(''),
    [marks, flag] = useState<Record<number, string>>({})
  const [source, put] = useState<Partial<Record<number, Source[]>>>({}),
    [traces, trace] = useState<string[]>([]),
    [receipts, setLogs] = useState<Transfer[]>([]),
    [alerts, issues] = useState<string[]>([])
  const [checked, stamp] = useState(false),
    [late, setLate] = useState(0),
    [copy, write] = useState<Copy>(),
    [runId, fresh] = useState(() => uid()),
    [at, time] = useState(() => new Date().toISOString())
  const [terms, term] = useState(false),
    [ref, link] = useState(''),
    [manual, manualMode] = useState(false),
    [notes, note] = useState(''),
    [consent, agree] = useState(false)
  const [remote, restore] = useState(''),
    [apply, setApply] = useState(true)
  // Terms that SN64 read from the chosen announcement, and the marks that link a post to a roster row.
  const [read, setRead] = useState<Terms>(),
    [readTrace, traceRead] = useState(''),
    [waived, waive] = useState(false),
    [rowMarks, setRowMarks] = useState<string[]>([])
  const previous = d.data.jobs.find(
    (j) => j.archive && j.stage === '승인 완료' && j.rule && j.mode === '실시간',
  )
  const rows = useMemo(
    () =>
      demo ? sampleAddrs.map((address) => ({ address, amount: 10000000 })) : parseRoster(add, qty) || [],
    [add, qty, demo],
  )
  const addr = rows.map((r) => r.address),
    due = rows.map((r) => r.amount),
    logs = demo ? sample(idx) : receipts
  const can = (n: number) =>
    demo
      ? on.includes(n)
      : chain
        ? n === 19
        : !!(d.live && d.configs[n] && d.data.people.some((p) => p.tools.includes(n)))
  // The official site is a domain, or the link of the announcement itself.
  const site = (() => {
    const typed = domain.trim()
    try {
      const u = new URL(/^https?:\/\//i.test(typed) ? typed : 'https://' + typed)
      const host = u.hostname.toLowerCase().replace(/^www\./, '')
      if (!/^[a-z0-9][a-z0-9.-]+\.[a-z]{2,}$/.test(host)) return null
      return { host, page: u.pathname.length > 1 || u.search ? u.href : '' }
    } catch {
      return null
    }
  })()
  const plan = actionSet(on)
  const math = reconcile(addr, due, logs)
  const officialDoc = source[22]?.find((o) => o.url === ref && o.full)
  useEffect(() => {
    if (!full) return
    let current = true
    Promise.all(rows.map((r) => rowMark(r.address)))
      .then((m) => current && setRowMarks(m))
      .catch(() => current && setRowMarks([]))
    return () => {
      current = false
    }
  }, [rows, full])
  const announced = read && !manual && officialDoc ? compareTerms(read, due) : { rows: [], gaps: [] }
  // A difference between the announcement and the roster holds the notice until the reviewer writes why
  // and says so. The note alone is not enough, because it is also where a choice of version is explained.
  const gapKey = announced.gaps.join('|')
  useEffect(() => waive(false), [gapKey])
  const explained = waived && !!notes.trim()
  const openGaps = explained ? [] : announced.gaps
  // In a chain-only check the roster the operator typed is the promise being checked.
  const official = demo
    ? plan.conditions
    : chain
      ? rows.length > 0
      : terms && !!(manual ? notes.trim() : officialDoc)
  const known = demo ? plan.conditions && plan.pay : checked
  const conflicts = demo ? [] : overlap(d.data.jobs, logs)
  const pass = gate({
    chain: known,
    official,
    math: math.eligible,
    exceptions: demo ? +(idx === 3) : alerts.length + openGaps.length,
    conflict: conflicts.length > 0,
  })
  const mismatch = math.paid.filter((x, i) => x !== due[i]).length
  const problems = demo
    ? (english() ? demoNotesEn : demoNotes)[idx]
    : [
        ...alerts,
        ...openGaps,
        conflicts.length
          ? tr(
              '이미 승인한 기록과 중복 · ' + conflicts.length + '건',
              conflicts.length +
                (conflicts.length === 1
                  ? ' overlap with an approved record'
                  : ' overlaps with approved records'),
            )
          : '',
        math.extra
          ? tr(
              '명단 외 지급 ' + math.extra + '건',
              math.extra + (math.extra === 1 ? ' off-roster payment' : ' off-roster payments'),
            )
          : '',
        math.conflicts || math.invalid
          ? tr('로그 형식 오류 또는 충돌', 'Malformed or conflicting logs')
          : '',
        mismatch
          ? tr(
              '금액 미일치 ' + mismatch + '개',
              mismatch + (mismatch === 1 ? ' amount mismatch' : ' amount mismatches'),
            )
          : '',
        !official ? tr('공식 조건 확인 대기', 'Official terms not confirmed yet') : '',
      ]
        .filter(Boolean)
        .join(' · ') ||
      (chain
        ? tr('제출된 거래만 확인했어요.', 'Only the submitted transactions were checked.')
        : late
          ? tr(
              '제출된 거래만 확인했어요. 오래된 거래 ' + late + '건은 블록 시각을 읽지 못해 기간은 대조하지 않았습니다.',
              'Only the submitted transactions were checked. The block time of ' +
                late +
                (late === 1 ? ' older transaction' : ' older transactions') +
                ' could not be read, so the period was not checked for ' +
                (late === 1 ? 'it.' : 'them.'),
            )
          : tr(
              '지정한 기간과 제출된 거래만 확인했어요.',
              'Only the given period and the submitted transactions were checked.',
            ))
  const status = pass
    ? tr('전원 지급 근거 확인', 'Payout evidence confirmed for all')
    : known
      ? tr('전원 완료 공지 보류', 'Hold the all-paid announcement')
      : tr('추가 검증 필요', 'More verification needed')
  const { ko, en } = summaryLine(pass, addr.length, math.covered, known)
  const list = demo ? (plan.faq ? (english() ? fakeSocialEn : fakeSocial) : []) : source[13] || []
  const clusters = topics(list)
  const heard = signals(list, demo ? addr : rowMarks)
  const chainSays = (i: number) =>
    !known
      ? tr('지급 대조 전', 'not reconciled yet')
      : math.paid[i] >= due[i]
        ? tr('체인에서 ' + units(math.paid[i]) + ' USDC 수령 확인', 'chain shows ' + units(math.paid[i]) + ' USDC received')
        : math.paid[i]
          ? tr('체인에서 일부만 확인', 'chain shows only part of it')
          : tr('체인에 수령 기록 없음', 'no receipt on chain')
  const notes13 = list.length
    ? list.length +
      tr('개 게시물 · ', list.length === 1 ? ' post · ' : ' posts · ') +
      (clusters.map((t) => t.label + ' ' + t.count + tr('건', '')).join(' / ') ||
        tr('확인한 질문 없음', 'No questions found')) +
      (clusters[0] ? tr('\n대표 문의 · ', '\nTop question · ') + clusters[0].example : '') +
      (heard.missing
        ? tr('\n지급을 못 받았다는 글 · ', '\nPosts saying a payout has not arrived · ') +
          heard.missing +
          heard.named
            .slice(0, 12)
            .map((i) => '\n' + idFor(i) + tr(' · 글에서 지목됨 · ', ' · named in a post · ') + chainSays(i))
            .join('') +
          (heard.named.length > 12 ? tr('\n그 밖에 ', '\nand ') + (heard.named.length - 12) + tr('행', ' more') : '')
        : '')
    : demo
      ? tr('문의 수집 꺼짐', 'Question collection is off')
      : source[13]
        ? tr('확인한 문의 없음', 'No questions found')
        : tr('문의 분석 없음', 'No question analysis')
  const conditions = demo
    ? tr(
        'Orbit Days · 10 USDC × 10개 주소 · 예시 공고',
        'Orbit Days · 10 USDC × 10 addresses · sample announcement',
      )
    : chain
      ? tr('운영자가 입력한 명단 · ', 'Roster entered by the operator · ') +
        addr.length +
        tr('개 주소 · 약속 합계 ', (addr.length === 1 ? ' address' : ' addresses') + ' · promised total ') +
        units(due.reduce((a, b) => a + b, 0)) +
        ' USDC'
      : manual
        ? tr('운영자 수동 입력 · ', 'Entered by the operator · ') + clean(notes)
      : officialDoc
        ? officialDoc.url +
          '\n' +
          officialDoc.excerpt.slice(0, 440) +
          (read
            ? tr('\nSN64가 읽은 조건 · ', '\nTerms read by SN64 · ') +
              (termsLine(read) || tr('금액이나 인원을 찾지 못함', 'no amount or headcount found')) +
              (announced.gaps.length
                ? tr('\n명단과 다른 점 · ', '\nDifferences from the roster · ') + announced.gaps.join(' · ')
                : '')
            : '') +
          (notes.trim()
            ? tr('\n선택 이유 · ', '\nReason for the choice · ') + clean(notes.trim()).slice(0, 200)
            : '')
        : tr('공식 도메인 자료 미확인', 'No material confirmed on the official domain')
  const ledger = math.paid.map(
    (v, i) =>
      idFor(i) +
      tr(' · 약속 ', ' · promised ') +
      units(due[i]) +
      tr(' / 확인 ', ' / observed ') +
      units(v) +
      tr(' / 인정 ', ' / credited ') +
      units(Math.min(v, due[i])) +
      ' USDC',
  )
  const rule = apply && (demo ? can(75) : true) ? remote || rulesFor(d.data, full)[0] || '' : ''
  const template = english() ? sampleCopyEn : sampleCopy
  // A chain-only check has no model to write the copy, so the notice uses the fixed wording.
  const style = demo ? (can(64) ? template : undefined) : chain ? template : copy
  const stampText = publicTime(at, rule)
  const notice = style
    ? (english() ? [style.leadEn, en, stampText] : [style.leadKo, ko, '', style.leadEn, en, stampText])
        .join('\n')
        .trim()
    : ''
  const faq = style && clusters.length ? tr(style.faqKo + '\n\n' + style.faqEn, style.faqEn) : ''
  const partner = known
    ? tr('약속액과 일치한 주소 ', 'Addresses matching the promised amount · ') +
      math.exact +
      ' / ' +
      addr.length +
      tr('\n고유 로그 ', '\nUnique logs · ') +
      math.count +
      tr('건 · 합계 ', ' · total ') +
      units(math.total) +
      tr(' USDC · 인정액 ', ' USDC · credited ') +
      units(math.recognized) +
      ' USDC\n' +
      problems +
      (heard.missing
        ? tr(
            '\n지급을 못 받았다는 글 ' + heard.missing + '건을 공지 전에 확인하세요.',
            '\n' +
              heard.missing +
              (heard.missing === 1 ? ' post says' : ' posts say') +
              ' a payout has not arrived. Read ' +
              (heard.missing === 1 ? 'it' : 'them') +
              ' before announcing.',
          )
        : '') +
      (style ? '\n\n' + style.advice : '')
    : tr('검증 보류', 'Verification on hold')
  const output = [
    (demo
      ? tr('[합성 시연] ', '[Synthetic demo] ')
      : chain
        ? tr('[온체인 대조] ', '[On-chain check] ')
        : tr('[제출 자료 검토] ', '[Submitted material review] ')) +
      (demo ? 'Orbit Days' : query.trim() || tr('지급 대조', 'Payout check')),
    status,
    notice,
    faq ? 'FAQ\n' + faq : '',
    tr('파트너 메모\n', 'Partner memo\n') + partner,
  ]
    .filter(Boolean)
    .join('\n\n')
  const evidence = demo
    ? [
        'SN13 · ' + notes13,
        'SN22 · ' + conditions,
        'SN19 · ' + problems,
        tr('SN64 · 한영 공지 초안', 'SN64 · Notice draft') + (faq ? tr(' 및 FAQ', ' and FAQ') : ''),
        'SN75 · ' +
          (rule
            ? tr('팀 규칙 시연 · ', 'Team rule demo · ') + rule
            : tr('승인 후 다음 업무에 인계', 'Handed to the next task after approval')),
      ].filter((v, i) => can(nets[i]))
    : [...traces, ...(read && readTrace ? [readTrace] : [])]
  const team = demo
    ? []
    : [
        ...(clusters.length && copy ? [13] : []),
        ...(official && !manual && !chain ? [22] : []),
        ...(checked && math.count ? [19] : []),
        ...(copy ? [64] : []),
        ...(remote && apply ? [75] : []),
      ]
  const logIds = known ? [...new Set(logs.map((v) => v.key))] : []
  const run: Run = {
    key: runId,
    at,
    team,
    ledger: known ? ledger : [],
    logIds,
    allocations: linkLogs(addr, logs, logIds),
    official:
      demo && !plan.conditions
        ? tr('공고 미확인', 'Announcement not confirmed')
        : conditions.slice(0, 1800),
    domain: demo ? '' : site?.host || '',
    notes: notes13.slice(0, 2400),
    rule,
    steps: [notice, faq, partner],
    report: partner,
    terminal: pass,
    restoredRule: !demo && !!remote && apply,
    trace: evidence.map((v) => v.slice(0, 800)),
  }
  function mark(n: number, s: string) {
    flag((o) => ({ ...o, [n]: s }))
  }
  function record(n: number, s: string) {
    trace((a) => [...a.filter((v) => !v.startsWith('SN' + n + ' ·')), 'SN' + n + ' · ' + s].slice(-24))
  }
  function invalidate() {
    write(undefined)
    alert('')
    mark(64, '')
    trace((t) => t.filter((v) => !v.startsWith('SN64')))
    fresh(uid())
    time(new Date().toISOString())
  }
  function edits() {
    stamp(false)
    setLate(0)
    term(false)
    invalidate()
    setLogs([])
    issues([])
    mark(19, '')
    trace((t) => t.filter((v) => !v.startsWith('SN19')))
  }
  function reset() {
    edits()
    put({})
    setRead(undefined)
    link('')
    restore('')
    trace([])
    flag({})
  }
  function switchMode(m: string) {
    if (m !== mode) {
      agree(false)
      reset()
      toggle(m)
    }
  }
  async function recall() {
    if (!can(75)) return
    restore('')
    invalidate()
    pending(tr('이전 승인 규칙 불러오는 중', 'Loading the previously approved rule'))
    try {
      // An office that holds the approved copy checks the stored one against it. An office without one,
      // such as a new device, takes the newest stored record, which the server checks against its hash.
      const r = await d.request('archive', previous ? { id: previous.archive } : { latest: true })
      if (previous && r.record.rule !== previous.rule)
        throw Error(
          tr(
            '저장된 규칙이 이전 승인본과 다릅니다.',
            'The stored rule differs from the previously approved copy.',
          ),
        )
      if (!r.record.rule) throw Error(tr('저장된 기록에 규칙이 없습니다.', 'The stored record has no rule.'))
      restore(r.record.rule)
      record(
        75,
        'Hippius · GET · ' +
          r.time +
          'ms · ' +
          r.id.slice(0, 12) +
          (previous ? '' : tr(' · 사본이 없는 오피스로 복원', ' · restored into an office with no copy')),
      )
      mark(75, tr('복원', 'Restored'))
    } catch (e) {
      alert(err(e))
      mark(75, tr('실패', 'Failed'))
      record(75, err(e))
    } finally {
      pending('')
    }
  }
  async function fetchSources(tasks: number[]) {
    if (
      !query.trim() ||
      (tasks.includes(22) && !site)
    ) {
      alert(
        tr(
          '행사명과 공식 도메인을 확인하세요. bittensor.com 같은 도메인이나 공고의 링크를 넣을 수 있어요.',
          'Check the event name and the official domain. Enter a domain such as bittensor.com, or the link of the announcement.',
        ),
      )
      return
    }
    if (tasks.includes(22)) {
      term(false)
      link('')
      setRead(undefined)
    }
    invalidate()
    await Promise.all(
      tasks.map(async (n) => {
        if (!can(n)) return
        mark(n, tr('조회 중', 'Looking up'))
        put((x) => ({ ...x, [n]: undefined }))
        try {
          const r = await d.request('tools', {
            net: n,
            query: query.trim(),
            ...(n === 22 ? { domain: site!.host, ...(site!.page ? { page: site!.page } : {}) } : { days }),
          })
          const found = r.result as Source[]
          const data = english() ? found.map((v) => ({ ...v, title: maskText(serverText(v.title)), excerpt: maskText(v.excerpt) })) : found
          put((x) => ({ ...x, [n]: data }))
          const meta = r.info || {}
          mark(
            n,
            data.length
              ? data.length + tr('건', data.length === 1 ? ' result' : ' results')
              : tr('없음', 'None'),
          )
          record(
            n,
            catalog[n === 13 ? 0 : 1][0] +
              ' · ' +
              (n === 13
                ? 'OnDemandData / ' + days + tr('일', days === 1 ? ' day' : ' days')
                : 'Search + Extract') +
              ' · ' +
              data.length +
              tr('건 · ', (data.length === 1 ? ' result' : ' results') + ' · ') +
              r.at +
              ' · ' +
              r.time +
              'ms' +
              (meta.cost != null
                ? tr(' · 제공사 $', ' · provider $') + meta.cost.toFixed(5)
                : tr(' · 비용 미집계', ' · cost not tracked')) +
              (meta.requestId ? ' · ' + meta.requestId : ''),
          )
        } catch (e) {
          mark(n, tr('실패', 'Failed'))
          record(n, err(e))
          alert((o) => o + ' SN' + n + ' · ' + err(e))
        }
      }),
    )
  }
  async function validate() {
    const hashes = tx.split(/[\s,]+/).filter(Boolean)
    const f = Math.floor(new Date(start + '+09:00').getTime() / 1000),
      u = Math.floor(new Date(end + '+09:00').getTime() / 1000) + 59
    if (
      !addr.length ||
      !/^0x[a-f0-9]{40}$/i.test(sender.trim()) ||
      /^0x0+$/i.test(sender.trim()) ||
      addr.includes(sender.trim().toLowerCase()) ||
      !hashes.length ||
      hashes.length > 12 ||
      !hashes.every((t) => /^0x[a-f0-9]{64}$/i.test(t)) ||
      !f ||
      !u ||
      f > u
    ) {
      alert(
        tr(
          '중복 없는 명단과 금액, 별도 지급자, 거래 해시 1~12개, 시작·종료 시각을 확인하세요.',
          'Check the roster and amounts for duplicates, a separate payer, 1 to 12 transaction hashes, and the start and end times.',
        ),
      )
      return
    }
    mark(19, tr('대조 중', 'Reconciling'))
    try {
      const r = await d.request('tools', { net: 19, hashes, sender: sender.trim(), from: f, until: u })
      const a = r.result as {
        issues: string[]
        logs: Transfer[]
        finalized: number
        duplicates: number
        blocks: number[]
        untimed?: number
      }
      issues(english() ? a.issues.map(serverText) : a.issues)
      setLogs(a.logs)
      setLate(a.untimed || 0)
      stamp(true)
      mark(19, a.issues.length ? tr('점검', 'Needs review') : tr('대조', 'Reconciled'))
      record(
        19,
        'Blockmachine · Base 8453 · eth_chainId / eth_getBlockByNumber / eth_getTransactionReceipt' +
          tr(' · 확정 ', ' · finalized ') +
          a.finalized +
          tr(' · 블록 ', ' · blocks ') +
          a.blocks.join(', ') +
          (a.untimed
            ? tr(
                ' · 키 없이 볼 수 있는 범위보다 오래된 거래 ' + a.untimed + '건은 블록 시각 미확인, 기간 대조 제외',
                ' · block time not read for ' + a.untimed + ' older than the keyless range, so the period was not checked for ' + (a.untimed === 1 ? 'it' : 'them'),
              )
            : '') +
          tr(' · 중복 입력 제외 ', ' · duplicate inputs excluded ') +
          a.duplicates +
          tr('건 · ', ' · ') +
          r.at +
          ' · ' +
          r.time +
          tr('ms · 비용 미집계', 'ms · cost not tracked'),
      )
    } catch (e) {
      mark(19, tr('실패', 'Failed'))
      record(19, err(e))
      alert((o) => o + ' SN19 · ' + err(e))
    }
  }
  const issueText = (v: Issue) =>
    tr('거래 ', 'Transaction ') +
    v.at +
    ' · ' +
    {
      pending: tr('확정 대기', 'waiting for finality'),
      block: tr('블록 정보 불일치', 'block details do not match'),
      period: tr('지급 기간 밖이거나 시각 확인 불가', 'outside the payout period, or its time could not be read'),
      empty: tr('이 지급자가 보낸 USDC 전송 없음', 'no USDC transfer from this payer'),
      failed: tr('실패한 거래이거나 조회 불가', 'failed, or could not be read'),
    }[v.code]
  // Chain-only check. The browser asks the public SN19 RPC itself, so no server or key is needed.
  async function readChain(given?: { tx: string; sender: string; listed: number }) {
    const hashes = (given?.tx ?? tx).split(/[\s,]+/).filter(Boolean)
    const payer = (given?.sender ?? sender).trim()
    if (
      !(given?.listed ?? addr.length) ||
      !/^0x[a-f0-9]{40}$/i.test(payer) ||
      /^0x0+$/i.test(payer) ||
      (!given && addr.includes(payer.toLowerCase())) ||
      !hashes.length ||
      hashes.length > 12 ||
      !hashes.every((t) => /^0x[a-f0-9]{64}$/i.test(t))
    ) {
      alert(
        tr(
          '중복 없는 명단과 금액, 별도 지급자, 거래 해시 1~12개를 확인하세요.',
          'Check the roster and amounts for duplicates, a separate payer, and 1 to 12 transaction hashes.',
        ),
      )
      return
    }
    pending(tr('SN19 공개 RPC에서 전송 기록을 읽는 중', 'Reading the transfers through the public SN19 RPC'))
    alert('')
    mark(19, tr('대조 중', 'Reconciling'))
    try {
      const a = await readTransfers(hashes, payer)
      issues(a.issues.map(issueText))
      setLogs(a.logs)
      stamp(true)
      // The result is what matters now, so the long form folds away.
      showForm(false)
      mark(19, a.issues.length ? tr('점검', 'Needs review') : tr('대조', 'Reconciled'))
      record(
        19,
        'Blockmachine · Base 8453 · ' +
          tr('키 없는 공개 RPC · 브라우저 직접 조회', 'public RPC without a key · read by the browser') +
          ' · eth_chainId / eth_getBlockByNumber / eth_getTransactionReceipt' +
          tr(' · 확정 ', ' · finalized ') +
          a.finalized +
          tr(' · 블록 ', ' · blocks ') +
          a.blocks.join(', ') +
          (a.times.length
            ? tr(' · 블록 시각 ', ' · block time ') +
              [...new Set(a.times)].map((t) => new Date(t * 1000).toISOString().slice(0, 19) + 'Z').join(' ~ ')
            : '') +
          (a.untimed
            ? tr(
                ' · 키 없이 볼 수 있는 범위보다 오래된 거래 ' + a.untimed + '건은 블록 시각 미확인',
                ' · block time not read for ' + a.untimed + ' older than the keyless range',
              )
            : '') +
          tr(' · 중복 입력 제외 ', ' · duplicate inputs excluded ') +
          a.duplicates +
          tr('건 · ', ' · ') +
          new Date().toISOString() +
          ' · ' +
          a.ms +
          'ms',
      )
    } catch {
      const text = tr(
        '공개 RPC에 연결하지 못했어요. 잠시 후 다시 시도하세요.',
        'Could not reach the public RPC. Please try again shortly.',
      )
      mark(19, tr('실패', 'Failed'))
      record(19, text)
      alert('SN19 · ' + text)
    } finally {
      pending('')
    }
  }
  // Fills the form with a real batch transfer that just happened on Base, then reconciles it.
  async function loadExample() {
    pending(tr('Base에서 방금 일어난 묶음 지급을 찾는 중', 'Looking for a recent batch payout on Base'))
    alert('')
    try {
      const found = await findPayout()
      if (!found) {
        alert(
          tr(
            '최근 블록에서 예시로 쓸 묶음 지급을 찾지 못했어요. 잠시 후 다시 시도하세요.',
            'No batch payout to use as an example was found in recent blocks. Please try again shortly.',
          ),
        )
        return
      }
      edits()
      senderSet(found.sender)
      setTx(found.hash)
      setAdd(found.recipients.map((r) => r.to + ',' + units(r.amount)).join('\n'))
      setExample({ hash: found.hash, block: found.block })
      await readChain({ tx: found.hash, sender: found.sender, listed: found.recipients.length })
    } catch {
      alert(
        'SN19 · ' +
          tr(
            '공개 RPC에 연결하지 못했어요. 잠시 후 다시 시도하세요.',
            'Could not reach the public RPC. Please try again shortly.',
          ),
      )
    } finally {
      pending('')
    }
  }
  // Adds a winner the payer never paid, so the check has something to catch on real data.
  function addUnpaid() {
    const spare = Array.from({ length: 9 }, (_, i) => '0x' + '0'.repeat(38) + 'a' + (i + 1)).find(
      (a) => !addr.includes(a),
    )
    if (!spare || !rows.length) return
    setAdd(add.trim() + '\n' + spare + ',' + units(due[0]))
    invalidate()
  }
  async function collect(tasks: number[]) {
    if (!consent || !d.live) return
    if (tasks.includes(19)) edits()
    pending(tr('선택한 담당자가 근거를 확인하고 있어요.', 'The selected owners are checking the evidence.'))
    try {
      const tasks2 = tasks.filter((x) => x !== 19)
      await Promise.all([
        tasks2.length ? fetchSources(tasks2) : null,
        tasks.includes(19) && can(19) ? validate() : null,
      ])
    } finally {
      pending('')
    }
  }

  async function writeReport() {
    const p = d.data.people.find((x) => x.tools.includes(64))
    if (!p || !d.live || !can(64) || !official || !checked) return
    pending(tr('검증된 자료로 문안 작성 중', 'Writing copy from the verified material'))
    alert('')
    write(undefined)
    mark(64, tr('작성 중', 'Writing'))
    try {
      const info = clean(
        JSON.stringify({
          status,
          allowedSentence: tr(ko, en),
          questions: clusters,
          missingPayoutPosts: heard.missing,
          conditions: manual ? notes : officialDoc?.excerpt,
          at,
          rule,
        }),
      )
      const res = await d.talk(
        p,
        tr(
          '검토자가 쓸 초안을 JSON 객체 하나로만 답하세요. 키 leadKo, leadEn은 각각 짧은 한국어와 영어 첫인사입니다. faqKo와 faqEn에는 대표 질문과 확인 방법을 각 언어로, advice에는 파트너를 위한 개선안을 적으세요. 확인된 질문이 없으면 FAQ 값은 "N/A"로 쓰세요. 수치, 주소, URL, 임의의 문의 경로, 지급·정산에 대한 확정 표현은 넣지 마세요. 사실 확인 문장은 앱이 붙입니다. 서두는 각 80자 이하, 기타 값은 각 400자 이하입니다.',
          'Reply with a single JSON object only: a draft for the reviewer. The keys leadKo and leadEn are short opening greetings in Korean and in English. In faqKo and faqEn write the most common question and how to check it, in each language, and in advice write an improvement for the partner in English. If no question was confirmed, set the FAQ values to "N/A". Do not include figures, addresses, URLs, invented support routes, or definite statements about payout or settlement. The app adds the fact-check sentence. Each greeting is at most 80 characters and every other value at most 400 characters.',
        ),
        [],
        info,
        true,
      )
      const generated = checkCopy(res.text)
      write(generated)
      mark(64, tr('완료', 'Done'))
      record(
        64,
        (res.proof?.[0] || modeLabel(res.mode)).replace(/^SN64 · /, '') +
          ' · ' +
          p.name +
          ' · ' +
          modeLabel(res.mode) +
          tr(' · 비용 미집계', ' · cost not tracked'),
      )
    } catch (e) {
      mark(64, tr('보류', 'On hold'))
      record(64, err(e))
      alert(
        err(e) +
          tr(
            ' 원자료는 유지됩니다. 문안만 다시 요청할 수 있어요.',
            ' The source material is kept. You can request the copy again.',
          ),
      )
    } finally {
      pending('')
    }
  }
  // SN64 reads the announcement the reviewer chose. Only figures that stand in that text are kept.
  async function readTerms() {
    const p = d.data.people.find((x) => x.tools.includes(64))
    if (!p || !d.live || !can(64) || !officialDoc || !consent) return
    invalidate()
    setRead(undefined)
    pending(tr('공고에서 지급 조건을 읽는 중', 'Reading the payout terms from the announcement'))
    try {
      const res = await d.talk(
        p,
        tr(
          '참고 자료에서 지급 조건을 읽고 JSON 객체 하나로만 답하세요. 키는 tiers, total, token, quote입니다. tiers는 상금 등급마다 항목 하나를 둔 배열이고 각 항목은 label(몇 단어), winners(받는 사람 수, 없으면 null), each(한 사람이 받는 금액을 숫자로, 없으면 null)를 가집니다. total은 전체 금액을 숫자로, 없으면 null입니다. token은 지급 자산 이름(예: USDC), 없으면 빈 문자열입니다. quote는 조건이 적힌 문장 하나를 자료에서 그대로 옮긴 것, 없으면 빈 문자열입니다. 자료에 적힌 수치만 쓰고, 자료에 없으면 null로 두세요. 계산하거나 추정하거나 덧붙이지 마세요.',
          'Read the payout terms in the reference material and reply with a single JSON object only. The keys are tiers, total, token and quote. tiers is an array with one item for each prize level, and each item has label (a few words), winners (how many people receive it, or null) and each (the amount one person receives, as a number, or null). total is the whole amount as a number, or null. token is the asset named for payment, such as USDC, or an empty string. quote is one sentence copied exactly from the material that states the terms, or an empty string. Use only figures written in the material, and null where the material does not say. Do not calculate, estimate or add anything.',
        ),
        [],
        officialDoc.excerpt,
        true,
      )
      const found = checkTerms(res.text, officialDoc.excerpt)
      setRead(found)
      traceRead(
        'SN64 · ' +
          tr('공고에서 읽은 조건 · ', 'terms read from the announcement · ') +
          (termsLine(found) || tr('금액이나 인원을 찾지 못함', 'no amount or headcount found')) +
          ' · ' +
          (res.proof?.[0] || modeLabel(res.mode)).replace(/^SN64 · /, ''),
      )
    } catch (e) {
      alert(err(e))
    } finally {
      pending('')
    }
  }
  const tierAmount =
    read && read.tiers.length === 1 && read.tiers[0].each !== null ? String(read.tiers[0].each) : ''
  const blocked =
    !known ||
    (chain ? !official : !can(64) || (!demo && (!copy || !official || !consent || !query.trim())))
  function save() {
    if (blocked) return
    const j: Job = {
      id: uid(),
      title:
        (demo
          ? 'Orbit Days'
          : clean(query.trim()) || (chain ? tr('온체인 지급 대조', 'On-chain payout check') : tr('캠페인', 'Campaign'))) +
        ' · ' +
        status,
      date: date(),
      by: tr('캠페인 운영팀', 'Campaign operations team'),
      stage: '검토 대기',
      body: output,
      proof: [
        ...evidence,
        ...(!demo
          ? Object.values(source)
              .flat()
              .filter((v): v is Source => !!v && !!v.url)
              .slice(0, 14)
              .map((v) => v.title + ' ' + v.url)
          : []),
      ],
      mode: demo ? '합성 시연' : chain ? '온체인 대조' : '실시간',
      locked: !pass,
      run,
      participants: d.data.people
        .filter((x) => x.tools.some((n) => (demo ? on.includes(n) : team.includes(n))))
        .map((p) => p.id),
    }
    d.push(j)
    show(j)
  }
  const disabled = !!busy || blocked
  const all = [13, 22, 19].filter((n) => can(n) && !(manual && n === 22))
  const prev = can(75)
  return (
    <Sheet
      title={tr('캠페인 점검', 'Campaign check')}
      subtitle={tr(
        '참가자 공지와 지급 내역을 함께 검토해요.',
        'Review the participant notice together with the payout records.',
      )}
      wide
      icon={
        <span className="symbol">
          <ScanLine />
        </span>
      }
      onClose={() => {
        if (!busy) close()
      }}
    >
      <div className={'sheetBody auditBody' + (demo || chain ? ' sampleAudit' : '')}>
        <div className="seg">
          <button
            disabled={!!busy}
            className={demo ? 'selected' : ''}
            onClick={() => switchMode('demo')}
          >
            <FlaskConical />
            {tr('예시 체험', 'Try a sample')}
          </button>
          <button
            disabled={!!busy}
            className={!demo ? 'selected' : ''}
            onClick={() => switchMode('live')}
          >
            <Radio />
            {tr('실제 자료 대조', 'Check real records')}
          </button>
        </div>
        <div className="auditColumns">
          <div className="auditEvidence">
            {demo ? (
              <>
                <div className="ink-scenario">
                  <div>
                    <h3>Orbit Days</h3>
                    <small>{tr('1인당 10 USDC · 10명', '10 USDC each · 10 people')}</small>
                  </div>
                  <select
                    aria-label={tr('예시 사례', 'Sample case')}
                    value={idx}
                    onChange={(e) => {
                      choose(Number(e.target.value))
                      invalidate()
                    }}
                  >
                    {cases.map((n, i) => (
                      <option value={i} key={n}>
                        {english() ? casesEn[i] : n}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : chain ? (
              <>
                <p className="hint">
                  {tr(
                    'Base 메인넷 · 네이티브 USDC 전용 · 키 없이 SN19 공개 RPC를 브라우저가 직접 읽습니다. 거래 해시만 보내고 서명과 송금은 하지 않아요.',
                    'Base mainnet · native USDC only · the browser reads the public SN19 RPC directly, with no key. Only transaction hashes are sent. Nothing is signed or transferred.',
                  )}
                </p>
                <div className="chainStart">
                  <button className="primary slim" disabled={!!busy} onClick={loadExample}>
                    <Radio />
                    {tr('방금 일어난 실제 지급 불러오기', 'Load a live payout from Base')}
                  </button>
                  <small>
                    {tr(
                      '또는 아래에 지급자, 명단, 거래 해시를 직접 입력하세요.',
                      'Or enter your own payer, roster and transaction hashes below.',
                    )}
                  </small>
                </div>
                {example && (
                  <div className="note chainExample">
                    <span>
                      {tr('실제 체인 예시 · 블록 ', 'Live chain example · block ')}
                      {example.block.toLocaleString('en-US')} ·{' '}
                      <a
                        href={'https://basescan.org/tx/' + example.hash + '#eventlog'}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {example.hash.slice(0, 10) + '…' + example.hash.slice(-6)} BaseScan ↗
                      </a>
                      <br />
                      {tr(
                        '공개된 체인 기록이며 이 오피스의 캠페인이 아닙니다. 명단은 이 거래에서 만들었어요.',
                        'Public chain data, not a campaign of this office. The roster was built from this transaction.',
                      )}
                    </span>
                    <button className="soft slim" disabled={!!busy || !checked} onClick={addUnpaid}>
                      {tr('못 받은 당첨자 추가해 보기', 'Add a winner who was not paid')}
                    </button>
                  </div>
                )}
                {!d.offline &&
                  !d.probe &&
                  (d.configs[19] ? (
                    <button className="textBtn" onClick={() => d.setLive(true)}>
                      {tr(
                        '실시간 모드로 전환 · 문의, 공고, AI 문안까지 검토 ',
                        'Switch to live mode for questions, terms and AI-written copy ',
                      )}
                      <ArrowRight />
                    </button>
                  ) : (
                    <a href="/signin-with-chatgpt?return_to=%2F" className="textBtn signIn">
                      {tr('로그인하고 서버 연결', 'Sign in and connect the server')}
                    </a>
                  ))}
              </>
            ) : (
              <>
                <p className="hint">
                  {tr(
                    'Base 메인넷 · 네이티브 USDC 전용 · 거래 해시만 공개 RPC에 보냅니다. 서명과 송금은 실행하지 않아요.',
                    'Base mainnet · native USDC only · only transaction hashes go to the public RPC. Nothing is signed or sent.',
                  )}
                </p>
              </>
            )}
            {full && (
              <Agents
                demo={demo}
                people={d.data.people}
                active={on}
                choose={(v) => {
                  enable(v)
                  invalidate()
                }}
                netStatus={can}
                marks={marks}
              />
            )}
            {!demo && (
              <fieldset disabled={!!busy}>
                <label className="toggle" hidden={chain}>
                  <input type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} />
                  {tr(
                    '검토 권한이 있는 자료입니다. 선택한 서비스에 검색어·공개 근거를 전달합니다.',
                    'I am allowed to review this material. Search terms and public evidence go to the selected services.',
                  )}
                </label>
                {prev && full && (
                  <div className="note">
                    {previous
                      ? tr('이전 승인본 · ', 'Previous approved copy · ') + previous.title
                      : tr(
                          '이 오피스에는 승인본이 없습니다. SN75에 보관된 최신 규칙을 가져올 수 있어요.',
                          'This office holds no approved copy. The newest rule kept on SN75 can be fetched.',
                        )}
                    <button className="textBtn" onClick={recall} disabled={!consent}>
                      <BookOpen />
                      {tr('SN75에서 규칙 가져오기', 'Fetch the rule from SN75')}
                    </button>
                  </div>
                )}
                <details open hidden={chain}>
                  <summary>
                    {tr('1　행사 조건과 커뮤니티 조사', '1. Event terms and community research')}
                  </summary>
                  <div className="pair">
                    <Field title={tr('행사 키워드', 'Event keyword')}>
                      <input
                        value={query}
                        maxLength={100}
                        onChange={(e) => {
                          querySet(e.target.value)
                          reset()
                        }}
                        placeholder="Bittensor"
                      />
                    </Field>
                    <Field title={tr('공식 도메인 또는 공고 링크', 'Official domain or announcement link')}>
                      <input
                        value={domain}
                        maxLength={400}
                        onChange={(e) => {
                          domainSet(e.target.value)
                          reset()
                        }}
                        placeholder="bittensor.com"
                      />
                    </Field>
                  </div>
                  <div className="split flexWrap">
                    <DD
                      label={tr('문의 조회 기간', 'Question lookup period')}
                      options={['1일', '3일', '7일']}
                      value={days + '일'}
                      show={(v) => tr(v, parseInt(v) + (parseInt(v) === 1 ? ' day' : ' days'))}
                      onChange={(v) => {
                        period(parseInt(v))
                        put((v) => ({ ...v, 13: undefined }))
                        mark(13, '')
                        invalidate()
                        trace((t) => t.filter((v) => !v.startsWith('SN13')))
                      }}
                    />
                    {[13, 22].map((n) => (
                      <button
                        key={n}
                        className="soft slim"
                        disabled={!can(n) || !consent}
                        onClick={() => collect([n])}
                      >
                        {marks[n] && <RotateCw />}SN{n}{' '}
                        {n === 13 ? tr('문의', 'question') : tr('공고', 'announcement')}
                        {tr(' 조회', ' lookup')}
                      </button>
                    ))}
                  </div>
                  {source[13] && (
                    <details>
                      <summary>
                        {tr('SN13 · 문의와 게시물 ', 'SN13 · questions and posts · ')}
                        {source[13].length}
                        {tr('건', '')}
                      </summary>
                      <p>{notes13}</p>
                      {source[13]?.map((r, i) => (
                        <div className="source" key={i}>
                          {r.url ? (
                            <a href={r.url} target="_blank" rel="noreferrer">
                              {r.title}
                            </a>
                          ) : (
                            r.title
                          )}
                          <p>{r.excerpt}</p>
                        </div>
                      ))}
                    </details>
                  )}
                  {source[22] && (
                    <>
                      <h4 aria-level={3}>
                        {tr('SN22 · 출처 ', 'SN22 · sources · ')}
                        {source[22].length}
                        {tr('건', '')}
                      </h4>
                      <p className="hint">
                        {tr(
                          '요약만 있는 자료는 선택할 수 없어요. 조건이 다르면 최종 공고를 직접 선택하고 이유를 남겨 주세요.',
                          'Summary-only material cannot be selected. If the terms differ, choose the final announcement yourself and leave a reason.',
                        )}
                      </p>
                      {source[22]?.map((r, i) => (
                        <div className="source" key={i}>
                          <a href={r.url} target="_blank" rel="noreferrer">
                            {r.title} ↗
                          </a>
                          <p>{r.excerpt}</p>
                          <label className="toggle">
                            <input
                              type="radio"
                              name="source"
                              disabled={!r.full}
                              checked={r.url === ref && !manual}
                              onChange={() => {
                                link(r.url)
                                manualMode(false)
                                term(false)
                                setRead(undefined)
                                invalidate()
                              }}
                            />
                            {r.full
                              ? tr('이 원문을 기준으로 선택', 'Use this full text as the basis')
                              : tr('검색 요약만 확인됨', 'Only a search summary was found')}
                          </label>
                        </div>
                      ))}
                    </>
                  )}
                  <label className="toggle">
                    <input
                      type="checkbox"
                      checked={manual}
                      onChange={(e) => {
                        manualMode(e.target.checked)
                        term(false)
                        invalidate()
                      }}
                    />
                    {tr(
                      '공식 조건을 직접 입력하기 · SN22 기여 제외',
                      'Enter the official terms yourself · SN22 is not credited',
                    )}
                  </label>
                  {(manual || !!ref) && (
                    <Field
                      title={
                        manual
                          ? tr('근거·행사 기간·지급 조건', 'Evidence, event period and payout terms')
                          : tr(
                              '공고 버전 선택 근거와 예외 사항',
                              'Reason for choosing this announcement version, and exceptions',
                            )
                      }
                    >
                      <textarea
                        maxLength={900}
                        rows={2}
                        value={notes}
                        onChange={(e) => {
                          note(e.target.value)
                          term(false)
                          invalidate()
                        }}
                      />
                    </Field>
                  )}
                  {officialDoc && !manual && (
                    <div className="flex flexWrap termsRead">
                      <button className="soft slim" disabled={!consent || !can(64)} onClick={readTerms}>
                        {read && <RotateCw />}
                        {tr('SN64로 지급 조건 읽기', 'Read the payout terms with SN64')}
                      </button>
                      {tierAmount && tierAmount !== qty.trim() && (
                        <button
                          className="textBtn"
                          onClick={() => {
                            price(tierAmount)
                            edits()
                          }}
                        >
                          {tr(
                            '기본 약속액을 ' + tierAmount + ' USDC로 바꾸기',
                            'Use ' + tierAmount + ' USDC as the default amount',
                          )}
                        </button>
                      )}
                    </div>
                  )}
                  {read && officialDoc && !manual && (
                    <section
                      className="reconBars termsTable"
                      aria-label={tr('공고의 조건과 명단', 'Announced terms and the roster')}
                    >
                      <p>
                        {tr('공고에서 읽은 조건', 'Terms read from the announcement')}
                        <b>
                          {announced.rows.length
                            ? announced.gaps.length
                              ? tr(
                                  '명단과 다른 점 ' + announced.gaps.length + '개',
                                  announced.gaps.length +
                                    (announced.gaps.length === 1 ? ' difference' : ' differences') +
                                    ' from the roster',
                                )
                              : tr('명단과 일치', 'Matches the roster')
                            : termsLine(read) || tr('금액이나 인원을 찾지 못함', 'No amount or headcount found')}
                        </b>
                      </p>
                      {announced.rows.map((r, i) => (
                        <span key={i} data-delta={r.ok ? 0 : explained ? 1 : -1}>
                          <b>{r.label || tr('지급', 'Payout')}</b>
                          <span>{r.announced}</span>
                          <strong>
                            {tr('명단 ', 'Roster · ')}
                            {r.roster}
                          </strong>
                        </span>
                      ))}
                      {!!announced.gaps.length && (
                        <>
                          <small>
                            {explained
                              ? tr(
                                  '명단과 다른 점은 위에 적은 사유와 함께 기록됩니다.',
                                  'The differences are recorded with the reason written above.',
                                )
                              : tr(
                                  '명단과 다릅니다. 사유를 위 칸에 적고 아래에 확인하기 전에는 전원 지급 공지가 보류됩니다.',
                                  'This differs from the roster. The all-paid notice is held until a reason is written above and confirmed below.',
                                )}
                          </small>
                          <label className="toggle">
                            <input
                              type="checkbox"
                              checked={waived}
                              disabled={!notes.trim()}
                              onChange={(e) => {
                                waive(e.target.checked)
                                invalidate()
                              }}
                            />
                            {tr(
                              '명단이 공고와 다른 이유를 위 칸에 적었습니다.',
                              'I wrote above why the roster differs from the announcement.',
                            )}
                          </label>
                        </>
                      )}
                      {!rows.length && (read.tiers.length > 0 || read.total !== null) && (
                        <small>
                          {tr(
                            '아래에 명단을 넣으면 이 조건과 비교합니다.',
                            'Enter the roster below to compare it with these terms.',
                          )}
                        </small>
                      )}
                      {read.quote && <small>“{read.quote}”</small>}
                    </section>
                  )}
                </details>
                <details open={!chain || form} onToggle={(e) => chain && showForm(e.currentTarget.open)}>
                  <summary>
                    {chain
                      ? tr(
                          '지급 자료 · 명단은 브라우저 안에서 대조',
                          'Payout records · the roster is reconciled in the browser',
                        ) +
                        (addr.length
                          ? ' · ' +
                            addr.length +
                            tr('개 주소', addr.length === 1 ? ' address' : ' addresses')
                          : '')
                      : tr(
                          '2　지급 자료 · 명단은 브라우저 안에서 대조',
                          '2. Payout records · the roster is reconciled in the browser',
                        )}
                  </summary>
                  {chain && (
                    <Field title={tr('캠페인 이름 · 선택', 'Campaign name · optional')}>
                      <input
                        value={query}
                        maxLength={100}
                        onChange={(e) => {
                          querySet(e.target.value)
                          invalidate()
                        }}
                        placeholder="Orbit Days"
                      />
                    </Field>
                  )}
                  <div className="pair" hidden={chain}>
                    <Field title={tr('시작 시각 · KST', 'Start time · KST')}>
                      <input
                        type="datetime-local"
                        value={start}
                        onChange={(e) => {
                          from(e.target.value)
                          edits()
                        }}
                      />
                    </Field>
                    <Field title={tr('종료 시각 · KST', 'End time · KST')}>
                      <input
                        type="datetime-local"
                        value={end}
                        onChange={(e) => {
                          until(e.target.value)
                          edits()
                        }}
                      />
                    </Field>
                  </div>
                  <Field title={tr('지급자 주소 · Transfer 발신자', 'Payer address · Transfer sender')}>
                    <input
                      value={sender}
                      maxLength={44}
                      onChange={(e) => {
                        senderSet(e.target.value)
                        setExample(undefined)
                        edits()
                      }}
                      placeholder="0x…"
                    />
                  </Field>
                  <Field title={tr('기본 약속액 · USDC', 'Default promised amount · USDC')}>
                    <input
                      inputMode="decimal"
                      maxLength={20}
                      value={qty}
                      onChange={(e) => {
                        price(e.target.value)
                        edits()
                      }}
                    />
                  </Field>
                  <Field
                    title={tr(
                      '수령 명단 · 주소 또는 주소,금액',
                      'Recipient roster · address or address,amount',
                    )}
                  >
                    <textarea
                      maxLength={8500}
                      placeholder={tr(
                        '한 줄에 한 명씩 최대 100명\n0x…,10.5',
                        'One recipient per line, up to 100\n0x…,10.5',
                      )}
                      rows={3}
                      value={add}
                      onChange={(e) => {
                        setAdd(e.target.value)
                        edits()
                      }}
                    />
                  </Field>
                  {add && (
                    <p className="hint">
                      {addr.length
                        ? addr.length +
                          tr(
                            '개 주소 · 약속 합계 ',
                            (addr.length === 1 ? ' address' : ' addresses') + ' · promised total ',
                          ) +
                          units(due.reduce((a, b) => a + b, 0)) +
                          ' USDC'
                        : tr(
                            '주소 중복, 금액 또는 형식을 확인하세요.',
                            'Check for duplicate addresses, amounts or format.',
                          )}
                    </p>
                  )}
                  <Field title={tr('거래 해시 · 최대 12건', 'Transaction hashes · up to 12')}>
                    <textarea
                      maxLength={1100}
                      rows={3}
                      value={tx}
                      onChange={(e) => {
                        setTx(e.target.value)
                        setExample(undefined)
                        edits()
                      }}
                    />
                  </Field>
                  {chain && (
                    <>
                      <div className="flex flexWrap">
                        <button className="primary slim" onClick={() => readChain()}>
                          {tr('온체인 대조 ', 'Reconcile on-chain ')}
                          <ArrowRight />
                        </button>
                      </div>
                      <p className="hint">
                        {tr(
                          '문의 분석(SN13), 공식 공고 확인(SN22), AI 문안(SN64)은 실시간 모드에서 더해집니다. 여기서는 정해진 문안 틀로 공지를 만듭니다.',
                          'Question analysis (SN13), official terms (SN22) and AI-written copy (SN64) are added in live mode. Here the notice uses a fixed wording.',
                        )}
                      </p>
                    </>
                  )}
                  <div className="flex flexWrap" hidden={chain}>
                    <button
                      className="soft slim"
                      onClick={() => collect([19])}
                      disabled={!can(19) || !consent}
                    >
                      {tr('SN19만 대조', 'Reconcile SN19 only')}
                    </button>
                    <button
                      className="primary slim"
                      disabled={!consent || !can(19) || all.length < 2}
                      onClick={() => collect(all)}
                    >
                      {tr('자료 병렬 조회 ', 'Look up all sources together ')}
                      <ArrowRight />
                    </button>
                  </div>
                  {!can(19) && (
                    <p>
                      {tr(
                        '실시간 조회에는 로그인과 SN19 담당자가 필요해요.',
                        'Live lookup needs sign-in and an SN19 owner.',
                      )}
                    </p>
                  )}
                </details>
                {checked && full && (
                  <label className="toggle">
                    <input
                      type="checkbox"
                      disabled={
                        manual
                          ? !notes.trim()
                          : !officialDoc ||
                            ((source[22]?.filter((x) => x.full).length || 0) > 1 && !notes.trim())
                      }
                      checked={terms}
                      onChange={(e) => {
                        term(e.target.checked)
                        invalidate()
                      }}
                    />
                    {tr(
                      '최종 공고의 지급 기간·인원·금액·대상 기준을 대조했고 상충하는 조건을 해소했습니다.',
                      'I compared the payout period, headcount, amount and eligibility in the final announcement and resolved conflicting terms.',
                    )}
                  </label>
                )}
              </fieldset>
            )}
            {(demo || known) && (
              <>
                <div className={pass ? 'success' : 'warning'}>
                  {pass ? <ShieldCheck /> : <TriangleAlert />}
                  <div>
                    <b>{status}</b>
                    <p>
                      {known
                        ? problems
                        : tr(
                            '공고와 지급 기록이 모두 있어야 판단할 수 있어요.',
                            'Both the announcement and the payout records are needed to judge.',
                          )}
                    </p>
                  </div>
                </div>
                <div className="metrics">
                  {[
                    [tr('확인 합계', 'Total observed'), can(19) ? units(math.total) + ' USDC' : '—'],
                    [tr('인정 금액', 'Credited'), known ? units(math.recognized) + ' USDC' : '—'],
                    [tr('정확히 일치', 'Exact match'), known ? math.exact + ' / ' + addr.length : '—'],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <small>{k}</small>
                      <b>{v}</b>
                    </div>
                  ))}
                </div>
                {(demo || chain) && known && (
                  <section
                    className="reconBars"
                    aria-label={tr('주소별 지급 상태', 'Payout status by address')}
                  >
                    <p>
                      {tr('약속액 이상 수령', 'Received the promised amount or more')}{' '}
                      <b>
                        {math.paid.filter((v, i) => v >= due[i]).length} / {addr.length}
                      </b>
                    </p>
                    {math.paid.map((v, i) =>
                      v === due[i] ? null : (
                        <span key={i} data-delta={Math.sign(v - due[i])}>
                          <b>{'A' + String(i + 1).padStart(2, '0')}</b>
                          <span>
                            {v > due[i]
                              ? tr('초과 지급', 'Overpaid')
                              : v === 0
                                ? tr('수령 기록 없음', 'No receipt record')
                                : tr('일부 지급', 'Partly paid')}
                          </span>
                          <strong>
                            {v > due[i] ? '+' : '−'}
                            {units(Math.abs(v - due[i]))} USDC
                          </strong>
                        </span>
                      ),
                    )}
                  </section>
                )}
                {heard.missing > 0 && (
                  <section
                    className="reconBars heardBars"
                    aria-label={tr('커뮤니티에서 들린 말', 'What the community says')}
                  >
                    <p>
                      {tr('지급을 못 받았다는 글 · SN13', 'Posts saying a payout has not arrived · SN13')}{' '}
                      <b>{heard.missing}</b>
                    </p>
                    {heard.named.map((i) => (
                      <span key={i} data-delta={known && math.paid[i] >= due[i] ? 0 : -1}>
                        <b>{idFor(i)}</b>
                        <span>{tr('글에서 지목됨', 'Named in a post')}</span>
                        <strong>{chainSays(i)}</strong>
                      </span>
                    ))}
                  </section>
                )}
                {!!conflicts.length && (
                  <details>
                    <summary>
                      {tr('이전 캠페인에서 사용한 지급 기록', 'Payout records used in an earlier campaign')}
                    </summary>
                    {conflicts.map((title, i) => (
                      <p key={i}>{title}</p>
                    ))}
                  </details>
                )}
                {known && <Ledger paid={math.paid} due={due} addrs={addr} demo={demo} />}
                {demo && (
                  <>
                    <details className="ink-agents">
                      <summary>
                        {tr('담당 직원과 서브넷 · ', 'Owners and subnets · ')}
                        {on.length}/5
                      </summary>
                      <p className="hint">
                        {tr(
                          '예시입니다. 직원을 눌러 해당 업무를 제외할 수 있습니다. 실제 호출은 없습니다.',
                          'This is a sample. Click a teammate to leave out that work. No real calls are made.',
                        )}
                      </p>
                      <Agents
                        demo={demo}
                        people={d.data.people}
                        active={on}
                        choose={(v) => {
                          enable(v)
                          invalidate()
                        }}
                        netStatus={can}
                        marks={marks}
                      />
                    </details>
                    {on.length < 5 && (
                      <p className="hint">
                        {nets.map((n, i) => (can(n) ? '' : (english() ? stepsEn : steps)[i])).join(' ')}
                      </p>
                    )}
                  </>
                )}
                {(remote || rulesFor(d.data, full)[0]) && (!demo || can(75)) && (
                  <label className="toggle">
                    <input
                      type="checkbox"
                      disabled={!!busy}
                      checked={apply}
                      onChange={(e) => {
                        setApply(e.target.checked)
                        invalidate()
                      }}
                    />
                    {tr('인계 규칙 적용 · ', 'Apply the handoff rule · ')}
                    {remote || rulesFor(d.data, full)[0]}
                  </label>
                )}
                {full && official && (
                  <button
                    className="soft"
                    onClick={writeReport}
                    disabled={!consent || !can(64) || !!busy}
                  >
                    {marks[64] ? <RefreshCw /> : null}
                    {tr(' SN64 한·영 문안과 FAQ 작성', ' Write the SN64 notice and FAQ')}
                  </button>
                )}
              </>
            )}
          </div>
          {(demo || known) && known && (demo ? can(64) : chain || !!copy) && <Memos r={run} />}
        </div>
        <Notice message={error} />
        {busy && <Busy text={busy} />}
        {full && !can(64) && (
          <p className="hint">
            {tr(
              '결재용 초안을 만들려면 서브넷 설정에서 Chutes를 연결하세요.',
              'To create a draft for approval, connect Chutes in Subnet settings.',
            )}
          </p>
        )}
        {full && (!query.trim() || !can(19)) && (
          <p className="hint">
            {tr(
              '행사명과 지급 대조 담당자가 필요해요.',
              'An event name and a payout reconciliation owner are needed.',
            )}
          </p>
        )}
        <RunPanel r={run} mode={demo ? '합성 시연' : chain ? '온체인 대조' : '실시간'} />
      </div>
      <div className="foot">
        <button className="soft" disabled={!!busy} onClick={close}>
          {tr('취소', 'Cancel')}
        </button>
        <button className="primary" disabled={disabled} onClick={save}>
          <ClipboardCheck />
          {known && !pass
            ? tr('진행 안내 결재 요청', 'Send progress notice for approval')
            : tr('결재 요청', 'Send for approval')}
        </button>
      </div>
    </Sheet>
  )
}
