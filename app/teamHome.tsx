'use client'
import { useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  Inbox,
  Video,
  Plus,
  BookOpen,
  Network,
  ScanLine,
  CircleCheck,
  CircleDashed,
  FileText,
  History,
} from 'lucide-react'
import { WorkspaceShell } from './workspaceShell'
import { StudioIcon } from './dotIcons'
import { DotFace } from './dotFaces'
import { DotWindow } from './dotWindow'
import { type Desk, Sheet } from './common'
import { type Job, type Staff, templates } from './studio'
import type { Navigation } from './workspace'
import { isExample, isLiveJob } from './examples'

function Person({ p }: { p?: Staff }) {
  return (
    <span className="oh-face" aria-hidden="true">
      {p ? <DotFace face={p.portrait ?? p.color ?? 0} /> : <FileText />}
    </span>
  )
}
const reviewSummary = (job: Job) => {
  if (isExample(job) && job.id === 'example-0')
    return 'A01은 10 USDC를 더 받았고, A10은 수령 기록이 없습니다.'
  if (isExample(job) && job.id === 'example-2')
    return '보상 조회 방법과 미수령 시 문의 절차를 정리했습니다.'
  return (
    job.body
      .split('\n')
      .map((s) => s.trim())
      .find((s) => s.length > 15) || job.body
  )
}
function Owners({ job, people }: { job: Job; people: Staff[] }) {
  const crew = (job.participants?.length ? job.participants : [job.ownerId])
    .map((id) => people.find((p) => p.id === id))
    .filter((p): p is Staff => !!p)
  if (!crew.length)
    return (
      <>
        <Person />
        <span>{job.by}</span>
      </>
    )
  return (
    <>
      <Person p={crew[0]} />
      <span className="oh-names">
        {crew.length > 2
          ? crew[0].name + ' 외 ' + (crew.length - 1) + '명'
          : crew.map((p) => p.name).join(' · ')}
      </span>
    </>
  )
}
function lastEdited(date: string) {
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
type Props = {
  d: Desk
  nav: Navigation
  settings: () => void
  search: () => void
  tour: () => void
  drawer: boolean
  menu: (val: boolean) => void
  start: () => void
  children?: ReactNode
  active?: Staff
  office: boolean
  seat: (id: string) => void
}
export function TeamHome({
  d,
  nav,
  settings,
  search,
  tour,
  drawer,
  menu,
  start,
  active,
  office,
  seat,
  children,
}: Props) {
  const { title, people } = d.data

  const [askClear, confirm] = useState(false)
  const work = d.data.jobs.filter((j) => isLiveJob(j) === d.live)
  const inbox = work.filter((j) => j.stage === '검토 대기')
  const rest = work.filter((j) => j.stage !== '검토 대기')
  const template = templates.find((t) => t.title === title)
  const mixed = work.some(isExample) && work.some((j) => !isExample(j))
  const atHome = !office && !active
  return (
    <>
      <WorkspaceShell
        home={() => nav.open('home')}
        drawer={drawer}
        menu={menu}
        search={search}
        members={people.map((p) => ({
          name: p.name,
          role: p.role,
          face: p.portrait ?? p.color,
          selected: p.id === active?.id,
          open: () => {
            if (office) {
              seat(p.id)
              menu(false)
            } else nav.profile(p)
          },
          chat: () => nav.chat(p),
        }))}
        add={() => nav.open('hire')}
        manage={() => nav.open('members')}
        settings={settings}
        links={[
          [Inbox, '결재함', () => nav.open('approval'), inbox.length],
          [History, '팀 활동', () => nav.open('activity')],
        ]}
        tools={[
          [ScanLine, '캠페인 점검', () => nav.open('campaign')],
          [BookOpen, '회사 기억', () => nav.open('rules')],
        ]}
        bottom={[Network, '서브넷 연결', () => nav.open('network')]}
        extra={
          <>
            <span>{d.sync}</span>
            <button onClick={() => nav.open('jobs')}>업무 보드</button>
            <button onClick={tour}>English tour</button>
            {work.some(isExample) && <button onClick={() => confirm(true)}>예시 업무 지우기</button>}
          </>
        }
        status={d.live ? '실시간 모드' : '체험 모드'}
        live={d.live}
        connection={() => nav.open('network')}
        page={office ? 'office' : active ? 'person' : 'home'}
        back={
          !office && active
            ? { name: nav.officeOrigin ? '픽셀 오피스' : '팀 홈', run: nav.back }
            : undefined
        }
        actions={
          <>
            <button className="oh-btn" aria-label="회의 소집" onClick={() => nav.open('meeting')}>
              <Video />
              <span>회의 소집</span>
            </button>
            {atHome && (
              <button className="oh-btn oh-new" aria-label="새 업무" onClick={start}>
                <Plus />새 업무
              </button>
            )}
          </>
        }
      >
        {atHome ? (
          <div className="oh-scroll">
            <div className="oh-body">
              <div className="oh-window">
                <DotWindow />
                <div className="oh-sign">
                  <h1>{title}</h1>
                  <div className="oh-desc">
                    {template && <span>{template.desc}</span>}
                    {!template && (
                      <button onClick={() => nav.open('members')} aria-label="팀원 관리">
                        팀원 {people.length}명<ChevronRight />
                      </button>
                    )}
                  </div>
                  <button
                    className="oh-enter"
                    aria-label="픽셀 오피스"
                    onClick={() => nav.open('office')}
                  >
                    <StudioIcon />
                    픽셀 오피스
                    <ArrowUpRight />
                  </button>
                </div>
              </div>
              {!!inbox.length && (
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
                      결재함 <ChevronRight />
                    </button>
                  </div>
                  <div className="oh-requests">
                    {inbox.slice(0, 3).map((j) => {
                      return (
                        <button
                          className="oh-req"
                          key={j.id}
                          onClick={() => nav.report(j)}
                          aria-label={j.title + ' 검토'}
                        >
                          <span className="oh-from" title={j.by}>
                            <Owners job={j} people={people} />
                          </span>
                          <span className="oh-doc">
                            <strong>
                              {j.title}
                              {mixed && isExample(j) && <small>예시</small>}
                            </strong>
                            <span>{reviewSummary(j)}</span>
                          </span>
                          <span className="oh-review">
                            검토하기 <ArrowRight />
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </section>
              )}
              <section className="oh-tail">
                <div className="oh-heading">
                  <h2>최근 업무</h2>
                  <button className="oh-more" onClick={() => nav.open('jobs')}>
                    전체 보기 <ChevronRight />
                  </button>
                </div>
                <div className="oh-history">
                  {rest.slice(0, 5).map((j) => {
                    return (
                      <button key={j.id} className="oh-row" onClick={() => nav.report(j)}>
                        <span className={'oh-stage' + (j.stage === '진행 중' ? ' oh-doing' : '')}>
                          {j.stage === '승인 완료' ? <CircleCheck /> : <CircleDashed />}
                          {j.stage}
                        </span>
                        <strong>
                          {j.title}
                          {mixed && isExample(j) && <small>예시</small>}
                        </strong>
                        <span className="oh-owner" title={j.by}>
                          <Owners job={j} people={people} />
                        </span>
                        <time title={'수정 시각 ' + j.date}>{lastEdited(j.date)}</time>
                      </button>
                    )
                  })}
                  {!rest.length && (
                    <div className="oh-empty">진행 중이거나 승인한 업무가 여기에 표시됩니다.</div>
                  )}
                </div>
              </section>
            </div>
          </div>
        ) : (
          children
        )}
      </WorkspaceShell>
      {askClear && (
        <Sheet small title="예시 업무 삭제" onClose={() => confirm(false)}>
          <div className="sheetBody">
            예시 업무 {work.filter(isExample).length}건과 그 안의 수정 내역을 삭제합니다. 직접 만든
            업무와 회사 규칙은 유지됩니다.
          </div>
          <div className="foot">
            <button className="soft" onClick={() => confirm(false)}>
              취소
            </button>
            <button
              className="danger"
              onClick={() => {
                d.update((db) => ({ ...db, jobs: db.jobs.filter((j) => !isExample(j)) }))
                confirm(false)
              }}
            >
              삭제
            </button>
          </div>
        </Sheet>
      )}
    </>
  )
}
