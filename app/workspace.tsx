'use client'
import { useState, useEffect } from 'react'
import {
  Plus,
  CalendarDays,
  Video,
  LayoutTemplate,
  Box,
  MessageSquareText,
  ArrowUpRight,
  Ellipsis,
  ChevronRight,
  FileText,
  MessagesSquare,
  ScanLine,
  ChartNoAxesCombined,
  ListChecks,
  Search,
  CircleCheck,
  Settings2,
  Inbox,
  X,
  BookOpen,
  ArrowLeft,
  Network,
  ArrowRight,
} from 'lucide-react'
import { Portrait } from './room'
import { Sheet, type Desk } from './common'
import { isExample, ownsJob, isLiveJob } from './examples'
import { catalog, nets, type Staff, type Job } from './studio'

export type Navigation = {
  chat: (p: Staff) => void
  profile: (p: Staff) => void
  edit: (p: Staff) => void
  assign: (p?: Staff) => void
  report: (job: Job) => void
  open: (
    to:
      | 'jobs'
      | 'approval'
      | 'hire'
      | 'templates'
      | 'campaign'
      | 'activity'
      | 'network'
      | 'meeting'
      | 'rules'
      | 'office'
      | 'home',
  ) => void
}

function Today() {
  const [date, show] = useState('')
  useEffect(() => {
    function refresh() {
      show(
        new Intl.DateTimeFormat('ko-KR', {
          timeZone: 'Asia/Seoul',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          weekday: 'long',
        }).format(new Date()),
      )
    }
    refresh()
    const interval = setInterval(refresh, 60_000)
    return () => clearInterval(interval)
  }, [])
  return (
    <div className="dateLine">
      <CalendarDays />
      {date}
    </div>
  )
}

function Employees({ d, nav }: { d: Desk; nav: Navigation }) {
  const { people } = d.data
  const [menu, select] = useState('')
  useEffect(() => {
    if (!menu) return
    function close() {
      select('')
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('click', close)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('keydown', escape)
    }
  }, [menu])
  return (
    <section className="teamSection">
      <div className="sectionHead">
        <h2>
          AI 직원 <span>{people.length}</span>
        </h2>
        <div className="flex">
          <button className="subAction" aria-label="템플릿" onClick={() => nav.open('templates')}>
            <LayoutTemplate />
            조직 템플릿
          </button>
          <i className="divider" />
          <button
            className="subAction accent"
            aria-label="직원 채용"
            disabled={people.length >= 10}
            onClick={() => nav.open('hire')}
          >
            <Plus />
            직원 추가
          </button>
        </div>
      </div>
      <div className="staffGrid">
        {people.map((p) => (
          <article className="teamCard" key={p.id}>
            <button
              className="cardPerson"
              onClick={() => nav.profile(p)}
              aria-label={p.name + ' 프로필'}
            >
              <span className="personalPhoto">
                <Portrait p={p} size={64} />
                <i
                  className={d.working.includes(p.id) ? 'workingDot' : 'activeDot'}
                  title={
                    d.working.includes(p.id)
                      ? '작성 중'
                      : d.live && !d.configs[64]
                        ? '연결 필요'
                        : '대기 중'
                  }
                />
              </span>
              <span className="cardIdentity">
                <b>{p.name}</b>
                <small>{p.role}</small>
              </span>
            </button>
            <button
              className="more icon"
              aria-expanded={menu === p.id}
              aria-label={p.name + ' 더보기'}
              onClick={(e) => {
                e.stopPropagation()
                select(menu === p.id ? '' : p.id)
              }}
            >
              <Ellipsis />
            </button>
            {menu === p.id && (
              <div className="staffMenu">
                <button onClick={() => nav.profile(p)}>
                  <BookOpen />
                  직원 프로필
                </button>
                <button onClick={() => nav.edit(p)}>
                  <Settings2 />
                  직원 설정
                </button>
                <button onClick={() => nav.assign(p)}>
                  <ListChecks />
                  업무 맡기기
                </button>
              </div>
            )}
            <div className="cardControls">
              <button aria-label={p.name + ' 1:1 대화'} onClick={() => nav.chat(p)}>
                <MessageSquareText />
                <span>1:1 대화</span>
              </button>
              <button
                title={p.name + '에게 업무 맡기기'}
                aria-label={p.name + '에게 업무 맡기기'}
                onClick={() => nav.assign(p)}
              >
                <ListChecks />
              </button>
            </div>
          </article>
        ))}
        {!people.length && (
          <button className="emptyTeam" onClick={() => nav.open('hire')}>
            <Plus />첫 직원 추가
          </button>
        )}
      </div>
    </section>
  )
}
const stages = ['진행 중', '검토 대기', '수정 요청', '승인 완료']
export function JobList({ jobs, d, nav }: { jobs: Job[]; d: Desk; nav: Navigation }) {
  if (!jobs.length)
    return (
      <div className="emptyTeam">
        <Inbox />
        아직 업무 기록이 없습니다.
        <button className="textBtn" onClick={() => nav.assign()}>
          새 업무 시작
          <ArrowRight />
        </button>
      </div>
    )
  return (
    <div className="jobTable">
      <div className="tableLine tableLabels">
        <span>업무명</span>
        <span>담당 직원</span>
        <span>상태</span>
        <span>업데이트</span>
      </div>
      {jobs.map((j) => {
        const ids = j.participants || [j.ownerId]
        const crew = ids
          .map((id) => d.data.people.find((p) => p.id === id))
          .filter((p): p is Staff => !!p)
        const Icon =
          j.run || /지급 내역/.test(j.title)
            ? ScanLine
            : /회의/.test(j.title)
              ? Video
              : /FAQ/.test(j.title)
                ? MessagesSquare
                : /분석|리서치/.test(j.title)
                  ? ChartNoAxesCombined
                  : FileText
        const live = isLiveJob(j)
        return (
          <button className="tableLine taskRow" key={j.id} onClick={() => nav.report(j)}>
            <span className="jobTitle">
              <Icon />
              <span>{j.title}</span>
              {!isExample(j) && (
                <small className={live ? 'sourceLive' : ''}>
                  {live ? '실시간' : j.mode === '합성 시연' ? '합성' : '체험'}
                </small>
              )}
            </span>
            <span className="taskOwner" title={j.by}>
              {crew.length > 0 && (
                <span className="ownerFaces">
                  {crew.slice(0, 3).map((p) => (
                    <Portrait key={p.id} p={p} size={25} />
                  ))}
                </span>
              )}
              <span>{crew.length ? (crew.length === 1 ? crew[0].name : crew.length + '명') : j.by}</span>
            </span>
            <span className={'stage stage' + stages.indexOf(j.stage)}>
              {j.stage === '승인 완료' ? <CircleCheck /> : <i />}
              {j.stage}
            </span>
            <span className="updated">{j.date}</span>
            <ChevronRight className="taskArrow" />
          </button>
        )
      })}
    </div>
  )
}

export function Home({ d, nav }: { d: Desk; nav: Navigation }) {
  const { title, jobs } = d.data
  const examples = jobs.some(isExample)
  const [clean, confirm] = useState(false)
  return (
    <div className="pageScroll" key="team">
      <div className="homeContent">
        <section className="officeBanner">
          <Today />
          <h1 title={title}>{title}</h1>
          <div className="bannerActions">
            <button className="primary" onClick={() => nav.assign()}>
              <Plus />새 업무 맡기기
            </button>
            <button className="soft" onClick={() => nav.open('meeting')}>
              <Video />
              회의 소집
            </button>
          </div>
          <button className="officeSwitch" onClick={() => nav.open('office')}>
            <Box />
            픽셀 오피스
            <ArrowUpRight />
          </button>
        </section>
        <Employees d={d} nav={nav} />
        <section>
          <div className="sectionHead">
            <div className="flex">
              <h2>최근 업무</h2>
              {examples && (
                <button
                  className="sampleLabel"
                  title="초기 예시 업무 삭제"
                  onClick={() => confirm(true)}
                >
                  {jobs.every(isExample) ? '예시 데이터' : '예시 포함'}
                  <X />
                </button>
              )}
            </div>
            <button className="subAction" onClick={() => nav.open('jobs')}>
              전체 보기
              <ChevronRight />
            </button>
          </div>
          <JobList jobs={jobs.slice(0, 5)} d={d} nav={nav} />
        </section>
        {clean && (
          <Sheet small title="예시 업무 삭제" onClose={() => confirm(false)}>
            <div className="sheetBody">
              <p>
                처음 제공한 예시 업무 {jobs.filter(isExample).length}건과 그 안의 수정 내역을 삭제합니다.
                직접 만든 업무와 회사 규칙은 유지됩니다.
              </p>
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
                예시 삭제
              </button>
            </div>
          </Sheet>
        )}
      </div>
    </div>
  )
}

export function EmployeeHome({ d, p, nav }: { d: Desk; p: Staff; nav: Navigation }) {
  const jobs = d.data.jobs.filter((j) => ownsJob(j, p.id))
  const [filter, choose] = useState('')
  const tasks = jobs.filter((j) => !filter || j.stage === filter)
  return (
    <div className="pageScroll">
      <div className="homeContent employeeContent">
        <button className="subAction back" onClick={() => nav.open('home')}>
          <ArrowLeft />팀 홈
        </button>
        <section className="resume">
          <div className="resumeHead">
            <Portrait p={p} size={88} />
            <div className="grow">
              <p>{p.role}</p>
              <h1>{p.name}</h1>
              <span>
                {p.rank || '팀원'}　·　{p.voice} 성격
              </span>
            </div>
            <div className="flex">
              <button className="primary" onClick={() => nav.assign(p)}>
                <Plus />
                업무 맡기기
              </button>
              <button className="soft" onClick={() => nav.chat(p)}>
                <MessageSquareText />
                1:1 대화
              </button>
              <button
                className="soft"
                aria-label="직원 설정"
                title="직원 설정"
                onClick={() => nav.edit(p)}
              >
                <Settings2 />
              </button>
            </div>
          </div>
          <div className="bioLines">
            <div>
              <span>담당 업무</span>
              <p>{p.skill}</p>
            </div>
            {p.instructions && (
              <div>
                <span>업무 지침</span>
                <p>{p.instructions}</p>
              </div>
            )}
            <div>
              <span>사용 권한</span>
              <div className="toolBadges">
                {p.tools.length
                  ? p.tools.map((n) => (
                      <button key={n} onClick={() => nav.open('network')}>
                        <Network />
                        {catalog[nets.findIndex((v) => v === n)][0]} · SN{n}
                      </button>
                    ))
                  : '없음'}
              </div>
            </div>
          </div>
          <div className="actionStats">
            {[
              ['참여 업무', ''],
              ['검토 대기', '검토 대기'],
              ['승인 완료', '승인 완료'],
            ].map(([label, value]) => (
              <button key={label} onClick={() => choose(value)} aria-pressed={value === filter}>
                {label}
                <b>{jobs.filter((j) => !value || j.stage === value).length}</b>
              </button>
            ))}
          </div>
        </section>
        <div className="sectionHead">
          <h2>{filter || '함께한 업무'}</h2>
          {tasks.some(isExample) && <small>예시 업무 포함</small>}
        </div>
        <JobList jobs={tasks} d={d} nav={nav} />
      </div>
    </div>
  )
}

export function QuickFind({ d, nav, close }: { d: Desk; nav: Navigation; close: () => void }) {
  const [q, set] = useState('')
  const query = q.toLowerCase().trim()
  const matches = (...strings: string[]) => strings.join(' ').toLowerCase().includes(query)
  const staff = d.data.people.filter((p) => matches(p.name, p.role, p.skill))
  const jobs = d.data.jobs.filter((j) => matches(j.title, j.by, j.body)).slice(0, 15)
  const options = [
    ['campaign', '캠페인 점검'],
    ['approval', '결재함'],
    ['office', '픽셀 오피스'],
    ['activity', '팀 활동'],
    ['rules', '회사 기억'],
    ['network', '서브넷 연결'],
  ] as const
  const links = options.filter(([, title]) => matches(title))
  return (
    <Sheet title="통합 검색" icon={<Search />} onClose={close}>
      <div className="sheetBody quickFind">
        <input
          ref={(el) => {
            if (el && !el.value) queueMicrotask(() => el.focus())
          }}
          type="search"
          value={q}
          onChange={(e) => set(e.target.value)}
          placeholder="직원, 업무, 메뉴 검색"
          aria-label="통합 검색어"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              if (staff.length) nav.profile(staff[0])
              else if (jobs.length) nav.report(jobs[0])
              else if (links.length) nav.open(links[0][0])
            }
          }}
        />
        {staff.length > 0 && <h4>직원</h4>}
        {staff.map((p) => (
          <button key={p.id} onClick={() => nav.profile(p)}>
            <Portrait p={p} size={30} />
            {p.name}
            <small>{p.role}</small>
          </button>
        ))}
        {jobs.length > 0 && <h4>업무</h4>}
        {jobs.map((j) => (
          <button key={j.id} onClick={() => nav.report(j)}>
            <FileText />
            <span>{j.title}</span>
            <small>{j.mode}</small>
          </button>
        ))}
        {links.length > 0 && <h4>바로가기</h4>}
        {links.map(([to, label]) => (
          <button key={to} onClick={() => nav.open(to)}>
            <ArrowUpRight />
            {label}
          </button>
        ))}
        {!staff.length && !jobs.length && !links.length && <p className="hint">검색 결과가 없습니다.</p>}
      </div>
    </Sheet>
  )
}
