'use client'
import { useEffect, useRef, useState } from 'react'
import { err, type Desk } from './common'
import { date, uid, type Job, type Staff } from './studio'
import type { Source } from '../lib/providers'
import { advance, flowJob, newFlow, type Flow, type Ports } from './flow'
import { english, showDate, tr } from './lang'
import { maskText } from './english'
import { describe, type Seen } from './ledger'
import { units } from './audit'

const short = (v: string) => v.slice(0, 10) + '…' + v.slice(-6)
// One line per transaction for the teammate's result, and the links kept as evidence.
function chainLines(read: { finalized: number; list: Seen[]; ms: number }) {
  const line = (tx: Seen, i: number) => {
    const head = '[' + (i + 1) + '] ' + short(tx.hash) + ' · '
    if (tx.state === 'missing') return head + tr('Base에서 찾지 못함', 'not found on Base')
    if (tx.state === 'pending') return head + tr('아직 확정되지 않음', 'not finalized yet')
    if (tx.state === 'failed') return head + tr('실패한 거래', 'a failed transaction')
    const block = tr('블록 ', 'block ') + tx.block?.toLocaleString('en-US') + tr('에서 확정', ', finalized')
    if (!tx.transfers.length) return head + block + tr(' · USDC 전송 없음', ' · no USDC transfer')
    const payers = [...new Set(tx.transfers.map((t) => t.from))]
    const recipients = new Set(tx.transfers.map((t) => t.to)).size
    const total = tx.transfers.reduce((sum, t) => sum + t.amount, 0)
    return (
      head +
      block +
      tr(
        ' · USDC 전송 ' + tx.transfers.length + '건 · 수령 주소 ' + recipients + '개',
        ' · ' +
          tx.transfers.length +
          (tx.transfers.length === 1 ? ' USDC transfer to ' : ' USDC transfers to ') +
          recipients +
          (recipients === 1 ? ' address' : ' addresses'),
      ) +
      tr(' · 합계 ', ' · total ') +
      units(total) +
      ' USDC · ' +
      (payers.length === 1
        ? tr('지급자 ', 'payer ') + short(payers[0])
        : tr('지급자 ' + payers.length + '명', payers.length + ' payers'))
    )
  }
  return {
    lines: read.list.map(line),
    proof: [
      'SN19 · Blockmachine · Base 8453 · ' +
        tr('키 없는 공개 RPC', 'public RPC without a key') +
        tr(' · 확정 ', ' · finalized ') +
        read.finalized +
        ' · ' +
        new Date().toISOString() +
        ' · ' +
        read.ms +
        'ms',
      ...read.list.map((tx, i) => '[' + (i + 1) + '] https://basescan.org/tx/' + tx.hash),
    ],
  }
}

// Runs team work for the whole page. A run keeps going when its panel closes and
// saves after every unit, so a stopped or reloaded run continues where it left off.
export function useFlows(d: Desk) {
  const desk = useRef(d)
  useEffect(() => {
    desk.current = d
  })
  const [active, setActive] = useState<string[]>([])
  const loops = useRef(new Set<string>())
  const halts = useRef(new Set<string>())

  const ports = (now: Desk): Ports => ({
    live: now.live,
    people: now.data.people,
    talk: (staff, prompt, context) => now.talk(staff, prompt, [], context),
    // SN19 is read through its public RPC without a key, so it does not wait for live mode.
    can: (staff, net) =>
      net === 19 ? staff.tools.includes(19) : now.live && staff.tools.includes(net) && !!now.configs[net],
    async lookup(net, query) {
      if (net === 19) return chainLines(await describe(query.split(/\s+/).filter(Boolean)))
      const r = await now.request('tools', { net, query })
      const docs = (r.result as Source[])
        .slice(0, 5)
        .map((s) => (english() ? { ...s, title: maskText(s.title), excerpt: maskText(s.excerpt) } : s))
      return {
        lines: docs.map((s, i) => '[' + (i + 1) + '] ' + s.title + ' ' + s.excerpt),
        proof: [
          'SN' + net + ' · ' + r.at + ' · ' + r.time + 'ms · ' + docs.length + '건',
          ...docs.map((s, i) => '[' + (i + 1) + '] ' + s.title + ' ' + s.url),
        ],
      }
    },
  })
  // False when the job was removed while its run was in progress.
  function save(id: string, flow: Flow) {
    let kept = false
    desk.current.update((db) => {
      const old = db.jobs.find((j) => j.id === id)
      if (!old) return db
      kept = true
      const next = flowJob(flow, db.people, { ...old, date: date() })
      return { ...db, jobs: db.jobs.map((j) => (j.id === id ? next : j)) }
    })
    return kept
  }
  async function run(job: Job) {
    const id = job.id
    if (loops.current.has(id) || !job.flow || job.flow.phase === 'done') return
    const live = job.mode === '실시간'
    loops.current.add(id)
    halts.current.delete(id)
    setActive([...loops.current])
    let flow: Flow = { ...job.flow, error: undefined }
    try {
      while (flow.phase !== 'done' && !halts.current.has(id)) {
        const now = desk.current
        if (now.live !== live)
          throw Error(
            tr(
              '실행 모드가 바뀌어 멈췄습니다. 처음 맡긴 모드에서 이어서 진행해 주세요.',
              'The mode changed, so the run stopped. Continue in the mode it started in.',
            ),
          )
        flow = await advance(flow, ports(now))
        if (!save(id, flow)) return
      }
      if (flow.phase === 'done')
        desk.current.notify(tr('팀 업무가 결재함에 올라왔어요.', 'The team task is in Approvals.'))
    } catch (e) {
      save(id, { ...flow, error: err(e).slice(0, 300) })
    } finally {
      loops.current.delete(id)
      setActive([...loops.current])
    }
  }
  function create(request: string, lead: Staff, parent?: Job) {
    const now = desk.current
    const job = flowJob(
      newFlow(request, lead.id, now.lang === 'en' ? 'en' : undefined),
      now.data.people,
      {
        id: parent?.id ?? uid(),
        date: date(),
        mode: now.live ? '실시간' : '체험',
        title: parent?.title,
        revision: parent
          ? [
              ...(parent.revision || []),
              tr('다시 배정 · ', 'Reassigned · ') +
                showDate(date()) +
                tr('\n과거 결과 · ', '\nEarlier result · ') +
                parent.body.slice(0, 3600),
            ].slice(-20)
          : [],
      },
    )
    now.update((db) => ({ ...db, jobs: [job, ...db.jobs.filter((j) => j.id !== job.id)].slice(0, 120) }))
    return job
  }
  return {
    active,
    create,
    run,
    // Takes effect after the unit in progress, because a provider call cannot be recalled.
    stop: (id: string) => halts.current.add(id),
  }
}
export type Flows = ReturnType<typeof useFlows>
