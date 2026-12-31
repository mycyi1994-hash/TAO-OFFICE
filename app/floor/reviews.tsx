'use client'
import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { type Desk } from '../common'
import { isExample, isLiveJob, ownsJob } from '../examples'
import type { Job, Staff } from '../studio'
import type { Navigation } from '../workspace'
import { Portrait } from '../room'
import { lastEdited, peopleFor } from '../workPreview'

// Filtering follows the selected desk. The inbox always opens the unfiltered queue.
export function SeatReviews({
  jobs,
  member,
  d,
  nav,
}: {
  jobs: Job[]
  member?: Staff
  d: Desk
  nav: Navigation
}) {
  const [expanded, expand] = useState(false)
  const [personal, filter] = useState(false)
  const assigned = member ? jobs.filter((job) => ownsJob(job, member.id)) : []
  const showPersonal = personal && !!member
  const shown = showPersonal ? assigned : jobs
  return (
    <section className="floorNext pf-reviews">
      <header>
        <h2>검토 대기</h2>
        <div className="pf-filter" role="group" aria-label="검토할 업무 범위">
          <button
            aria-pressed={!showPersonal}
            onClick={() => {
              filter(false)
              expand(false)
            }}
          >
            팀 전체 <span>{jobs.length}</span>
          </button>
          {member && (
            <button aria-pressed={showPersonal} onClick={() => filter(true)}>
              <span className="pf-filter-name">{member.name} 담당</span>
              <span>{assigned.length}</span>
            </button>
          )}
        </div>
        <button className="ink-link" onClick={() => nav.open('approval')}>
          결재함 열기 <ChevronRight />
        </button>
      </header>
      {shown.length ? (
        <div className="pf-queue jobTable">
          {(showPersonal || expanded ? shown : shown.slice(0, 3)).map((job) => {
            const crew = peopleFor(job, d.data.people)
            const by =
              crew.length > 2
                ? crew[0].name + ' 외 ' + (crew.length - 1) + '명'
                : crew.map((p) => p.name).join(' · ') || job.by
            const summary =
              isExample(job) && !job.revision?.length && job.id === 'example-0'
                ? 'A01은 10 USDC를 더 받았고, A10은 수령 기록이 없습니다.'
                : isExample(job) && !job.revision?.length && job.id === 'example-2'
                  ? '보상 조회 방법과 미수령 시 문의 절차를 정리했습니다.'
                  : job.body.split('\n').filter(Boolean)[0]
            return (
              <button key={job.id} className="taskRow" onClick={() => nav.report(job)}>
                <span className="pf-team" title={job.by}>
                  {!!crew.length && (
                    <span aria-hidden className="pf-faces">
                      {crew.slice(0, 2).map((p) => (
                        <Portrait p={p} key={p.id} size={32} />
                      ))}
                    </span>
                  )}
                  <span>{by}</span>
                </span>
                <span className="pf-subject">
                  <strong>{job.title}</strong>
                  <span className="pf-source">
                    {isExample(job)
                      ? '예시'
                      : isLiveJob(job)
                        ? '실시간'
                        : job.mode === '합성 시연'
                          ? '합성'
                          : '체험'}
                  </span>
                  <small>{summary}</small>
                </span>
                <time>{lastEdited(job.date)}</time>
                <ChevronRight aria-hidden />
              </button>
            )
          })}
          {!showPersonal && shown.length > 3 && (
            <button aria-expanded={expanded} className="pf-open-all" onClick={() => expand(!expanded)}>
              {expanded ? '접기' : '나머지 ' + (shown.length - 3) + '건 보기'}
              <ChevronDown />
            </button>
          )}
        </div>
      ) : (
        <div className="pf-no-reviews">
          <span role="status">{member?.name} 담당 업무 중 검토를 기다리는 문서가 없습니다.</span>
          <button onClick={() => filter(false)}>팀 전체 보기</button>
        </div>
      )}
    </section>
  )
}
