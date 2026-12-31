'use client'
import { useState, useMemo } from 'react'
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
  checkCopy,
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
  fakeSocial,
  summaryLine,
  actionSet,
  linkLogs,
} from './audit'
import { Memos, Ledger, RunPanel } from './reviewData'
const cases = ['중복 지급', '정상 지급', '영수증 중복', '확정 대기', '명단 외 지급']
const label = ['문의 수집', '공고 확인', '지급 대조', '문안 작성', '규칙 인계']
const steps = [
  '문의 분석과 FAQ를 제외했어요.',
  '공식 지급 조건을 확인할 수 없어요.',
  '실제 지급 여부를 판단할 수 없어요.',
  '대조표는 남고 공지 작성은 중단돼요.',
  '지난 규칙을 읽거나 다음 회차로 넘기지 않아요.',
]
const demoNotes = [
  'A01이 20 USDC를 받았고 A10 기록은 없어요.',
  '10개 주소가 각각 약속한 금액을 받았어요.',
  '같은 로그를 한 번 제외했어요. A10 지급은 미확인입니다.',
  'A10의 거래가 아직 확정되지 않았어요.',
  'A11은 명단 밖의 주소예요. A10의 기록은 없어요.',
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
              <b>{agent?.name || '미배정'}</b>
            </span>
            <span>{label[i]}</span>
            <small>
              SN{n} · {demo ? (enabled ? '켜짐' : '꺼짐') : marks[n] || (enabled ? '대기' : '미설정')}
            </small>
          </button>
        )
      })}
    </div>
  )
}
export function Campaign({ d, close, show }: { d: Desk; close: () => void; show: (j: Job) => void }) {
  const [mode, toggle] = useState(d.live ? 'live' : 'demo'),
    demo = mode === 'demo'
  const [idx, choose] = useState(0),
    [on, enable] = useState<number[]>([...nets])
  const [query, querySet] = useState(''),
    [domain, domainSet] = useState(''),
    [sender, senderSet] = useState(''),
    [add, setAdd] = useState(''),
    [tx, setTx] = useState(''),
    [qty, price] = useState('10'),
    [days, period] = useState(7)
  const [start, from] = useState(''),
    [end, until] = useState('')
  const [busy, pending] = useState(''),
    [error, alert] = useState(''),
    [marks, flag] = useState<Record<number, string>>({})
  const [source, put] = useState<Partial<Record<number, Source[]>>>({}),
    [traces, trace] = useState<string[]>([]),
    [receipts, setLogs] = useState<Transfer[]>([]),
    [alerts, issues] = useState<string[]>([])
  const [checked, stamp] = useState(false),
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
    demo ? on.includes(n) : !!(d.live && d.configs[n] && d.data.people.some((p) => p.tools.includes(n)))
  const plan = actionSet(on)
  const math = reconcile(addr, due, logs)
  const officialDoc = source[22]?.find((o) => o.url === ref && o.full)
  const official = demo ? plan.conditions : terms && !!(manual ? notes.trim() : officialDoc)
  const known = demo ? plan.conditions && plan.pay : checked
  const conflicts = demo ? [] : overlap(d.data.jobs, logs)
  const pass = gate({
    chain: known,
    official,
    math: math.eligible,
    exceptions: demo ? +(idx === 3) : alerts.length,
    conflict: conflicts.length > 0,
  })
  const mismatch = math.paid.filter((x, i) => x !== due[i]).length
  const problems = demo
    ? demoNotes[idx]
    : [
        ...alerts,
        conflicts.length ? '이미 승인한 기록과 중복 · ' + conflicts.length + '건' : '',
        math.extra ? '명단 외 지급 ' + math.extra + '건' : '',
        math.conflicts || math.invalid ? '로그 형식 오류 또는 충돌' : '',
        mismatch ? '금액 미일치 ' + mismatch + '개' : '',
        !official ? '공식 조건 확인 대기' : '',
      ]
        .filter(Boolean)
        .join(' · ') || '지정한 기간과 제출된 거래만 확인했어요.'
  const status = pass ? '전원 지급 근거 확인' : known ? '전원 완료 공지 보류' : '추가 검증 필요'
  const { ko, en } = summaryLine(pass, addr.length, math.covered, known)
  const list = demo ? (plan.faq ? fakeSocial : []) : source[13] || []
  const clusters = topics(list)
  const notes13 = list.length
    ? list.length +
      '개 게시물 · ' +
      (clusters.map((t) => t.label + ' ' + t.count + '건').join(' / ') || '확인한 질문 없음') +
      (clusters[0] ? '\n대표 문의 · ' + clusters[0].example : '')
    : demo
      ? '문의 수집 꺼짐'
      : source[13]
        ? '확인한 문의 없음'
        : '문의 분석 없음'
  const conditions = demo
    ? 'Orbit Days · 10 USDC × 10개 주소 · 예시 공고'
    : manual
      ? '운영자 수동 입력 · ' + clean(notes)
      : officialDoc
        ? officialDoc.url +
          '\n' +
          officialDoc.excerpt.slice(0, 440) +
          (notes.trim() ? '\n선택 이유 · ' + clean(notes.trim()).slice(0, 200) : '')
        : '공식 도메인 자료 미확인'
  const ledger = math.paid.map(
    (v, i) =>
      idFor(i) +
      ' · 약속 ' +
      units(due[i]) +
      ' / 확인 ' +
      units(v) +
      ' / 인정 ' +
      units(Math.min(v, due[i])) +
      ' USDC',
  )
  const rule = apply && (demo ? can(75) : true) ? remote || rulesFor(d.data, !demo)[0] || '' : ''
  const style = demo ? (can(64) ? sampleCopy : undefined) : copy
  const stampText = publicTime(at, rule)
  const notice = style ? [style.leadKo, ko, '', style.leadEn, en, stampText].join('\n').trim() : ''
  const faq = style && clusters.length ? style.faqKo + '\n\n' + style.faqEn : ''
  const partner = known
    ? '약속액과 일치한 주소 ' +
      math.exact +
      ' / ' +
      addr.length +
      '\n고유 로그 ' +
      math.count +
      '건 · 합계 ' +
      units(math.total) +
      ' USDC · 인정액 ' +
      units(math.recognized) +
      ' USDC\n' +
      problems +
      (style ? '\n\n' + style.advice : '')
    : '검증 보류'
  const output = [
    (demo ? '[합성 시연] ' : '[제출 자료 검토] ') + (demo ? 'Orbit Days' : query),
    status,
    notice,
    faq ? 'FAQ\n' + faq : '',
    '파트너 메모\n' + partner,
  ]
    .filter(Boolean)
    .join('\n\n')
  const evidence = demo
    ? [
        'SN13 · ' + notes13,
        'SN22 · ' + conditions,
        'SN19 · ' + problems,
        'SN64 · 한영 공지 초안' + (faq ? ' 및 FAQ' : ''),
        'SN75 · ' + (rule ? '팀 규칙 시연 · ' + rule : '승인 후 다음 업무에 인계'),
      ].filter((v, i) => can(nets[i]))
    : traces
  const team = demo
    ? []
    : [
        ...(clusters.length && copy ? [13] : []),
        ...(official && !manual ? [22] : []),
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
    official: demo && !plan.conditions ? '공고 미확인' : conditions.slice(0, 1800),
    domain: demo ? '' : domain,
    notes: notes13,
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
    if (!previous || !can(75)) return
    restore('')
    invalidate()
    pending('이전 승인 규칙 불러오는 중')
    try {
      const r = await d.request('archive', { id: previous.archive })
      if (r.record.rule !== previous.rule || !r.record.rule)
        throw Error('저장된 규칙이 이전 승인본과 다릅니다.')
      restore(r.record.rule)
      record(75, 'Hippius · GET · ' + r.time + 'ms · ' + previous.archive?.slice(0, 12))
      mark(75, '복원')
    } catch (e) {
      alert(err(e))
      mark(75, '실패')
      record(75, err(e))
    } finally {
      pending('')
    }
  }
  async function fetchSources(tasks: number[]) {
    if (
      !query.trim() ||
      (tasks.includes(22) && !/^[a-z0-9][a-z0-9.-]+\.[a-z]{2,}$/i.test(domain.trim()))
    ) {
      alert('행사명과 공식 도메인을 확인하세요. 예시로 bittensor.com을 입력해 보세요.')
      return
    }
    if (tasks.includes(22)) {
      term(false)
      link('')
    }
    invalidate()
    await Promise.all(
      tasks.map(async (n) => {
        if (!can(n)) return
        mark(n, '조회 중')
        put((x) => ({ ...x, [n]: undefined }))
        try {
          const r = await d.request('tools', {
            net: n,
            query: query.trim(),
            ...(n === 22 ? { domain: domain.trim().toLowerCase() } : { days }),
          })
          const data = r.result as Source[]
          put((x) => ({ ...x, [n]: data }))
          const meta = r.info || {}
          mark(n, data.length ? data.length + '건' : '없음')
          record(
            n,
            catalog[n === 13 ? 0 : 1][0] +
              ' · ' +
              (n === 13 ? 'OnDemandData / ' + days + '일' : 'Search + Extract') +
              ' · ' +
              data.length +
              '건 · ' +
              r.at +
              ' · ' +
              r.time +
              'ms' +
              (meta.cost != null ? ' · 제공사 $' + meta.cost.toFixed(5) : ' · 비용 미집계') +
              (meta.requestId ? ' · ' + meta.requestId : ''),
          )
        } catch (e) {
          mark(n, '실패')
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
      alert('중복 없는 명단과 금액, 별도 지급자, 거래 해시 1~12개, 시작·종료 시각을 확인하세요.')
      return
    }
    mark(19, '대조 중')
    try {
      const r = await d.request('tools', { net: 19, hashes, sender: sender.trim(), from: f, until: u })
      const a = r.result as {
        issues: string[]
        logs: Transfer[]
        finalized: number
        duplicates: number
        blocks: number[]
      }
      issues(a.issues)
      setLogs(a.logs)
      stamp(true)
      mark(19, a.issues.length ? '점검' : '대조')
      record(
        19,
        'Blockmachine · Base 8453 · eth_chainId / eth_getBlockByNumber / eth_getTransactionReceipt · 확정 ' +
          a.finalized +
          ' · 블록 ' +
          a.blocks.join(', ') +
          ' · 중복 입력 제외 ' +
          a.duplicates +
          '건 · ' +
          r.at +
          ' · ' +
          r.time +
          'ms · 비용 미집계',
      )
    } catch (e) {
      mark(19, '실패')
      record(19, err(e))
      alert((o) => o + ' SN19 · ' + err(e))
    }
  }
  async function collect(tasks: number[]) {
    if (!consent || !d.live) return
    if (tasks.includes(19)) edits()
    pending('선택한 담당자가 근거를 확인하고 있어요.')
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
    pending('검증된 자료로 문안 작성 중')
    alert('')
    write(undefined)
    mark(64, '작성 중')
    try {
      const info = clean(
        JSON.stringify({
          status,
          allowedSentence: ko,
          questions: clusters,
          conditions: manual ? notes : officialDoc?.excerpt,
          at,
          rule,
        }),
      )
      const res = await d.talk(
        p,
        '검토자가 쓸 초안을 JSON 객체 하나로만 답하세요. 키 leadKo, leadEn은 각각 짧은 한국어와 영어 첫인사입니다. faqKo와 faqEn에는 대표 질문과 확인 방법을 각 언어로, advice에는 파트너를 위한 개선안을 적으세요. 확인된 질문이 없으면 FAQ 값은 "N/A"로 쓰세요. 수치, 주소, URL, 임의의 문의 경로, 지급·정산에 대한 확정 표현은 넣지 마세요. 사실 확인 문장은 앱이 붙입니다. 서두는 각 80자 이하, 기타 값은 각 400자 이하입니다.',
        [],
        info,
        true,
      )
      const generated = checkCopy(res.text)
      write(generated)
      mark(64, '완료')
      record(
        64,
        (res.proof?.[0] || res.mode).replace(/^SN64 · /, '') +
          ' · ' +
          p.name +
          ' · ' +
          res.mode +
          ' · 비용 미집계',
      )
    } catch (e) {
      mark(64, '보류')
      record(64, err(e))
      alert(err(e) + ' 원자료는 유지됩니다. 문안만 다시 요청할 수 있어요.')
    } finally {
      pending('')
    }
  }
  function save() {
    if (!known || !can(64) || (!demo && (!copy || !official || !consent || !query.trim()))) return
    const j: Job = {
      id: uid(),
      title: (demo ? 'Orbit Days' : clean(query.trim()) || '캠페인') + ' · ' + status,
      date: date(),
      by: '캠페인 운영팀',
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
      mode: demo ? '합성 시연' : '실시간',
      locked: !pass,
      run,
      participants: d.data.people
        .filter((x) => x.tools.some((n) => (demo ? on.includes(n) : team.includes(n))))
        .map((p) => p.id),
    }
    d.push(j)
    show(j)
  }
  const disabled =
    !!busy || !known || !can(64) || (!demo && (!copy || !official || !consent || !query.trim()))
  const all = [13, 22, 19].filter((n) => can(n) && !(manual && n === 22))
  const prev = !!previous && can(75)
  return (
    <Sheet
      title="캠페인 점검"
      subtitle="참가자 공지와 지급 내역을 함께 검토해요."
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
      <div className={'sheetBody auditBody' + (demo ? ' sampleAudit' : '')}>
        <div className="seg">
          <button
            disabled={!!busy}
            className={demo ? 'selected' : ''}
            onClick={() => switchMode('demo')}
          >
            <FlaskConical />
            예시 체험
          </button>
          <button
            disabled={!!busy || d.offline || d.probe}
            title={d.offline || d.probe ? '실제 자료는 서버 버전에서 대조할 수 있어요.' : undefined}
            className={!demo ? 'selected' : ''}
            onClick={() => switchMode('live')}
          >
            <Radio />
            실제 자료 대조
          </button>
        </div>
        <div className="auditColumns">
          <div className="auditEvidence">
            {demo ? (
              <>
                <div className="ink-scenario">
                  <div>
                    <h3>Orbit Days</h3>
                    <small>1인당 10 USDC · 10명</small>
                  </div>
                  <select
                    aria-label="예시 사례"
                    value={idx}
                    onChange={(e) => {
                      choose(Number(e.target.value))
                      invalidate()
                    }}
                  >
                    {cases.map((n, i) => (
                      <option value={i} key={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <>
                <p className="hint">
                  Base 메인넷 · 네이티브 USDC 전용 · 거래 해시만 공개 RPC에 보냅니다. 서명과 송금은
                  실행하지 않아요.
                </p>
                {!d.live && (
                  <div className="warning">
                    <Info />
                    <div>
                      지금은 체험 모드예요. 실시간 모드에서는 검색과 AI 호출 비용이 발생할 수 있어요.
                      {d.configs[19] ? (
                        <button className="textBtn" onClick={() => d.setLive(true)}>
                          실시간 모드로 전환 <ArrowRight />
                        </button>
                      ) : (
                        <a href="/signin-with-chatgpt?return_to=%2F" className="textBtn signIn">
                          로그인하고 서버 연결
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
            {!demo && (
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
                <label className="toggle">
                  <input type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} />
                  검토 권한이 있는 자료입니다. 선택한 서비스에 검색어·공개 근거를 전달합니다.
                </label>
                {prev && (
                  <div className="note">
                    이전 승인본 · {previous!.title}
                    <button className="textBtn" onClick={recall} disabled={!consent}>
                      <BookOpen />
                      SN75에서 규칙 가져오기
                    </button>
                  </div>
                )}
                <details open>
                  <summary>1　행사 조건과 커뮤니티 조사</summary>
                  <div className="pair">
                    <Field title="행사 키워드">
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
                    <Field title="공식 도메인">
                      <input
                        value={domain}
                        maxLength={170}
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
                      label="문의 조회 기간"
                      options={['1일', '3일', '7일']}
                      value={days + '일'}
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
                        {marks[n] && <RotateCw />}SN{n} {n === 13 ? '문의' : '공고'} 조회
                      </button>
                    ))}
                  </div>
                  {source[13] && (
                    <details>
                      <summary>SN13 · 문의와 게시물 {source[13].length}건</summary>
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
                      <h4>SN22 · 출처 {source[22].length}건</h4>
                      <p className="hint">
                        요약만 있는 자료는 선택할 수 없어요. 조건이 다르면 최종 공고를 직접 선택하고
                        이유를 남겨 주세요.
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
                                invalidate()
                              }}
                            />
                            {r.full ? '이 원문을 기준으로 선택' : '검색 요약만 확인됨'}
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
                    공식 조건을 직접 입력하기 · SN22 기여 제외
                  </label>
                  {(manual || !!ref) && (
                    <Field
                      title={manual ? '근거·행사 기간·지급 조건' : '공고 버전 선택 근거와 예외 사항'}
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
                </details>
                <details open>
                  <summary>2　지급 자료 · 명단은 브라우저 안에서 대조</summary>
                  <div className="pair">
                    <Field title="시작 시각 · KST">
                      <input
                        type="datetime-local"
                        value={start}
                        onChange={(e) => {
                          from(e.target.value)
                          edits()
                        }}
                      />
                    </Field>
                    <Field title="종료 시각 · KST">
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
                  <Field title="지급자 주소 · Transfer 발신자">
                    <input
                      value={sender}
                      maxLength={44}
                      onChange={(e) => {
                        senderSet(e.target.value)
                        edits()
                      }}
                      placeholder="0x…"
                    />
                  </Field>
                  <Field title="기본 약속액 · USDC">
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
                  <Field title="수령 명단 · 주소 또는 주소,금액">
                    <textarea
                      maxLength={8500}
                      placeholder={'한 줄에 한 명씩 최대 100명\n0x…,10.5'}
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
                          '개 주소 · 약속 합계 ' +
                          units(due.reduce((a, b) => a + b, 0)) +
                          ' USDC'
                        : '주소 중복, 금액 또는 형식을 확인하세요.'}
                    </p>
                  )}
                  <Field title="거래 해시 · 최대 12건">
                    <textarea
                      maxLength={1100}
                      rows={3}
                      value={tx}
                      onChange={(e) => {
                        setTx(e.target.value)
                        edits()
                      }}
                    />
                  </Field>
                  <div className="flex flexWrap">
                    <button
                      className="soft slim"
                      onClick={() => collect([19])}
                      disabled={!can(19) || !consent}
                    >
                      SN19만 대조
                    </button>
                    <button
                      className="primary slim"
                      disabled={!consent || !can(19) || all.length < 2}
                      onClick={() => collect(all)}
                    >
                      자료 병렬 조회 <ArrowRight />
                    </button>
                  </div>
                  {!can(19) && <p>실시간 조회에는 로그인과 SN19 담당자가 필요해요.</p>}
                </details>
                {checked && (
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
                    최종 공고의 지급 기간·인원·금액·대상 기준을 대조했고 상충하는 조건을 해소했습니다.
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
                    <p>{known ? problems : '공고와 지급 기록이 모두 있어야 판단할 수 있어요.'}</p>
                  </div>
                </div>
                <div className="metrics">
                  {[
                    ['확인 합계', can(19) ? units(math.total) + ' USDC' : '—'],
                    ['인정 금액', known ? units(math.recognized) + ' USDC' : '—'],
                    ['정확히 일치', known ? math.exact + ' / ' + addr.length : '—'],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <small>{k}</small>
                      <b>{v}</b>
                    </div>
                  ))}
                </div>
                {demo && known && (
                  <section className="reconBars" aria-label="주소별 지급 상태">
                    <p>
                      약속액 이상 수령{' '}
                      <b>
                        {math.paid.filter((v, i) => v >= due[i]).length} / {addr.length}
                      </b>
                    </p>
                    {math.paid.map((v, i) =>
                      v === due[i] ? null : (
                        <span key={i} data-delta={Math.sign(v - due[i])}>
                          <b>{'A' + String(i + 1).padStart(2, '0')}</b>
                          <span>
                            {v > due[i] ? '초과 지급' : v === 0 ? '수령 기록 없음' : '일부 지급'}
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
                {!!conflicts.length && (
                  <details>
                    <summary>이전 캠페인에서 사용한 지급 기록</summary>
                    {conflicts.map((title, i) => (
                      <p key={i}>{title}</p>
                    ))}
                  </details>
                )}
                {known && <Ledger paid={math.paid} due={due} addrs={addr} demo={demo} />}
                {demo && (
                  <>
                    <details className="ink-agents">
                      <summary>담당 직원과 서브넷 · {on.length}/5</summary>
                      <p className="hint">
                        예시입니다. 직원을 눌러 해당 업무를 제외할 수 있습니다. 실제 호출은 없습니다.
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
                      <p className="hint">{nets.map((n, i) => (can(n) ? '' : steps[i])).join(' ')}</p>
                    )}
                  </>
                )}
                {(remote || rulesFor(d.data, !demo)[0]) && (!demo || can(75)) && (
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
                    인계 규칙 적용 · {remote || rulesFor(d.data, !demo)[0]}
                  </label>
                )}
                {!demo && official && (
                  <button
                    className="soft"
                    onClick={writeReport}
                    disabled={!consent || !can(64) || !!busy}
                  >
                    {marks[64] ? <RefreshCw /> : null} SN64 한·영 문안과 FAQ 작성
                  </button>
                )}
              </>
            )}
          </div>
          {(demo || known) && known && (demo ? can(64) : !!copy) && <Memos r={run} />}
        </div>
        <Notice message={error} />
        {busy && <Busy text={busy} />}
        {!demo && !can(64) && (
          <p className="hint">결재용 초안을 만들려면 서브넷 설정에서 Chutes를 연결하세요.</p>
        )}
        {!demo && (!query.trim() || !can(19)) && (
          <p className="hint">행사명과 지급 대조 담당자가 필요해요.</p>
        )}
        <RunPanel r={run} mode={demo ? '합성 시연' : '실시간'} />
      </div>
      <div className="foot">
        <button className="soft" disabled={!!busy} onClick={close}>
          취소
        </button>
        <button className="primary" disabled={disabled} onClick={save}>
          <ClipboardCheck />
          {known && !pass ? '진행 안내 결재 요청' : '결재 요청'}
        </button>
      </div>
    </Sheet>
  )
}
