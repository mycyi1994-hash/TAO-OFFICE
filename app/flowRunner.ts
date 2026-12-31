'use client'
import { useEffect, useRef, useState } from 'react'
import { err, type Desk } from './common'
import { date, uid, type Job, type Staff } from './studio'
import type { Source } from '../lib/providers'
import { advance, flowJob, newFlow, type Flow, type Ports } from './flow'
import { showDate, tr } from './lang'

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
    can: (staff, net) => now.live && staff.tools.includes(net) && !!now.configs[net],
    async lookup(net, query) {
      const r = await now.request('tools', { net, query })
      const docs = (r.result as Source[]).slice(0, 5)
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
