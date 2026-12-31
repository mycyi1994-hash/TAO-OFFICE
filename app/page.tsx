'use client'
import { useState, useEffect, useRef } from 'react'
import {
  Plus,
  ClipboardCheck,
  Settings2,
  ChevronRight,
  ChevronDown,
  Menu,
  BookOpen,
  Network,
  Box,
  Ellipsis,
  X,
  ChartNoAxesCombined,
  ScanLine,
  PanelLeft,
  House,
  Search,
  Globe2,
  Building2,
  UserRound,
} from 'lucide-react'
import { Directory, Brief, Home, EmployeeHome, QuickFind, type Navigation } from './workspace'
import { Staff, Job, colors } from './studio'
import { useDesk, Sheet, Field, ModeTag } from './common'
import { Portrait } from './room'
import { clearOfficeShortcut } from './floor/entry'
import { PixelOffice } from './floor/office'
import { isExample, ownsJob, isLiveJob } from './examples'
import { Hire, Template } from './teamForms'
import { Chat, Meeting } from './people'
import { Review, Jobs, Rules, NetworkPanel } from './records'
import { Walkthrough } from './walkthrough'
import { ActivityPanel, Backup } from './admin'
import { Campaign } from './campaign'
type Panel =
  | ''
  | 'members'
  | 'hire'
  | 'edit'
  | 'templates'
  | 'chat'
  | 'meeting'
  | 'task'
  | 'report'
  | 'jobs'
  | 'approval'
  | 'rules'
  | 'settings'
  | 'network'
  | 'campaign'
  | 'activity'
  | 'tour'
  | 'search'
export default function Page() {
  const d = useDesk(),
    { people, title, jobs } = d.data
  const [screen, display] = useState<'home' | 'office' | 'profile'>('home')
  const [person, pickPerson] = useState('')
  const profile = people.find((p) => p.id === person)
  const [compact, collapse] = useState(false)
  const toured = useRef(false)
  const [view, setView] = useState<Panel>(''),
    [id, select] = useState(''),
    [side, showSide] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [officeOrigin, rememberOffice] = useState(false)
  const [init, setInit] = useState(''),
    [del, setDel] = useState('')
  const [light, lightSet] = useState(0)
  const [newTitle, rename] = useState(''),
    [quiet, still] = useState(false)
  const [parent, fromJob] = useState<Job>()
  const [dest, choose] = useState('')
  const [homeOwner, chooseOwner] = useState('')
  const [assignee, assignTo] = useState<string>()
  const [originKey, setOriginKey] = useState('')
  const employee = people.find((x) => x.id === id),
    director = people.find((x) => x.id === dest)
  const needs = jobs.filter((j) => j.stage === '검토 대기' && isLiveJob(j) === d.live).length
  const disable = d.sync === '불러오는 중' || d.sync === '연결 오류'
  useEffect(() => {
    if (!disable && !toured.current) {
      toured.current = true
      if (new URLSearchParams(location.search).get('tour') === 'en')
        queueMicrotask(() => setView('tour'))
      else if (new URLSearchParams(location.search).get('office') === '1')
        queueMicrotask(() => {
          clearOfficeShortcut()
          choose(people[0]?.id ?? '')
          display('office')
        })
    }
  }, [disable, people])
  function go(v: Panel) {
    if (disable && v !== 'settings') return
    showSide(false)
    setView(v)

    if (v === 'settings') rename(title)
  }
  function chat(p: Staff) {
    select(p.id)
    go('chat')
  }
  function report(j: Job) {
    select(j.id)
    go('report')
  }
  function setup(v: 'task' | 'meeting', q = '', other = '', job?: Job, owner?: string, key = '') {
    if (!people.length) {
      go('hire')
      return
    }
    assignTo(owner)
    setOriginKey(key)
    fromJob(job)
    setInit(q)
    setDel(other)
    go(v)
  }
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        showSide(false)
      }
    }
    window.addEventListener('keydown', fn)
    queueMicrotask(() => {
      try {
        const k = Number(localStorage.getItem('tao-light'))
        lightSet([0, 1, 2].includes(k) ? k : 0)
        still(localStorage.getItem('tao-still') === '1')
      } catch {}
    })
    return () => window.removeEventListener('keydown', fn)
  }, [])
  const close = () => go('')
  function swap(a: number, b: number) {
    d.update((db) => ({
      ...db,
      people: db.people.map((p) => ({ ...p, seat: p.seat === a ? b : p.seat === b ? a : p.seat })),
    }))
    d.notify('직원 자리를 바꿨어요.')
  }
  function home(to: 'home' | 'office' | 'profile') {
    if (disable) return
    display(to)
    go('')
  }
  const nav: Navigation = {
    chat,
    report,
    officeOrigin,
    back() {
      home(officeOrigin ? 'office' : 'home')
    },
    assign(p) {
      setup('task', '', '', undefined, p?.id)
    },
    profile(p) {
      if (screen !== 'profile') rememberOffice(screen === 'office')
      pickPerson(p.id)
      home('profile')
    },
    edit(p) {
      select(p.id)
      go('edit')
    },
    open(to) {
      if (to === 'home' || to === 'office') {
        if (to === 'office' && !director) choose(people[0]?.id || '')
        home(to)
      } else if (to === 'meeting') {
        if (screen === 'profile') setup('meeting')
        else setup('meeting', question, '', undefined, undefined, draftKey)
      } else go(to)
    },
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !disable && !view) {
        e.preventDefault()
        setView('search')
        showSide(false)
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [disable, view])
  const routes: [Panel | 'office', typeof House, string][] = [
    ['', House, '팀 홈'],
    ['office', Box, '픽셀 오피스'],
    ['approval', ClipboardCheck, '결재함'],

    ['campaign', ScanLine, '캠페인 점검'],
    ['rules', BookOpen, '회사 기억'],
    ['activity', ChartNoAxesCombined, '팀 활동'],
  ]
  function setLighting(next: number) {
    lightSet(next)
    try {
      localStorage.setItem('tao-light', String(next))
    } catch {}
  }
  function setQuiet(value: boolean) {
    still(value)
    try {
      localStorage.setItem('tao-still', value ? '1' : '0')
    } catch {}
  }
  const inOffice = screen === 'office'
  const focus = director ?? people[0]
  const owner = inOffice ? focus : people.find((p) => p.id === homeOwner)
  const draftKey = (d.live ? 'live' : 'demo') + (inOffice ? '/office/' + (owner?.id ?? '') : '/home')
  const question = drafts[draftKey] ?? ''
  const brief = (
    <Brief
      d={d}
      nav={nav}
      selected={owner}
      onSelect={chooseOwner}
      question={question}
      office={inOffice}
      write={(v) => setDrafts((old) => ({ ...old, [draftKey]: v }))}
      submit={() => setup('task', question, '', undefined, owner?.id, draftKey)}
    />
  )
  const mine = focus ? jobs.filter((j) => ownsJob(j, focus.id) && d.live === isLiveJob(j)) : []
  const currentJob =
    mine.find((j) => j.stage === '검토 대기') ?? mine.find((j) => j.stage !== '승인 완료') ?? mine[0]
  const inProfile = screen === 'profile' && profile
  return (
    <div
      className={[
        'app ink',
        quiet ? 'quiet' : '',
        compact ? 'railClosed' : '',
        d.live && !d.configs[64] ? 'aiMissing' : '',
      ].join(' ')}
    >
      {side && <button className="veil" aria-label="메뉴 닫기" onClick={() => showSide(false)} />}
      <aside className={side ? 'visible' : ''} aria-label="사이드바">
        <div className="brand">
          <button onClick={() => home('home')} aria-label="TAO Office 홈">
            <svg aria-hidden="true" viewBox="0 0 36 36" fill="none">
              <path d="M2 5.5h32l-3 6.3H20.4V31l-6.7-3.9V11.8H5z" fill="#61e8c4" />
              <path d="M23.5 15.2h5.7v9.7l-5.7 3.3z" fill="#29b596" />
              <path d="M5 15.2h5.6v9.7L5 21.6z" fill="#a1f6e1" />
            </svg>
            <b>TAO Office</b>
          </button>
          <button className="icon mobile" aria-label="사이드바 닫기" onClick={() => showSide(false)}>
            <X />
          </button>
        </div>
        <div className="sideScroll">
          <button className="jump" onClick={() => go('search')}>
            <Search />
            검색<kbd>Ctrl K</kbd>
          </button>
          <nav aria-label="워크스페이스">
            {routes.slice(0, 4).map(([v, Icon, name]) => (
              <button
                key={name}
                className={
                  'navbtn ' +
                  (v === 'office' ? 'officeNav ' : '') +
                  ((v === 'office' ? inOffice : v ? view === v : !inOffice && !inProfile && !view)
                    ? 'on'
                    : '')
                }
                onClick={() => (v === 'office' ? nav.open('office') : v ? go(v) : home('home'))}
              >
                <Icon />
                <span className="grow">{name}</span>
                {v === 'approval' && needs > 0 && <span className="count">{needs}</span>}
              </button>
            ))}
            <details className="ink-more">
              <summary>
                <Ellipsis />
                더보기
              </summary>
              {routes.slice(4).map(([v, Icon, name]) => (
                <button className="navbtn" key={name} onClick={() => v !== 'office' && go(v)}>
                  <Icon />
                  {name}
                </button>
              ))}
              <button className="navbtn" onClick={() => go('network')}>
                <Network />
                서브넷 연결
              </button>
            </details>
          </nav>
          <div className="teamHead ink-teamhead">
            <button onClick={() => go('members')} aria-label="팀 관리">
              AI 팀 <span>{people.length}</span>
              <ChevronRight />
            </button>
            <button
              className="icon"
              aria-label="직원 채용"
              disabled={people.length >= 10}
              onClick={() => go('hire')}
            >
              <Plus />
            </button>
          </div>
          {people.map((p) => (
            <button
              className={
                'workerLink ' +
                ((inProfile && person === p.id) || (inOffice && focus?.id === p.id)
                  ? 'currentStaff'
                  : '')
              }
              aria-label={p.name + (inOffice ? ' 좌석으로 이동' : ' 프로필')}
              title={p.name + ' · ' + p.role}
              key={p.id}
              onClick={() => {
                if (inOffice) {
                  choose(p.id)
                  showSide(false)
                } else nav.profile(p)
              }}
            >
              <Portrait p={p} size={31} />
              <b>{p.name}</b>
              <small>{p.role}</small>
            </button>
          ))}
          {people.length === 0 && (
            <button className="navbtn" onClick={() => go('hire')}>
              <Plus />
              직원 추가
            </button>
          )}
        </div>
        <footer>
          <button className="account" onClick={() => go('settings')} aria-label="오피스 설정">
            <div className="boss">
              <UserRound />
            </div>
            <div className="grow">
              <b>대표</b>
              <small>{d.sync}</small>
            </div>
            <Settings2 />
          </button>
        </footer>
      </aside>
      <main inert={side}>
        <header className="topLine">
          <div className="crumbs">
            <button
              className="mobile icon"
              aria-label="메뉴"
              aria-expanded={side}
              onClick={() => showSide(true)}
            >
              <Menu />
            </button>
            <button
              className="icon desktopToggle"
              aria-label="사이드바 전환"
              aria-expanded={!compact}
              onClick={() => collapse(!compact)}
            >
              <PanelLeft />
            </button>
            <i className="divider" />
            <button className="workspaceName" title="오피스 설정" onClick={() => go('settings')}>
              <Building2 />
              <span>{title}</span>
              <ChevronDown />
            </button>
            <ChevronRight />
            <b>{inOffice ? '픽셀 오피스' : inProfile ? profile.name : '팀 홈'}</b>
          </div>
          <div className="toolsTop">
            <button className="mobile icon" aria-label="통합 검색" onClick={() => go('search')}>
              <Search />
            </button>
            <button className="tourBtn" lang="en" onClick={() => go('tour')} aria-label="English tour">
              <Globe2 />
              EN Tour
            </button>
            <i className="divider" />
            <button className={'modeSwitch ' + (d.live ? 'isLive' : '')} onClick={() => go('network')}>
              <i />
              {d.live ? '실시간 모드' : '체험 모드'}
              <ChevronDown />
            </button>
          </div>
        </header>
        {inOffice ? (
          <div className="pageScroll" key="office">
            <div className="homeContent taoFloor">
              <PixelOffice
                team={people.map((p) => ({
                  id: p.id,
                  name: p.name,
                  role: p.role,
                  seat: p.seat,
                  color: colors[p.color],
                  hair: p.hair,
                  face: p.portrait ?? p.color,
                  busy: d.working.includes(p.id),
                }))}
                selected={focus?.id}
                onSelect={choose}
                onMove={swap}
                onHome={() => home('home')}
                onAdd={() => go('hire')}
                onMeeting={() => nav.open('meeting')}
                onProfile={() => nav.profile(focus)}
                onChat={() => chat(focus)}
                renderFace={(p, size) => <Portrait p={people.find((x) => x.id === p.id)!} size={size} />}
                light={light}
                onLight={setLighting}
                quiet={quiet}
                onQuiet={setQuiet}
                paused={!!view || side}
                assignment={
                  currentJob ? (
                    <button onClick={() => report(currentJob)}>
                      <small>
                        {isExample(currentJob)
                          ? '예시 업무'
                          : isLiveJob(currentJob)
                            ? '실시간 업무'
                            : '체험 업무'}{' '}
                        · {currentJob.stage}
                      </small>
                      <b>{currentJob.title}</b>
                    </button>
                  ) : (
                    <button onClick={() => nav.assign(focus)}>
                      <small>담당 업무</small>
                      <b>새 업무 맡기기</b>
                    </button>
                  )
                }
              >
                {brief}
              </PixelOffice>
            </div>
          </div>
        ) : inProfile ? (
          <EmployeeHome d={d} p={profile} key={profile.id} nav={nav} />
        ) : (
          <Home d={d} nav={nav} brief={brief} />
        )}
      </main>
      {view === 'members' && <Directory d={d} nav={nav} close={close} />}
      {view === 'search' && <QuickFind d={d} nav={nav} close={close} />}
      {view === 'hire' && <Hire d={d} onClose={close} />}
      {view === 'edit' && employee && <Hire d={d} initial={employee} onClose={close} />}
      {view === 'templates' && <Template d={d} onClose={close} />}
      {view === 'chat' && employee && (
        <Chat
          d={d}
          p={employee}
          close={close}
          edit={() => go('edit')}
          report={report}
          batch={(q, v) => setup('task', q, v)}
        />
      )}
      {(view === 'meeting' || view === 'task') && (
        <Meeting
          onDraft={(text) => {
            if (originKey) setDrafts((old) => ({ ...old, [originKey]: text }))
          }}
          light={light}
          parent={parent}
          d={d}
          initial={init}
          delegate={del}
          task={view === 'task'}
          report={report}
          onClose={close}
          assigned={
            parent
              ? people.find((p) => p.id === parent.ownerId)?.id
              : !del && view === 'task'
                ? assignee
                : undefined
          }
        />
      )}
      {(view === 'jobs' || view === 'approval') && (
        <Jobs
          d={d}
          approval={view === 'approval'}
          show={report}
          close={close}
          start={() => setup('task')}
        />
      )}
      {view === 'report' && (
        <Review d={d} id={id} close={close} reassign={(q, job) => setup('task', q, '', job)} />
      )}
      {view === 'rules' && <Rules d={d} close={close} />}
      {view === 'network' && <NetworkPanel d={d} close={close} />}
      {view === 'tour' && <Walkthrough d={d} close={close} />}
      {view === 'activity' && (
        <ActivityPanel
          d={d}
          close={close}
          edit={(p) => {
            select(p.id)
            go('edit')
          }}
        />
      )}
      {view === 'campaign' && <Campaign d={d} close={close} show={report} />}
      {view === 'settings' && (
        <Sheet
          title="오피스 설정"
          icon={
            <span className="symbol">
              <Settings2 />
            </span>
          }
          onClose={close}
        >
          <div className="sheetBody">
            <Field title="오피스 이름">
              <input maxLength={32} value={newTitle} onChange={(e) => rename(e.target.value)} />
            </Field>
            <h4>창밖 풍경</h4>
            <div className="scenes">
              {['노을', '아침', '심야'].map((s, i) => (
                <button key={s} onClick={() => setLighting(i)} aria-pressed={light === i}>
                  <i />
                  {s}
                </button>
              ))}
            </div>
            <label className="toggle">
              <input type="checkbox" checked={quiet} onChange={(e) => setQuiet(e.target.checked)} />
              움직임 줄이기
            </label>
            <button className="job" onClick={() => go('network')}>
              <Network />
              <b className="grow">서브넷 설정</b>
              <ModeTag live={d.live} />
              <ChevronRight />
            </button>
            <Backup d={d} close={close} />
            <p className="hint">백업에는 직원 설정과 대화가 포함됩니다. 현재 저장 상태 · {d.sync}</p>
          </div>
          <div className="foot">
            <button className="soft" onClick={close}>
              닫기
            </button>
            <button
              className="primary"
              disabled={disable || !newTitle.trim()}
              onClick={() => {
                d.update((db) => ({ ...db, title: newTitle.trim() }))
                close()
              }}
            >
              저장
            </button>
          </div>
        </Sheet>
      )}
      {d.undoTeam && (
        <div className="toast undoBar">
          <span>이전 팀을 보관했어요.</span>
          <button className="textBtn" onClick={d.undoTeam}>
            되돌리기
          </button>
          <button className="icon" onClick={d.discardUndo} aria-label="알림 닫기">
            <X size={16} />
          </button>
        </div>
      )}
      {d.notice && !d.undoTeam && (
        <div role="status" className="toast">
          {d.notice}
        </div>
      )}
      {d.sync === '연결 오류' && (
        <div className="toast">
          오피스를 불러오지 못했습니다. <button onClick={() => location.reload()}>다시 시도</button>
        </div>
      )}
    </div>
  )
}
