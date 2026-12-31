'use client'
import { useState, useEffect, useRef } from 'react'
import { Settings2, ChevronRight, Network, X } from 'lucide-react'
import { lastEdited } from './workPreview'
import { TeamHome } from './teamHome'
import { Directory, Brief, EmployeeHome, QuickFind, type Navigation } from './workspace'
import { Staff, Job, colors } from './studio'
import { useDesk, Sheet, Field, ModeTag } from './common'
import { Portrait } from './room'
import { clearOfficeShortcut } from './floor/entry'
import { PixelOffice } from './floor/office'
import { SeatReviews } from './floor/reviews'
import { isExample, ownsJob, isLiveJob } from './examples'
import { Hire, Template } from './teamForms'
import { Chat, Meeting } from './people'
import { Review, Jobs, Rules, NetworkPanel } from './records'
import { Walkthrough } from './walkthrough'
import { ActivityPanel, Backup } from './admin'
import { Campaign } from './campaign'
import { useFlows } from './flowRunner'
import { TeamRun } from './teamRun'
import { english, setLang, showDate, stageLabel, syncLabel, tr } from './lang'
type Panel =
  | ''
  | 'members'
  | 'hire'
  | 'edit'
  | 'templates'
  | 'chat'
  | 'meeting'
  | 'task'
  | 'team'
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

  const toured = useRef(false)
  const [view, setView] = useState<Panel>(''),
    [id, select] = useState(''),
    [side, showSide] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  // Conversation switches can unmount a thread during source lookup or reply.
  // Share its lock with the composer, separately for each employee and mode.
  const [pendingChats, setPendingChats] = useState<Set<string>>(() => new Set())
  const chatDraftId = (id: string) => (d.live ? 'live:' : 'demo:') + 'chat/' + id
  const [submitted, setSubmitted] = useState<string>()
  const [officeOrigin, rememberOffice] = useState(false)
  const [init, setInit] = useState(''),
    [del, setDel] = useState('')
  const [light, lightSet] = useState(0)
  const [newTitle, rename] = useState(''),
    [quiet, still] = useState(false)
  const [parent, fromJob] = useState<Job>()
  const [dest, choose] = useState('')
  const [assignee, assignTo] = useState<string>()
  const [originKey, setOriginKey] = useState('')
  const flows = useFlows(d)
  const [teamDraft, planTeam] = useState<{ request: string; lead: Staff; parent?: Job }>()
  const employee = people.find((x) => x.id === id),
    director = people.find((x) => x.id === dest)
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
  function go(v: Panel, prompt?: string) {
    if (disable && v !== 'settings') return
    showSide(false)
    setSubmitted(prompt)
    setView(v)

    if (v === 'settings') rename(title)
  }
  function chat(p: Staff) {
    select(p.id)
    go('chat')
  }
  function report(j: Job) {
    select(j.id)
    // Unfinished team work opens its progress, where it can be continued.
    if (j.flow && j.stage === '진행 중') {
      planTeam(undefined)
      go('team')
    } else go('report')
  }
  function setup(
    v: 'task' | 'meeting',
    q = '',
    {
      delegate = '',
      job,
      owner,
      key = '',
      startDemo = false,
    }: {
      delegate?: string
      job?: Job
      owner?: string
      key?: string
      startDemo?: boolean
    } = {},
  ) {
    if (!people.length) {
      go('hire')
      return
    }
    assignTo(owner)
    setOriginKey(key)
    fromJob(job)
    setInit(q)
    setDel(delegate)
    go(v, startDemo && !d.live && v === 'task' && owner ? q : undefined)
  }
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.isComposing) {
        if (
          !side &&
          screen === 'home' &&
          view === 'chat' &&
          !document.querySelector('.oh-extra[open],.utilities[aria-expanded=true]')
        ) {
          document
            .querySelector<HTMLButtonElement>(
              'dialog[data-inline] .sheetHead :is(button[aria-label="닫기"], button[aria-label="Close"])',
            )
            ?.click()
        }
        showSide(false)
      }
    }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [side, screen, view])
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const k = Number(localStorage.getItem('tao-light'))
        lightSet([0, 1, 2].includes(k) ? k : 0)
        still(localStorage.getItem('tao-still') === '1')
      } catch {}
    })
  }, [])
  const close = () => go('')
  function swap(a: number, b: number) {
    d.update((db) => ({
      ...db,
      people: db.people.map((p) => ({ ...p, seat: p.seat === a ? b : p.seat === b ? a : p.seat })),
    }))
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
      const key = (d.live ? 'live' : 'demo') + (p ? '/person/' + p.id : '/home')
      setup('task', drafts[key] ?? '', { owner: p?.id, key })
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
        setup('meeting', question, { key: draftKey })
      } else go(to)
    },
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !disable &&
        (!view || (view === 'chat' && screen === 'home'))
      ) {
        e.preventDefault()
        setView('search')
        showSide(false)
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [disable, view, screen])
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
  const owner = inOffice ? focus : undefined
  const draftKey =
    (d.live ? 'live' : 'demo') +
    (inOffice
      ? '/office/' + (owner?.id ?? '')
      : screen === 'profile' && profile
        ? '/person/' + profile.id
        : '/home')
  const question = drafts[draftKey] ?? ''
  const write = (text: string) => setDrafts((old) => ({ ...old, [draftKey]: text }))
  function startTeam(text: string, lead: Staff, parent?: Job) {
    const job = flows.create(text, lead, parent)
    setDrafts((old) => (old[draftKey]?.trim() === text ? { ...old, [draftKey]: '' } : old))
    planTeam(undefined)
    select(job.id)
    void flows.run(job)
  }
  // Demo work starts at once. Live work waits for a start, because it spends provider calls.
  function team(text: string, lead: Staff, parent?: Job) {
    if (d.live) {
      planTeam({ request: text, lead, parent })
      select('')
    } else startTeam(text, lead, parent)
    go('team')
  }
  function request(text: string, person: Staff, mode: 'chat' | 'task' | 'meeting' | 'team') {
    if (disable || view || !people.some((p) => p.id === person.id)) return
    const prompt = text.trim()
    if (!prompt && mode !== 'meeting') return
    if (mode === 'chat') {
      if (pendingChats.has(chatDraftId(person.id))) {
        d.notify(
          tr(
            person.name + '의 답변이 도착하면 다시 보내 주세요.',
            'Send again after ' + person.name + ' has replied.',
          ),
        )
        return
      }
      select(person.id)
      go('chat', prompt)
    } else if (mode === 'team') {
      team(prompt, person)
    } else {
      setup(mode, prompt, { owner: person.id, key: draftKey, startDemo: mode === 'task' })
    }
  }
  const brief = (
    <Brief
      d={d}
      nav={nav}
      selected={owner}
      question={question}
      write={write}
      submit={() => setup('task', question, { owner: owner?.id, key: draftKey })}
    />
  )
  const mine = focus ? jobs.filter((j) => ownsJob(j, focus.id) && d.live === isLiveJob(j)) : []
  const currentJob =
    mine.find((j) => j.stage === '검토 대기') ?? mine.find((j) => j.stage !== '승인 완료') ?? mine[0]
  const inProfile = screen === 'profile' && profile
  const chatDraftKey = chatDraftId(employee?.id ?? '')
  const thread = view === 'chat' && employee && (
    <Chat
      key={chatDraftKey}
      busy={pendingChats.has(chatDraftKey)}
      setBusy={(busy) => {
        setPendingChats((old) => {
          const next = new Set(old)
          if (busy) next.add(chatDraftKey)
          else next.delete(chatDraftKey)
          return next
        })
      }}
      inline={screen === 'home'}
      draft={drafts[chatDraftKey] ?? ''}
      saveDraft={(text) => setDrafts((old) => ({ ...old, [chatDraftKey]: text }))}
      d={d}
      p={employee}
      submitted={submitted}
      delivered={() =>
        setDrafts((old) => (old[draftKey] === question ? { ...old, [draftKey]: '' } : old))
      }
      close={close}
      edit={() => go('edit')}
      report={report}
      batch={(q, v, receiver) => setup('task', q, { delegate: v, owner: receiver })}
    />
  )
  const pending = jobs.filter((j) => isLiveJob(j) === d.live && j.stage === '검토 대기')
  return (
    <div
      className={['app ink', quiet ? 'quiet' : '', d.live && !d.configs[64] ? 'aiMissing' : ''].join(
        ' ',
      )}
    >
      {side && (
        <button className="veil" aria-label={tr('메뉴 닫기', 'Close menu')} onClick={() => showSide(false)} />
      )}
      <TeamHome
        conversation={screen === 'home' ? thread : null}
        chatting={view === 'chat' ? employee?.id : undefined}
        d={d}
        nav={nav}
        drawer={side}
        menu={showSide}
        draft={question}
        write={write}
        disabled={disable}
        request={request}
        start={() => setup('task', question, { key: draftKey })}
        search={() => go('search')}
        settings={() => go('settings')}
        tour={() => go('tour')}
        active={inOffice ? focus : inProfile ? profile : undefined}
        office={inOffice}
        seat={choose}
        running={flows.active}
      >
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
                draftLength={question.length}
                draftIds={people
                  .filter((p) => drafts[(d.live ? 'live' : 'demo') + '/office/' + p.id]?.trim())
                  .map((p) => p.id)}
                selected={focus?.id}
                onSelect={choose}
                onMove={swap}
                onHome={() => home('home')}
                onAdd={() => go('hire')}
                onMeeting={() => nav.open('meeting')}
                onProfile={() => nav.profile(focus)}
                onChat={() => chat(focus)}
                renderFace={(p, size) => <Portrait p={people.find((x) => x.id === p.id)!} size={size} />}
                context={focus?.skill}
                light={light}
                onLight={setLighting}
                quiet={quiet}
                onQuiet={setQuiet}
                paused={!!view || side}
                english={english()}
                assignment={
                  currentJob ? (
                    <button onClick={() => report(currentJob)}>
                      <small>
                        {isExample(currentJob)
                          ? tr('예시 업무', 'Sample task')
                          : isLiveJob(currentJob)
                            ? tr('실시간 업무', 'Live task')
                            : tr('체험 업무', 'Demo task')}{' '}
                        · {stageLabel(currentJob.stage)}
                      </small>
                      <b>
                        {currentJob.title} <ChevronRight aria-hidden />
                      </b>
                      <time>
                        {tr(lastEdited(currentJob.date) + ' 수정', 'Edited ' + showDate(currentJob.date))}
                      </time>
                    </button>
                  ) : (
                    <button onClick={() => setup('task', question, { owner: owner?.id, key: draftKey })}>
                      <small>{tr('담당 업무', 'Assignments')}</small>
                      <b>{tr('새 업무 맡기기', 'Assign a new task')}</b>
                    </button>
                  )
                }
              >
                {brief}
              </PixelOffice>
              {pending.length > 0 && <SeatReviews jobs={pending} member={focus} d={d} nav={nav} />}
            </div>
          </div>
        ) : inProfile ? (
          <EmployeeHome
            d={d}
            p={profile}
            key={draftKey}
            nav={nav}
            draft={question}
            onFollowUp={(j) => {
              const topic = question.trim()
                ? question
                : (
                    tr(
                      '「' + j.title + '」의 후속 작업을 맡아 주세요.\n\n',
                      'Please take the follow-up to "' + j.title + '".\n\n',
                    ) + j.body.trim().slice(0, 960)
                  ).slice(0, 1400)
              if (!question.trim()) setDrafts((old) => ({ ...old, [draftKey]: topic }))
              setup('task', topic, { owner: profile.id, key: draftKey })
            }}
          />
        ) : null}
      </TeamHome>
      {view === 'members' && <Directory d={d} nav={nav} close={close} />}
      {view === 'search' && <QuickFind d={d} nav={nav} close={close} />}
      {view === 'hire' && <Hire d={d} onClose={close} />}
      {view === 'edit' && employee && <Hire d={d} initial={employee} onClose={close} />}
      {view === 'templates' && <Template d={d} onClose={close} />}
      {screen !== 'home' && thread}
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
          startDemo={!!submitted}
          report={report}
          onClose={close}
          assigned={parent ? people.find((p) => p.id === parent.ownerId)?.id : assignee}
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
        <Review
          d={d}
          id={id}
          close={close}
          reassign={(q, job) => {
            const lead = people.find((p) => p.id === job.flow?.leadId)
            if (lead) team(q, lead, job)
            else setup('task', q, { job })
          }}
        />
      )}
      {view === 'team' && (
        <TeamRun
          d={d}
          flows={flows}
          job={jobs.find((j) => j.id === id)}
          draft={teamDraft}
          close={close}
          review={report}
          begin={() => {
            if (teamDraft) startTeam(teamDraft.request, teamDraft.lead, teamDraft.parent)
          }}
        />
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
      {/* The campaign check is Korean for now. English opens the guided English version. */}
      {view === 'campaign' &&
        (english() ? <Walkthrough d={d} close={close} /> : <Campaign d={d} close={close} show={report} />)}
      {view === 'settings' && (
        <Sheet
          title={tr('오피스 설정', 'Office settings')}
          icon={
            <span className="symbol">
              <Settings2 />
            </span>
          }
          onClose={close}
        >
          <div className="sheetBody">
            <Field title={tr('오피스 이름', 'Office name')}>
              <input maxLength={32} value={newTitle} onChange={(e) => rename(e.target.value)} />
            </Field>
            <Field title={tr('언어', 'Language')}>
              <select
                aria-label={tr('언어', 'Language')}
                value={english() ? 'en' : 'ko'}
                onChange={(e) => {
                  close()
                  setLang(e.target.value === 'en' ? 'en' : 'ko')
                }}
              >
                <option value="ko">한국어</option>
                <option value="en">English</option>
              </select>
            </Field>
            <h4>{tr('창밖 풍경', 'Window view')}</h4>
            <div className="scenes">
              {[tr('노을', 'Dusk'), tr('아침', 'Morning'), tr('심야', 'Night')].map((s, i) => (
                <button key={s} onClick={() => setLighting(i)} aria-pressed={light === i}>
                  <i />
                  {s}
                </button>
              ))}
            </div>
            <label className="toggle">
              <input type="checkbox" checked={quiet} onChange={(e) => setQuiet(e.target.checked)} />
              {tr('움직임 줄이기', 'Reduce motion')}
            </label>
            <button className="job" onClick={() => go('network')}>
              <Network />
              <b className="grow">{tr('서브넷 설정', 'Subnet settings')}</b>
              <ModeTag live={d.live} />
              <ChevronRight />
            </button>
            <Backup d={d} close={close} />
            <p className="hint">
              {tr(
                '백업에는 직원 설정과 대화가 포함됩니다. 현재 저장 상태 · ',
                'A backup includes teammate settings and chats. Current save state · ',
              ) + syncLabel(d.sync)}
            </p>
          </div>
          <div className="foot">
            <button className="soft" onClick={close}>
              {tr('닫기', 'Close')}
            </button>
            <button
              className="primary"
              disabled={disable || !newTitle.trim()}
              onClick={() => {
                d.update((db) => ({ ...db, title: newTitle.trim() }))
                close()
              }}
            >
              {tr('저장', 'Save')}
            </button>
          </div>
        </Sheet>
      )}
      {d.undoTeam && (
        <div className="toast undoBar">
          <span>{tr('이전 팀을 보관했어요.', 'The previous team is kept.')}</span>
          <button className="textBtn" onClick={d.undoTeam}>
            {tr('되돌리기', 'Undo')}
          </button>
          <button className="icon" onClick={d.discardUndo} aria-label={tr('알림 닫기', 'Dismiss')}>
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
          {tr('오피스를 불러오지 못했습니다.', 'The office could not be loaded.')}{' '}
          <button onClick={() => location.reload()}>{tr('다시 시도', 'Try again')}</button>
        </div>
      )}
    </div>
  )
}
