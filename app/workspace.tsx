'use client'
import { useState, useEffect } from 'react'
import {
  Plus,
  ChevronDown,
  UsersRound,
  ArrowUp,
  ArrowUpRight,
  Video,
  LayoutTemplate,
  MessageSquareText,
  ChevronRight,
  FileText,
  MessagesSquare,
  ScanLine,
  ChartNoAxesCombined,
  Search,
  CircleCheck,
  Settings2,
  Inbox,
  CalendarDays,
  History,
  NotebookText,
  ListFilter,
  Network,
  ArrowRight,
} from 'lucide-react'
import { PersonHeader } from './floor/frame'
import { Portrait } from './room'
import { Sheet, type Desk } from './common'
import { isExample, ownsJob, isLiveJob } from './examples'
import { catalog, nets, chatKey, rulesFor, type Staff, type Job } from './studio'

export type Navigation = {
  chat: (p: Staff) => void
  profile: (p: Staff) => void
  back: () => void
  officeOrigin: boolean
  edit: (p: Staff) => void
  assign: (p?: Staff) => void
  report: (job: Job) => void
  open: (
    to:
      | 'members'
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

export function Directory({ d, nav, close }: { d: Desk; nav: Navigation; close: () => void }) {
  const { people } = d.data
  return (
    <Sheet title="팀 관리" onClose={close}>
      <div className="sheetBody directory">
        <div className="split">
          <button className="soft" aria-label="템플릿" onClick={() => nav.open('templates')}>
            <LayoutTemplate />
            조직 템플릿
          </button>
          <button
            className="primary"
            aria-label="직원 채용"
            disabled={people.length >= 10}
            onClick={() => nav.open('hire')}
          >
            <Plus />
            직원 추가
          </button>
        </div>
        {people.map((p) => (
          <article className="teamCard" key={p.id}>
            <button className="rowName" aria-label={p.name + ' 프로필'} onClick={() => nav.profile(p)}>
              <Portrait p={p} />
              <b>{p.name}</b>
              <small>{p.role}</small>
            </button>
            <button aria-label={p.name + ' 1:1 대화'} title="1:1 대화" onClick={() => nav.chat(p)}>
              <MessageSquareText />
            </button>
            <button
              aria-label={p.name + '에게 업무 맡기기'}
              title="업무 맡기기"
              onClick={() => nav.assign(p)}
            >
              <Plus />
            </button>
            <button aria-label={p.name + ' 직원 설정'} title="직원 설정" onClick={() => nav.edit(p)}>
              <Settings2 />
            </button>
          </article>
        ))}
      </div>
    </Sheet>
  )
}
export function Brief({
  d,
  nav,
  selected,
  onSelect,
  question,
  write,
  submit,
  office = false,
}: {
  d: Desk
  nav: Navigation
  selected?: Staff
  onSelect: (id: string) => void
  question: string
  write: (v: string) => void
  submit: () => void
  office?: boolean
}) {
  const team = d.data.people
  if (!team.length)
    return (
      <div className="emptyTeam">
        <button onClick={() => nav.open('templates')}>
          <LayoutTemplate />
          조직 템플릿
        </button>
        <button className="primary" onClick={() => nav.open('hire')}>
          <Plus />첫 직원 추가
        </button>
      </div>
    )
  return (
    <section className={'ink-brief' + (office ? ' compactBrief' : '')}>
      <textarea
        rows={1}
        maxLength={1400}
        aria-label="업무 지시"
        value={question}
        onChange={(e) => write(e.target.value)}
        placeholder={(selected ? selected.name + '에게' : '팀에') + ' 어떤 일을 맡길까요?'}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
      />
      <div className="ink-options">
        {!office && (
          <label className="pickBtn">
            {selected ? <Portrait p={selected} size={22} /> : <UsersRound />}
            <b>{selected?.name || '팀 전체'}</b>
            <ChevronDown />
            <select
              aria-label="업무 담당자"
              value={selected?.id ?? ''}
              onChange={(e) => onSelect(e.target.value)}
            >
              <option value="">팀 전체</option>
              {team.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name} · {p.role}
                </option>
              ))}
            </select>
          </label>
        )}
        {!office && (
          <button onClick={() => nav.open('meeting')} className="ink-secondary">
            <Video />
            회의 소집
          </button>
        )}
        <button className="ink-cta" aria-label="업무 지시하기" onClick={submit}>
          업무 맡기기
          <ArrowUp />
        </button>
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
      <div hidden className="tableLine tableLabels">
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
              <i className="taskGlyph">
                <Icon />
              </i>
              <span title={j.title}>{j.title}</span>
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

export function Home({ d, nav, brief }: { d: Desk; nav: Navigation; brief: React.ReactNode }) {
  const jobs = d.data.jobs.filter((j) => isLiveJob(j) === d.live)
  const [filter, setFilter] = useState('')
  const [expanded, expand] = useState(false)
  const filtered = jobs.filter((j) => !filter || j.stage === filter)
  const order = ['검토 대기', '수정 요청', '진행 중', '승인 완료']
  const visible = filtered.sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage))
  const examples = jobs.some(isExample)
  const [clean, confirm] = useState(false)
  return (
    <div className="pageScroll" key="team">
      <div className="homeContent">
        <div className="ink-mast studioTitle">
          <h1>오늘의 업무</h1>
          <Today />
        </div>
        {brief}
        <section className="ink-work">
          <div className="ink-view">
            <div className="ink-tabs">
              {[
                ['', '전체'],
                ['검토 대기', '검토 대기'],
                ['진행 중', '진행 중'],
              ].map(([k, name]) => (
                <button
                  key={name}
                  aria-pressed={filter === k}
                  onClick={() => {
                    setFilter(k)
                    expand(false)
                  }}
                >
                  {name}
                  {k === '검토 대기' && <b>{jobs.filter((j) => j.stage === k).length}</b>}
                </button>
              ))}
            </div>
            <button className="ink-link" onClick={() => nav.open('jobs')}>
              <ListFilter />
              업무 보드
            </button>
          </div>
          {visible.length ? (
            <>
              <JobList jobs={expanded ? visible : visible.slice(0, 7)} d={d} nav={nav} />
              {visible.length > 7 && (
                <button className="ink-link" aria-expanded={expanded} onClick={() => expand(!expanded)}>
                  {expanded ? '접기' : visible.length - 7 + '건 더 보기'}
                </button>
              )}
            </>
          ) : filter ? (
            <p className="ink-empty">{filter}인 업무가 없습니다.</p>
          ) : (
            <p className="ink-empty">팀에 맡긴 업무가 여기에 표시됩니다.</p>
          )}
          {examples && (
            <button className="ink-sample" onClick={() => confirm(true)}>
              {jobs.every(isExample) ? '예시 업무' : '예시 포함'} · 예시 지우기
            </button>
          )}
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
  const jobs = d.data.jobs.filter((j) => ownsJob(j, p.id) && isLiveJob(j) === d.live)
  const [filter, choose] = useState('')
  const tasks = jobs.filter((j) => !filter || j.stage === filter)
  const recent = d.data.chats[chatKey(p.id, d.live)]?.at(-1)
  const current = jobs.find((j) => j.stage === '검토 대기') ?? jobs.find((j) => j.stage !== '승인 완료')
  const rules = rulesFor(d.data, d.live)
  return (
    <div className="pageScroll">
      <div className="homeContent studioProfile">
        <section className="resume">
          <PersonHeader
            back={nav.officeOrigin ? '픽셀 오피스' : '팀 홈'}
            onBack={nav.back}
            avatar={<Portrait p={p} size={78} />}
            name={p.name}
            role={p.role}
            description={p.skill}
            edit={() => nav.edit(p)}
            actions={
              <>
                <button className="studioMain" onClick={() => nav.assign(p)}>
                  <Plus />
                  업무 맡기기
                </button>
                <button className="studioSoft" onClick={() => nav.chat(p)}>
                  <MessageSquareText />
                  1:1 대화
                </button>
              </>
            }
          />
          <div className="personFocus">
            {current ? (
              <button className="spotlight" onClick={() => nav.report(current)}>
                <small>
                  <FileText />
                  {isExample(current) ? '예시 업무 · ' : ''}
                  {current.stage}
                </small>
                <strong>{current.title}</strong>
                <p>
                  {current.body
                    .split('\n')
                    .filter(Boolean)
                    .find((line) => line.length > 25) ?? current.body}
                </p>
                <span>
                  업무 열기 <ArrowRight />
                </span>
              </button>
            ) : (
              <button className="spotlight" onClick={() => nav.assign(p)}>
                <small>
                  <FileText />
                  담당 업무
                </small>
                <strong>{p.name}에게 새 업무 맡기기</strong>
                <p>{p.instructions || p.skill}</p>
                <span>
                  요청 작성 <ArrowRight />
                </span>
              </button>
            )}
            <button className="spotlight" onClick={() => nav.chat(p)}>
              <small>
                <History />
                최근 대화
              </small>
              <strong>
                {recent ? (recent.who === '나' ? '내 메시지' : p.name + '의 답변') : '첫 대화 시작하기'}
              </strong>
              <p>{recent?.text || '담당할 일을 의논하고, 답변을 다른 팀원에게 위임할 수 있습니다.'}</p>
              <span>
                {recent ? '이어서 대화' : '대화 시작'} <ArrowRight />
              </span>
            </button>
          </div>
          <details className="ink-bio">
            <summary>
              <NotebookText />
              업무 지침과 기억{' '}
              <span>
                {p.rank || '팀원'} · {p.voice} 성격
              </span>
              <ChevronDown />
            </summary>
            <div className="bioLines">
              <div>
                <span>업무 지침</span>
                <p>{p.instructions || p.skill}</p>
              </div>
              <div>
                <span>개인 메모</span>
                <p>{p.memo || '저장한 메모가 없습니다.'}</p>
              </div>
              <div>
                <span>회사 기억</span>
                <p>{rules[0] || '이 모드에서 저장한 회사 규칙이 없습니다.'}</p>
              </div>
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
              <button className="ink-link" onClick={() => nav.edit(p)}>
                <Settings2 />
                지침 편집
              </button>
              <button className="ink-link" onClick={() => nav.open('rules')}>
                회사 기억 열기 <ChevronRight />
              </button>
            </div>
          </details>
          <div className="ink-view">
            <div className="ink-tabs">
              {[
                ['전체 업무', ''],
                ['검토 대기', '검토 대기'],
                ['승인 완료', '승인 완료'],
              ].map(([label, value]) => (
                <button key={label} onClick={() => choose(value)} aria-pressed={value === filter}>
                  {label}
                  <b>{jobs.filter((j) => !value || j.stage === value).length}</b>
                </button>
              ))}
            </div>
            {tasks.some(isExample) && <small>예시 포함</small>}
          </div>
        </section>
        {tasks.length ? (
          <JobList jobs={tasks} d={d} nav={nav} />
        ) : (
          <p className="ink-empty">해당 업무가 없습니다.</p>
        )}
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
    ['members', '팀 관리'],
    ['jobs', '업무 보드'],
    ['meeting', '회의 소집'],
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
            <span title={j.title}>{j.title}</span>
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
