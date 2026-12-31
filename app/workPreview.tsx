'use client'
import { type KeyboardEvent, useState } from 'react'
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleDashed,
  FileText,
  NotebookPen,
  Files,
  UsersRound,
  ChartNoAxesColumn,
  MessagesSquare,
  ListFilter,
  MessageSquareText,
} from 'lucide-react'

import { isExample, ownsJob } from './examples'
import { type Job, type Staff } from './studio'
import { type Navigation } from './workspace'
import { progress } from './flow'
import { showDate, stageLabel, tr } from './lang'

export function peopleFor(job: Job, people: Staff[]) {
  const crew = Array.from(new Set([job.ownerId, ...(job.participants ?? [])]))
  return crew.map((id) => people.find((p) => p.id === id)).filter((p): p is Staff => !!p)
}

export function lastEdited(date: string) {
  return date.replace(
    /(\d+)월\s*(\d+)일\s*(오전|오후)\s*(\d+):(\d+)/,
    (_, m, d, period, h, minute) =>
      m +
      '월 ' +
      d +
      '일 ' +
      String((Number(h) % 12) + (period === '오후' ? 12 : 0)).padStart(2, '0') +
      ':' +
      minute,
  )
}

function Owners({ job, people }: { job: Job; people: Staff[] }) {
  const crew = peopleFor(job, people)
  const full = crew.map((p) => p.name).join(' · ') || job.by
  return (
    <span title={full} className="oh-names">
      {crew.length > 3
        ? tr(crew[0].name + ' 외 ' + (crew.length - 1) + '명', crew[0].name + ' +' + (crew.length - 1))
        : full}
    </span>
  )
}
function Kind({ job }: { job: Job }) {
  const Glyph = /회의|meeting/i.test(job.title)
    ? UsersRound
    : job.title.includes('FAQ')
      ? MessagesSquare
      : /보고서|분석|report|analysis/i.test(job.title)
        ? ChartNoAxesColumn
        : /대조|reconciliation/i.test(job.title)
          ? Files
          : job.stage === '검토 대기'
            ? NotebookPen
            : FileText
  return (
    <span className="recordGlyph" aria-hidden>
      <Glyph />
    </span>
  )
}

function reviewSummary(job: Job) {
  if (!job.revision?.length && isExample(job) && job.id === 'example-0')
    return tr(
      'A01은 10 USDC를 더 받았고, A10은 수령 기록이 없습니다.',
      'A01 received 10 USDC too much and A10 has no payout record.',
    )
  if (!job.revision?.length && isExample(job) && job.id === 'example-2')
    return tr(
      '보상 조회 방법과 미수령 시 문의 절차를 정리했습니다.',
      'Covers how to check a reward and where to ask when it is missing.',
    )
  return (
    job.body
      .split('\n')
      .map((s) => s.trim())
      .find((s) => s.length > 15) || job.body
  )
}

// Team work shows how far it has come. A run that is not executing says so instead of looking busy.
function runLabel(job: Job, running: boolean) {
  const { done, total } = progress(job.flow!)
  return (
    (running ? tr('진행 중', 'In progress') : tr('멈춤', 'Stopped')) + (total ? ' ' + done + '/' + total : '')
  )
}

// The preview is read-only. Approval and revision always open the full review dialog.
export function DocumentText({ job }: { job: Job }) {
  const paragraphs = job.body
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean)
  return (
    <div className="docText">
      {paragraphs.map((text, i) =>
        i === 0 && paragraphs.length > 1 && text.length <= 35 && !text.includes('\n') ? (
          <h4 key={i}>{text}</h4>
        ) : (
          <p key={i}>{text}</p>
        ),
      )}
      {!paragraphs.length && <p>{tr('아직 작성된 내용이 없습니다.', 'Nothing has been written yet.')}</p>}
    </div>
  )
}

export function JobFilter({
  stage,
  change,
  label,
  jobs,
}: {
  stage: string
  change: (s: string) => void
  label: string
  jobs: Job[]
}) {
  const options = Array.from(new Set(jobs.map((j) => j.stage)))
  if (!options.length) return null
  return (
    <label className="jobFilter" data-on={!!stage}>
      <ListFilter />
      {stage ? stageLabel(stage) : tr('모든 상태', 'All stages')}
      <ChevronDown />
      <select aria-label={label} value={stage} onChange={(e) => change(e.target.value)}>
        <option value="">{tr('모든 상태', 'All stages')}</option>
        {options.map((s) => (
          <option key={s} value={s}>
            {stageLabel(s)}
          </option>
        ))}
      </select>
    </label>
  )
}

type Props = { jobs: Job[]; people: Staff[]; nav: Navigation; start: () => void; running?: string[] }
export function WorkOverview({ jobs, people, nav, start, running = [] }: Props) {
  const [opened, peek] = useState('')
  const [status, filter] = useState('')
  const inbox = jobs.filter((j) => j.stage === '검토 대기')
  const [waiting, toggleWaiting] = useState(false)
  const [filters, setFilters] = useState(false)
  const rest = waiting ? inbox : jobs
  const stage = rest.some((j) => j.stage === status) ? status : ''
  const [owner, assignee] = useState('')
  const options = people.filter((p) => jobs.some((j) => ownsJob(j, p.id)))
  const picked = options.find((p) => p.id === owner)
  const visible = rest.filter((j) => (!stage || j.stage === stage) && (!picked || ownsJob(j, picked.id)))
  const mixed = jobs.some(isExample) && jobs.some((j) => !isExample(j))
  const keys = (e: KeyboardEvent<HTMLButtonElement>, id: string) => {
    if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === ' ') {
      e.preventDefault()
      if (!e.repeat) peek(opened === id ? '' : id)
    }
    if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault()
      const rows = Array.from(
        e.currentTarget
          .closest('.workOverview')!
          .querySelectorAll<HTMLButtonElement>('button[data-job]'),
      )
      const next = rows[rows.indexOf(e.currentTarget) + (e.key === 'ArrowUp' ? -1 : 1)]
      if (next) {
        next.focus()
        if (opened) {
          peek(next.dataset.job!)
          requestAnimationFrame(() => next.closest('.jobLine')?.scrollIntoView({ block: 'nearest' }))
        }
      }
    }
  }
  function row(j: Job) {
    const review = j.stage === '검토 대기',
      expanded = opened === j.id
    return (
      <div key={j.id} className="jobLine" data-peek={expanded}>
        <button
          className={review ? 'oh-req' : 'oh-row'}
          title={review ? reviewSummary(j) : j.title}
          data-job={j.id}
          onClick={() => nav.report(j)}
          onKeyDown={(e) => keys(e, j.id)}
          aria-keyshortcuts="Space ArrowUp ArrowDown"
          aria-label={review ? tr(j.title + ' 검토', 'Review ' + j.title) : undefined}
        >
          <Kind job={j} />
          <span className="lineTitle">
            <strong>{j.title}</strong>
            {mixed && isExample(j) && <small>{tr('예시', 'Sample')}</small>}
          </span>
          <span className="lineOwner" title={j.by}>
            <Owners job={j} people={people} />
          </span>
          <span className="lineStatus" data-stage={j.stage}>
            {j.stage === '승인 완료' ? <CircleCheck /> : <CircleDashed />}
            {j.flow && j.stage === '진행 중' ? runLabel(j, running.includes(j.id)) : stageLabel(j.stage)}
          </span>
          <time title={tr('수정 시각 ' + j.date, 'Edited ' + showDate(j.date))}>
            {lastEdited(j.date).replace(
              /(\d+)월 (\d+)일 /,
              (_, m, d) => m.padStart(2, '0') + '.' + d.padStart(2, '0') + '  ',
            )}
          </time>
        </button>
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={
            expanded
              ? tr(j.title + ' 미리보기 닫기', 'Close preview of ' + j.title)
              : tr(j.title + ' 미리보기', 'Preview ' + j.title)
          }
          title={
            expanded ? tr('미리보기 닫기 · Esc', 'Close preview · Esc') : tr('미리보기 · Space', 'Preview · Space')
          }
          className="jobPeek"
          onClick={(e) => {
            peek(expanded ? '' : j.id)
            const anchor = e.currentTarget.previousElementSibling as HTMLButtonElement
            anchor.focus({ preventScroll: true })
            requestAnimationFrame(() => anchor.closest('.jobLine')?.scrollIntoView({ block: 'nearest' }))
          }}
        >
          <ChevronDown />
        </button>
        {expanded && (
          <div className="jobExcerpt">
            <DocumentText job={j} />
            <div className="peekActions">
              <button className="readEntire" onClick={() => nav.report(j)}>
                {review ? tr('검토하고 결재하기', 'Review and approve') : tr('문서 열기', 'Open document')}
                <ArrowRight />
              </button>
              {peopleFor(j, people).map((owner) => (
                <button key={owner.id} onClick={() => nav.chat(owner)}>
                  <MessageSquareText />
                  {tr(owner.name + '에게 질문', 'Ask ' + owner.name)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }
  return (
    <div
      className="workOverview"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && opened) {
          e.preventDefault()
          e.currentTarget
            .querySelector<HTMLButtonElement>('.jobLine[data-peek=true] [data-job]')
            ?.focus({ preventScroll: true })
          peek('')
        }
      }}
    >
      <section className="workQueue">
        <div className="indexBar">
          <button
            aria-pressed={!waiting}
            onClick={() => {
              toggleWaiting(false)
              filter('')
              peek('')
            }}
          >
            {tr('최근 업무', 'Recent tasks')}
          </button>
          <button
            aria-pressed={waiting}
            onClick={() => {
              toggleWaiting(true)
              filter('')
              peek('')
            }}
          >
            {tr('검토 대기', 'In review')} <span>{inbox.length}</span>
          </button>
          <div className="rightTools">
            {jobs.length > 0 && jobs.every(isExample) && <small>{tr('예시 업무', 'Sample tasks')}</small>}
            <button
              title={tr('필터', 'Filter')}
              aria-label={tr('필터', 'Filter')}
              aria-expanded={filters}
              data-filtered={!!(stage || picked)}
              onClick={() => setFilters(!filters)}
            >
              <ListFilter />
            </button>
            <button
              onClick={() => nav.open(waiting ? 'approval' : 'jobs')}
              aria-label={
                waiting ? tr('검토 요청 모두 보기', 'See all review requests') : tr('업무 모두 보기', 'See all tasks')
              }
            >
              {tr('전체 보기', 'See all')}
              <ChevronRight />
            </button>
          </div>
        </div>
        {filters && (
          <div className="queueFilters">
            <label className="jobFilter personFilter" data-on={!!picked}>
              <UsersRound />
              <span>{picked?.name || tr('모든 담당자', 'All owners')}</span>
              <ChevronDown />
              <select
                aria-label={tr('최근 업무 담당자', 'Owner of recent tasks')}
                value={picked?.id || ''}
                onChange={(e) => {
                  assignee(e.target.value)
                  peek('')
                }}
              >
                <option value="">{tr('모든 담당자', 'All owners')}</option>
                {options.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            {!waiting && (
              <JobFilter
                stage={stage}
                change={(s) => {
                  filter(s)
                  peek('')
                }}
                label={tr('최근 업무 상태', 'Stage of recent tasks')}
                jobs={rest}
              />
            )}
            {(picked || stage) && (
              <button
                onClick={() => {
                  assignee('')
                  filter('')
                  peek('')
                }}
              >
                {tr('필터 초기화', 'Clear filters')}
              </button>
            )}
          </div>
        )}
        {visible.slice(0, 5).map(row)}
        {visible.length > 5 && (
          <button className="seeRemainder" onClick={() => nav.open(waiting ? 'approval' : 'jobs')}>
            {tr('전체 ' + visible.length + '건 보기', 'See all ' + visible.length)}
            <ChevronRight />
          </button>
        )}
        {!visible.length && (
          <div className="indexEmpty" role="status">
            {picked || stage ? (
              <>
                <span>{tr('조건에 맞는 업무가 없습니다.', 'No task matches the filter.')}</span>
                {!filters && (
                  <button
                    onClick={() => {
                      assignee('')
                      filter('')
                    }}
                  >
                    {tr('필터 초기화', 'Clear filters')}
                  </button>
                )}
              </>
            ) : waiting ? (
              tr('검토할 업무가 없습니다.', 'Nothing to review.')
            ) : (
              <>
                <span>{tr('새로 맡긴 업무가 여기에 표시됩니다.', 'Tasks you assign appear here.')}</span>
                <button onClick={start}>{tr('업무 배정하기', 'Assign a task')}</button>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
