'use client'
import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { type Desk } from '../common'
import { ownsJob } from '../examples'
import type { Job, Staff } from '../studio'
import { JobList, type Navigation } from '../workspace'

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
  const [personal, filter] = useState(false)
  const assigned = member ? jobs.filter((job) => ownsJob(job, member.id)) : []
  const showPersonal = personal && !!member
  const shown = showPersonal ? assigned : jobs
  return (
    <section className="floorNext pf-reviews">
      <header>
        <h2>검토 대기</h2>
        <div className="pf-filter" role="group" aria-label="검토할 업무 범위">
          <button aria-pressed={!showPersonal} onClick={() => filter(false)}>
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
        <JobList jobs={showPersonal ? shown : shown.slice(0, 3)} d={d} nav={nav} />
      ) : (
        <div className="pf-no-reviews">
          <span role="status">{member?.name} 담당 업무 중 검토를 기다리는 문서가 없습니다.</span>
          <button onClick={() => filter(false)}>팀 전체 보기</button>
        </div>
      )}
    </section>
  )
}
