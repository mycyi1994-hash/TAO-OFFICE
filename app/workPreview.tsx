'use client'
import { type KeyboardEvent, useState } from 'react'
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleDashed,
  FileText,
  ListFilter,
  MessageSquareText,
  PencilLine,
} from 'lucide-react'
import { DotFace } from './dotFaces'
import { isExample } from './examples'
import { type Job, type Staff } from './studio'
import { type Navigation } from './workspace'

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
  return (
    <>
      <span className="collaborators" aria-hidden>
        {crew.length ? (
          crew.slice(0, 2).map((p) => (
            <span className="oh-face" key={p.id}>
              <DotFace face={p.portrait ?? p.color} />
            </span>
          ))
        ) : (
          <FileText />
        )}
      </span>
      <span className="oh-names">
        {!crew.length
          ? job.by
          : crew.length > 2
            ? crew[0].name + ' 외 ' + (crew.length - 1) + '명'
            : crew.map((p) => p.name).join(' · ')}
      </span>
    </>
  )
}

function reviewSummary(job: Job) {
  if (!job.revision?.length && isExample(job) && job.id === 'example-0')
    return 'A01은 10 USDC를 더 받았고, A10은 수령 기록이 없습니다.'
  if (!job.revision?.length && isExample(job) && job.id === 'example-2')
    return '보상 조회 방법과 미수령 시 문의 절차를 정리했습니다.'
  return (
    job.body
      .split('\n')
      .map((s) => s.trim())
      .find((s) => s.length > 15) || job.body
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
      {!paragraphs.length && <p>아직 작성된 내용이 없습니다.</p>}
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
      {stage || '모든 상태'}
      <ChevronDown />
      <select aria-label={label} value={stage} onChange={(e) => change(e.target.value)}>
        <option value="">모든 상태</option>
        {options.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </label>
  )
}

type Props = { jobs: Job[]; people: Staff[]; nav: Navigation; draft: string; start: () => void }
export function WorkOverview({ jobs, people, nav, draft, start }: Props) {
  const [opened, peek] = useState('')
  const [status, filter] = useState('')
  const inbox = jobs.filter((j) => j.stage === '검토 대기')
  const rest = jobs.filter((j) => j.stage !== '검토 대기')
  const stage = rest.some((j) => j.stage === status) ? status : ''
  const visible = rest.filter((j) => !stage || j.stage === stage)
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
        if (opened) peek(next.dataset.job!)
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
          data-job={j.id}
          onClick={() => nav.report(j)}
          onKeyDown={(e) => keys(e, j.id)}
          aria-keyshortcuts="Space ArrowUp ArrowDown"
          aria-label={review ? j.title + ' 검토' : undefined}
        >
          <span className={review ? 'oh-from' : 'oh-owner'} title={j.by}>
            <Owners job={j} people={people} />
          </span>
          {review ? (
            <span className="oh-doc">
              <strong>
                {j.title}
                {mixed && isExample(j) && <small>예시</small>}
              </strong>
              <span>{reviewSummary(j)}</span>
            </span>
          ) : (
            <>
              <strong>
                {j.title}
                {mixed && isExample(j) && <small>예시</small>}
              </strong>
              <span className={'oh-stage' + (j.stage === '승인 완료' ? '' : ' oh-doing')}>
                {j.stage === '승인 완료' ? <CircleCheck /> : <CircleDashed />}
                {j.stage}
              </span>
            </>
          )}
          <time title={'수정 시각 ' + j.date}>{lastEdited(j.date)}</time>
        </button>
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={j.title + (expanded ? ' 미리보기 닫기' : ' 미리보기')}
          title={expanded ? '미리보기 닫기 · Esc' : '미리보기 · Space'}
          className="jobPeek"
          onClick={() => peek(expanded ? '' : j.id)}
        >
          <ChevronDown />
        </button>
        {expanded && (
          <div className="jobExcerpt">
            <DocumentText job={j} />
            <div className="peekActions">
              <button className="readEntire" onClick={() => nav.report(j)}>
                {review ? '검토하고 결재하기' : '문서 열기'}
                <ArrowRight />
              </button>
              {peopleFor(j, people)
                .slice(0, 1)
                .map((owner) => (
                  <button key={owner.id} onClick={() => nav.chat(owner)}>
                    <MessageSquareText />
                    {owner.name}에게 질문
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
      {draft.trim() && (
        <button className="homeDraft" onClick={start}>
          <PencilLine />
          <b>작성 중</b>
          <span>{draft}</span>
          <strong>
            이어서 작성
            <ChevronRight />
          </strong>
        </button>
      )}
      {inbox.length > 0 && (
        <section className="oh-priority">
          <div className="oh-heading">
            <h2>
              검토 요청 <b>{inbox.length}</b>
            </h2>
            <button
              className="oh-more"
              aria-label="검토 요청 모두 보기"
              onClick={() => nav.open('approval')}
            >
              결재함 열기
              <ChevronRight />
            </button>
          </div>
          <div className="oh-requests">{inbox.slice(0, 3).map(row)}</div>
        </section>
      )}
      <section className="oh-tail">
        <div className="oh-heading">
          <h2>최근 업무</h2>
          <JobFilter
            stage={stage}
            change={(s) => {
              filter(s)
              peek('')
            }}
            label="최근 업무 상태"
            jobs={rest}
          />
          <button className="oh-more" onClick={() => nav.open('jobs')}>
            전체 보기 <ChevronRight />
          </button>
        </div>
        <div className="oh-history">
          {visible.slice(0, 5).map(row)}
          {!rest.length && (
            <div className="oh-empty">
              {!jobs.length ? '아직 등록된 업무가 없습니다.' : '현재 모든 업무가 검토 대기 중입니다.'}
              <button onClick={start}>
                <PencilLine />
                업무 작성
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
