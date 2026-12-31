'use client'
import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { type Desk } from '../common'
import { isExample, isLiveJob, ownsJob } from '../examples'
import type { Job, Staff } from '../studio'
import type { Navigation } from '../workspace'
import { Portrait } from '../room'
import { lastEdited, peopleFor } from '../workPreview'
import { tr, english, showDate } from '../lang'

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
        <h2>{tr('검토 대기', 'In review')}</h2>
        <div className="pf-filter" role="group" aria-label={tr('검토할 업무 범위', 'Tasks to review')}>
          <button
            aria-pressed={!showPersonal}
            onClick={() => {
              filter(false)
              expand(false)
            }}
          >
            {tr('팀 전체', 'Whole team')} <span>{jobs.length}</span>
          </button>
          {member && (
            <button aria-pressed={showPersonal} onClick={() => filter(true)}>
              <span className="pf-filter-name">
                {tr(member.name + ' 담당', 'Owned by ' + member.name)}
              </span>
              <span>{assigned.length}</span>
            </button>
          )}
        </div>
        <button className="ink-link" onClick={() => nav.open('approval')}>
          {tr('결재함 열기', 'Open approvals')} <ChevronRight />
        </button>
      </header>
      {shown.length ? (
        <div className="pf-queue jobTable">
          {(showPersonal || expanded ? shown : shown.slice(0, 3)).map((job) => {
            const crew = peopleFor(job, d.data.people)
            const by =
              crew.length > 2
                ? tr(
                    crew[0].name + ' 외 ' + (crew.length - 1) + '명',
                    crew[0].name + ' +' + (crew.length - 1),
                  )
                : crew.map((p) => p.name).join(' · ') || job.by
            const summary =
              isExample(job) && !job.revision?.length && job.id === 'example-0'
                ? tr(
                    'A01은 10 USDC를 더 받았고, A10은 수령 기록이 없습니다.',
                    'A01 received 10 USDC too much and A10 has no payout record.',
                  )
                : isExample(job) && !job.revision?.length && job.id === 'example-2'
                  ? tr(
                      '보상 조회 방법과 미수령 시 문의 절차를 정리했습니다.',
                      'Covers how to check a reward and where to ask when it is missing.',
                    )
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
                      ? tr('예시', 'Sample')
                      : isLiveJob(job)
                        ? tr('실시간', 'Live')
                        : job.mode === '합성 시연'
                          ? tr('합성', 'Synthetic')
                          : job.mode === '온체인 대조'
                            ? tr('온체인', 'On-chain')
                            : tr('체험', 'Demo')}
                  </span>
                  <small>{summary}</small>
                </span>
                <time>{english() ? showDate(job.date) : lastEdited(job.date)}</time>
                <ChevronRight aria-hidden />
              </button>
            )
          })}
          {!showPersonal && shown.length > 3 && (
            <button aria-expanded={expanded} className="pf-open-all" onClick={() => expand(!expanded)}>
              {expanded
                ? tr('접기', 'Show less')
                : tr('나머지 ' + (shown.length - 3) + '건 보기', 'Show ' + (shown.length - 3) + ' more')}
              <ChevronDown />
            </button>
          )}
        </div>
      ) : (
        <div className="pf-no-reviews">
          <span role="status">
            {tr(
              (member?.name ?? '') + ' 담당 업무 중 검토를 기다리는 문서가 없습니다.',
              member
                ? 'Nothing owned by ' + member.name + ' is waiting for review.'
                : 'Nothing is waiting for review.',
            )}
          </span>
          <button onClick={() => filter(false)}>{tr('팀 전체 보기', 'Show whole team')}</button>
        </div>
      )}
    </section>
  )
}
