'use client'
import { CommandList, MatchText } from './commandList'
import { useState, useRef } from 'react'
import {
  Plus,
  CornerDownRight,
  ClipboardPlus,
  PencilLine,
  ChevronDown,
  ChevronLeft,
  ArrowUp,
  Copy,
  Check,
  ArrowUpRight,
  LayoutTemplate,
  MessageSquareText,
  ChevronRight,
  FileText,
  Search,
  CircleCheck,
  Settings2,
  Inbox,
  NotebookText,
  Network,
  ArrowRight,
} from 'lucide-react'
import { DocumentText, JobFilter, lastEdited, peopleFor } from './workPreview'
import { PersonHeader } from './floor/frame'
import { Portrait } from './room'
import { Sheet, type Desk } from './common'
import { isExample, ownsJob, isLiveJob } from './examples'
import { catalog, nets, chatKey, rulesFor, type Staff, type Job } from './studio'
import { tr, english, stageLabel, modeLabel, whoLabel, showDate, rankLabel, voiceLabel } from './lang'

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
      | 'chain'
      | 'activity'
      | 'network'
      | 'meeting'
      | 'rules'
      | 'office'
      | 'home',
  ) => void
}

export function Directory({ d, nav, close }: { d: Desk; nav: Navigation; close: () => void }) {
  const { people, jobs } = d.data
  const [query, search] = useState('')
  const found = people.filter((p) =>
    [p.name, p.role, p.skill].join(' ').toLowerCase().includes(query.toLowerCase().trim()),
  )
  const open = jobs.filter((j) => isLiveJob(j) === d.live && j.stage !== '승인 완료')
  return (
    <Sheet
      title={tr('팀 관리', 'Manage team')}
      subtitle={
        people.length +
        tr(' / 10명 · ', ' of 10 teammates · ') +
        (people.length === 10
          ? tr('채용 가능 인원을 모두 채웠습니다', 'All seats are filled')
          : tr(10 - people.length + '명 더 채용 가능', 'Room for ' + (10 - people.length) + ' more'))
      }
      onClose={close}
    >
      <div className="sheetBody directory staffDirectory">
        <div className="directoryTools">
          <label className="lookup">
            <Search />
            <input
              type="search"
              aria-label={tr('팀원 검색', 'Search teammates')}
              placeholder={tr('이름, 직무, 전문 분야', 'Name, role, specialty')}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <button
            className="soft"
            aria-label={tr('템플릿', 'Templates')}
            onClick={() => nav.open('templates')}
          >
            <LayoutTemplate />
            {tr('조직 템플릿', 'Team templates')}
          </button>
          <button
            className="primary"
            aria-label={tr('직원 채용', 'Add member')}
            disabled={people.length >= 10}
            onClick={() => nav.open('hire')}
          >
            <Plus />
            {tr('직원 추가', 'Add member')}
          </button>
        </div>
        {found.length > 0 ? (
          <div className="staffColumns" aria-hidden="true">
            <span>{tr('팀원', 'Teammate')}</span>
            <span>{tr('열린 업무', 'Open tasks')}</span>
            <span>{tr('대화', 'Chat')}</span>
            <span>{tr('배정', 'Assign')}</span>
            <span>{tr('설정', 'Edit')}</span>
          </div>
        ) : (
          <div className="directoryEmpty">
            {people.length
              ? tr('검색된 팀원이 없습니다.', 'No teammates match your search.')
              : tr('아직 팀원이 없습니다.', 'No teammates yet.')}
            {query && (
              <button className="textBtn" onClick={() => search('')}>
                {tr('검색 지우기', 'Clear search')}
              </button>
            )}
          </div>
        )}
        {found.map((p) => (
          <article className="teamCard" key={p.id}>
            <button
              className="rowName"
              aria-label={tr(p.name + ' 프로필', p.name + ' profile')}
              onClick={() => nav.profile(p)}
            >
              <Portrait p={p} />
              <b title={p.name}>{p.name}</b>
              <small title={p.role}>{p.role}</small>
            </button>
            <span
              className="jobLoad"
              title={tr(
                '진행·검토·수정 중인 업무',
                'Tasks in progress, in review or with changes requested',
              )}
            >
              {open.filter((j) => ownsJob(j, p.id)).length}
              {tr('건', '')}
            </span>
            <button
              aria-label={tr(p.name + ' 1:1 대화', 'Chat with ' + p.name)}
              title={tr('1:1 대화', 'Chat')}
              onClick={() => nav.chat(p)}
            >
              <MessageSquareText />
            </button>
            <button
              aria-label={tr(p.name + '에게 업무 맡기기', 'Assign a task to ' + p.name)}
              title={tr('업무 맡기기', 'Assign task')}
              onClick={() => nav.assign(p)}
            >
              <ClipboardPlus />
            </button>
            <button
              aria-label={tr(p.name + ' 직원 설정', 'Edit teammate ' + p.name)}
              title={tr('직원 설정', 'Edit teammate')}
              onClick={() => nav.edit(p)}
            >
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
  question,
  write,
  submit,
}: {
  d: Desk
  nav: Navigation
  selected?: Staff
  question: string
  write: (v: string) => void
  submit: () => void
}) {
  const team = d.data.people
  if (!team.length)
    return (
      <div className="emptyTeam">
        <button onClick={() => nav.open('templates')}>
          <LayoutTemplate />
          {tr('조직 템플릿', 'Team templates')}
        </button>
        <button className="primary" onClick={() => nav.open('hire')}>
          <Plus />
          {tr('첫 직원 추가', 'Add first member')}
        </button>
      </div>
    )
  return (
    <section className="ink-brief compactBrief">
      <textarea
        rows={1}
        maxLength={1400}
        aria-label={tr('업무 지시', 'Assign')}
        value={question}
        onChange={(e) => write(e.target.value)}
        placeholder={tr(
          (selected ? selected.name + '에게' : '팀에') + ' 어떤 일을 맡길까요?',
          'What should ' + (selected ? selected.name : 'the team') + ' work on?',
        )}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
      />
      <div className="ink-options">
        <button className="ink-cta" aria-label={tr('업무 지시하기', 'Assign task')} onClick={submit}>
          {selected
            ? tr(selected.name + '에게 맡기기', 'Assign to ' + selected.name)
            : tr('업무 맡기기', 'Assign task')}
          <ArrowUpRight />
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
        {tr('아직 업무 기록이 없습니다.', 'No tasks yet.')}
        <button className="textBtn" onClick={() => nav.assign()}>
          {tr('새 업무 시작', 'Start a new task')}
          <ArrowRight />
        </button>
      </div>
    )
  return (
    <div className="jobTable">
      <div className="tableLine tableLabels">
        <span>
          {tr('업무명', 'Task')}
          {jobs.some(isExample)
            ? jobs.every(isExample)
              ? tr(' · 예시', ' · samples')
              : tr(' · 예시 포함', ' · includes samples')
            : ''}
        </span>
        <span>{tr('담당 직원', 'Owner')}</span>
        <span>{tr('상태', 'Stage')}</span>
        <span>{tr('수정 시각', 'Edited')}</span>
      </div>
      {jobs.map((j) => {
        const ids = j.participants || [j.ownerId]
        const crew = ids
          .map((id) => d.data.people.find((p) => p.id === id))
          .filter((p): p is Staff => !!p)
        const live = isLiveJob(j)
        return (
          <button className="tableLine taskRow" key={j.id} onClick={() => nav.report(j)}>
            <span className="jobTitle">
              <span className="subject" title={j.title}>
                {j.title}
                {j.stage === '검토 대기' && (
                  <small>
                    {isExample(j) && j.id === 'example-0'
                      ? tr(
                          'A01 초과 지급 · A10 수령 기록 미확인',
                          'A01 overpaid · A10 has no payout record',
                        )
                      : isExample(j) && j.id === 'example-2'
                        ? tr(
                            '보상 조회와 미수령 문의 안내 검토',
                            'Review the guidance on checking rewards and missing payouts',
                          )
                        : j.body.split('\n').filter(Boolean)[0]}
                  </small>
                )}
              </span>
              {!isExample(j) && (
                <small className={live ? 'sourceLive' : ''}>
                  {live
                    ? tr('실시간', 'Live')
                    : j.mode === '합성 시연'
                      ? tr('합성', 'Synthetic')
                      : j.mode === '온체인 대조'
                        ? tr('온체인', 'On-chain')
                        : tr('체험', 'Demo')}
                </small>
              )}
            </span>
            <span className="taskOwner" title={j.by}>
              <span>
                {crew.length
                  ? crew.length <= 2
                    ? crew.map((p) => p.name).join(' · ')
                    : tr(
                        crew[0].name + ' 외 ' + (crew.length - 1) + '명',
                        crew[0].name + ' +' + (crew.length - 1),
                      )
                  : j.by}
              </span>
            </span>
            <span className={'stage stage' + stages.indexOf(j.stage)}>
              {j.stage === '승인 완료' ? <CircleCheck /> : <i />}
              {stageLabel(j.stage)}
            </span>
            <span className="updated">{english() ? showDate(j.date) : lastEdited(j.date)}</span>
            <ChevronRight className="taskArrow" />
          </button>
        )
      })}
    </div>
  )
}

function CopyDocument({ job }: { job: Job }) {
  const [state, mark] = useState<'idle' | 'done' | 'denied'>('idle')
  async function copy() {
    try {
      await navigator.clipboard.writeText([job.title, job.body].join('\n\n'))
      mark('done')
    } catch {
      mark('denied')
    }
  }
  return (
    <button type="button" onClick={copy} aria-live="polite" className="paperCopy">
      {state === 'done' ? <Check /> : <Copy />}
      {state === 'denied'
        ? tr('복사 권한 필요', 'Copy permission needed')
        : state === 'done'
          ? tr('복사됨', 'Copied')
          : tr('본문 복사', 'Copy text')}
    </button>
  )
}

type PersonalView = {
  d: Desk
  p: Staff
  nav: Navigation
  draft: string
  onFollowUp: (j: Job) => void
}
export function EmployeeHome({ d, p, nav, draft, onFollowUp }: PersonalView) {
  const jobs = d.data.jobs.filter((j) => ownsJob(j, p.id) && isLiveJob(j) === d.live)
  const [selected, pick] = useState('')
  const [filter, choose] = useState('')
  const stage = jobs.some((j) => j.stage === filter) ? filter : ''
  const queue = jobs.filter((j) => !stage || j.stage === stage)
  const current =
    queue.find((j) => j.id === selected) ??
    queue.find((j) => j.stage === '검토 대기') ??
    queue.find((j) => j.stage !== '승인 완료') ??
    queue[0]
  const at = queue.indexOf(current)
  const reading = useRef<HTMLElement>(null)
  const workIndex = useRef<HTMLElement>(null)
  function read(job: Job) {
    pick(job.id)
    requestAnimationFrame(() => {
      const el = reading.current
      if (!el) return
      const stacked = getComputedStyle(el.parentElement!).flexDirection === 'column'
      if (stacked) {
        el.focus({ preventScroll: true })
        el.scrollIntoView({ block: 'start' })
      } else if (el.getBoundingClientRect().top < 60) el.scrollIntoView({ block: 'start' })
    })
  }
  const history = d.data.chats[chatKey(p.id, d.live)] ?? []
  const question = history.findLast((m) => m.who === '나')
  const reply = history.at(-1)
  const rules = rulesFor(d.data, d.live)
  const colleagues = current
    ? peopleFor(current, d.data.people).filter((person) => person.id !== p.id)
    : []
  return (
    <div className="pageScroll">
      <div className="homeContent studioProfile personOffice">
        <section className="resume">
          <PersonHeader
            english={english()}
            avatar={<Portrait p={p} size={80} />}
            name={p.name}
            role={p.role}
            description={p.skill}
            edit={() => nav.edit(p)}
            actions={
              <>
                <button className="studioMain" onClick={() => nav.assign(p)}>
                  {draft.trim() ? <PencilLine /> : <Plus />}
                  {draft.trim()
                    ? tr('초안 이어쓰기', 'Continue draft')
                    : tr('업무 맡기기', 'Assign task')}
                </button>
                <button className="studioSoft" onClick={() => nav.chat(p)}>
                  <MessageSquareText />
                  {tr('1:1 대화', 'Chat')}
                </button>
              </>
            }
          />
          <details className="ink-bio">
            <summary>
              <NotebookText />
              {tr('업무 지침과 기억', 'Instructions and memory')}{' '}
              <span>
                {rankLabel(p.rank || '팀원')} · {voiceLabel(p.voice)}
                {tr(' 성격', ' personality')}
              </span>
              <ChevronDown />
            </summary>
            <div className="bioLines">
              <div>
                <span>{tr('업무 지침', 'Instructions')}</span>
                <p>{p.instructions || p.skill}</p>
              </div>
              <div>
                <span>{tr('개인 메모', 'Personal notes')}</span>
                <p>{p.memo || tr('저장한 메모가 없습니다.', 'No saved notes.')}</p>
              </div>
              <div>
                <span>{tr('회사 기억', 'Company memory')}</span>
                <p>
                  {rules[0] ||
                    tr(
                      '이 모드에서 저장한 회사 규칙이 없습니다.',
                      'No company rules saved in this mode.',
                    )}
                </p>
              </div>
              <div>
                <span>{tr('사용 권한', 'Access')}</span>
                <div className="toolBadges">
                  {p.tools.length
                    ? p.tools.map((n) => (
                        <button key={n} onClick={() => nav.open('network')}>
                          <Network />
                          {catalog[nets.findIndex((v) => v === n)][0]} · SN{n}
                        </button>
                      ))
                    : tr('없음', 'None')}
                </div>
              </div>
              <button className="ink-link" onClick={() => nav.edit(p)}>
                <Settings2 />
                {tr('지침 편집', 'Edit instructions')}
              </button>
              <button className="ink-link" onClick={() => nav.open('rules')}>
                {tr('회사 기억 열기', 'Open company memory')} <ChevronRight />
              </button>
            </div>
          </details>
        </section>
        <div className="staffWork">
          <section className="workIndex" ref={workIndex}>
            <div className="queueHead">
              <h2>
                {tr('담당 업무', 'Assigned tasks')} <span>{queue.length}</span>
              </h2>
              <JobFilter
                label={tr('담당 업무 상태', 'Stage of assigned tasks')}
                stage={stage}
                jobs={jobs}
                change={(v) => {
                  choose(v)
                  pick('')
                }}
              />
            </div>
            <div
              className="queueList"
              role="group"
              aria-label={tr('담당 업무 목록', 'Assigned task list')}
            >
              {queue.map((j, i) => (
                <button
                  className="deskJob"
                  key={j.id}
                  aria-pressed={current === j}
                  onClick={() => read(j)}
                  onKeyDown={(event) => {
                    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
                    event.preventDefault()
                    const index = i + (event.key === 'ArrowDown' ? 1 : -1)
                    if (queue[index]) {
                      pick(queue[index].id)
                      event.currentTarget.parentElement?.querySelectorAll('button')[index].focus()
                    }
                  }}
                >
                  <strong>{j.title}</strong>
                  <span className="queueMeta" data-wait={j.stage === '검토 대기'}>
                    {j.stage === '승인 완료' ? (
                      <CircleCheck />
                    ) : j.stage === '검토 대기' ? (
                      <Inbox />
                    ) : (
                      <FileText />
                    )}
                    {stageLabel(j.stage)}
                    <time>{english() ? showDate(j.date) : lastEdited(j.date)}</time>
                  </span>
                </button>
              ))}
            </div>
          </section>
          {current ? (
            <article className="readingPane" aria-labelledby="docTitle" ref={reading} tabIndex={-1}>
              <div className="docTools">
                <button
                  className="indexJump"
                  onClick={() => {
                    workIndex.current?.scrollIntoView({ block: 'start' })
                    workIndex.current
                      ?.querySelector<HTMLButtonElement>('[aria-pressed=true]')
                      ?.focus({ preventScroll: true })
                  }}
                >
                  <ArrowUp />
                  {tr('업무 목록', 'Task list')}
                </button>
                <span className="readerLabel">
                  <FileText />
                  {tr('문서', 'Document')}
                </span>
                {queue.length > 1 && (
                  <div className="turnPage">
                    <button
                      disabled={at <= 0}
                      aria-label={tr('이전 문서', 'Previous document')}
                      onClick={() => read(queue[at - 1])}
                    >
                      <ChevronLeft />
                    </button>
                    <span aria-live="polite">
                      {tr('업무', 'Task')} {at + 1} / {queue.length}
                    </span>
                    <button
                      disabled={at + 1 >= queue.length}
                      aria-label={tr('다음 문서', 'Next document')}
                      onClick={() => read(queue[at + 1])}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                )}
                <CopyDocument job={current} key={current.id} />
              </div>
              <h2 id="docTitle">{current.title}</h2>
              <div className="paperByline">
                <span>
                  {isExample(current)
                    ? tr('예시 업무', 'Sample task')
                    : current.mode === '합성 시연' || current.mode === '온체인 대조'
                      ? modeLabel(current.mode)
                      : d.live
                        ? tr('실시간 업무', 'Live task')
                        : tr('체험 업무', 'Demo task')}
                </span>
                <span>{stageLabel(current.stage)}</span>
                <time>{english() ? showDate(current.date) : lastEdited(current.date)}</time>
              </div>
              {!!colleagues.length && (
                <div className="relatedStaff">
                  <span>{tr('함께한 팀원', 'Worked with')}</span>
                  {colleagues.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => nav.profile(person)}
                      title={person.role}
                      aria-label={tr(
                        person.name + ' 업무 공간 열기',
                        'Open workspace for ' + person.name,
                      )}
                    >
                      <Portrait p={person} size={23} />
                      {person.name}
                      <ArrowUpRight />
                    </button>
                  ))}
                </div>
              )}
              <DocumentText job={current} />
              {((current.proof?.length ?? 0) > 0 || !!current.revision?.length) && (
                <details className="docSources" key={current.id}>
                  <summary>
                    <ChevronRight />
                    {tr('근거와 검토 이력', 'Evidence and review history')}{' '}
                    <span>{(current.proof?.length ?? 0) + (current.revision?.length ?? 0)}</span>
                  </summary>
                  {!!current.proof?.length && <h4>{tr('작업 근거', 'Evidence')}</h4>}
                  {current.proof?.map((line, i) => (
                    <p key={'source' + i}>{modeLabel(line)}</p>
                  ))}
                  {!!current.revision?.length && <h4>{tr('검토 이력', 'Review history')}</h4>}
                  {current.revision?.map((line, i) => (
                    <p key={'log' + i}>{line}</p>
                  ))}
                </details>
              )}
              <div className="docFooter" data-pending={current.stage === '검토 대기'}>
                <button onClick={() => nav.report(current)}>
                  {current.stage === '검토 대기'
                    ? tr('검토하고 결재하기', 'Review and approve')
                    : tr('문서 열기', 'Open document')}
                  <ArrowRight />
                </button>
                <button
                  onClick={() => onFollowUp(current)}
                  title={
                    draft.trim()
                      ? tr('작성 중인 초안을 유지합니다.', 'Keeps the draft you are writing.')
                      : undefined
                  }
                >
                  <CornerDownRight />
                  {draft.trim()
                    ? tr('작성 중인 업무', 'Task in draft')
                    : tr('후속 업무 맡기기', 'Assign follow-up')}
                </button>
              </div>
            </article>
          ) : (
            <div className="readingPane noJobs">
              <h2>{tr('아직 맡긴 업무가 없습니다.', 'No tasks assigned yet.')}</h2>
              <button onClick={() => nav.assign(p)}>
                <Plus />
                {tr(p.name + '에게 첫 업무 맡기기', 'Assign ' + p.name + ' a first task')}
              </button>
            </div>
          )}
          <section className="workChat">
            <h2>
              <button className="recentTitle" onClick={() => nav.chat(p)}>
                {tr('최근 대화', 'Recent chat')}
                <span>
                  {reply ? tr('이어서 대화', 'Continue chat') : tr('대화 시작', 'Start chat')}
                  <ArrowRight />
                </span>
              </button>
            </h2>
            {question && (
              <div>
                <b>{whoLabel('나')}</b>
                <p>{question.text}</p>
              </div>
            )}
            {reply && reply !== question && (
              <div>
                <b>{whoLabel(reply.who)}</b>
                <p>
                  {reply.text.includes('• ')
                    ? reply.text.split('\n').filter(Boolean).at(-1)
                    : reply.text}
                </p>
              </div>
            )}
            {!reply && (
              <p>{tr('아직 이 모드에서 나눈 대화가 없습니다.', 'No chats in this mode yet.')}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
export function QuickFind({ d, nav, close }: { d: Desk; nav: Navigation; close: () => void }) {
  const [q, set] = useState('')
  const query = q.toLowerCase().trim()
  const matches = (...strings: string[]) => strings.join(' ').toLowerCase().includes(query)
  function jobMatch(job: Job) {
    if (!query || matches(job.title)) return null
    const text = matches(job.by) ? job.by : job.body
    const offset = Math.max(0, text.toLowerCase().indexOf(query) - 16)
    const section = text.slice(offset, offset + query.length + 35).replace(/\n/g, ' ')
    return (
      <span className="matchReason">
        {offset > 0 ? '…' : ''}
        <MatchText value={q} text={section} />
        {section.length + offset < text.length ? '…' : ''}
      </span>
    )
  }
  const staff = d.data.people.filter((p) => matches(p.name, p.role, p.skill))
  const jobs = d.data.jobs.filter((j) => matches(j.title, j.by, j.body)).slice(0, 15)
  const options = [
    ['home', tr('팀 홈', 'Team home')],
    ['members', tr('팀 관리', 'Manage team')],
    ['jobs', tr('업무 보드', 'Task board')],
    ['meeting', tr('회의 소집', 'Call meeting')],
    ['campaign', tr('캠페인 점검', 'Campaign check')],
    ['approval', tr('결재함', 'Approvals')],
    ['office', tr('픽셀 오피스', 'Pixel office')],
    ['activity', tr('팀 활동', 'Team activity')],
    ['rules', tr('회사 기억', 'Company memory')],
    ['network', tr('서브넷 연결', 'Subnets')],
  ] as const
  const links = options.filter(([, title]) => matches(title))
  return (
    <Sheet title={tr('통합 검색', 'Search')} icon={<Search />} onClose={close}>
      <div className="sheetBody quickFind">
        <CommandList
          value={q}
          change={set}
          english={english()}
          label={tr('통합 검색어', 'Search everything')}
          placeholder={tr('직원, 업무, 메뉴 검색', 'Search teammates, tasks and menus')}
          items={[
            ...staff.map((p) => ({
              id: 'staff' + p.id,
              group: tr('직원', 'Team'),
              name: p.name,
              run: () => nav.profile(p),
              content: (
                <>
                  <Portrait p={p} size={30} />
                  <span>
                    <MatchText value={q} text={p.name} />
                  </span>
                  <small>
                    <MatchText value={q} text={p.role} />
                  </small>
                </>
              ),
            })),
            ...jobs.map((j) => ({
              id: 'job' + j.id,
              group: tr('업무', 'Tasks'),
              name: j.title,
              run: () => nav.report(j),
              content: (
                <>
                  <FileText />
                  <span className="searchText">
                    <span title={j.title}>
                      <MatchText value={q} text={j.title} />
                    </span>
                    {jobMatch(j)}
                  </span>
                  <small>{modeLabel(j.mode)}</small>
                </>
              ),
            })),
            ...(matches(tr('새 업무 업무 맡기기', 'New task assign task'))
              ? [
                  {
                    id: 'new',
                    group: tr('바로가기', 'Shortcuts'),
                    name: tr('새 업무', 'New task'),
                    run: () => nav.assign(),
                    content: (
                      <>
                        <Plus />
                        {tr('새 업무', 'New task')}
                      </>
                    ),
                  },
                ]
              : []),
            ...links.map(([to, name]) => ({
              id: to,
              group: tr('바로가기', 'Shortcuts'),
              name,
              run: () => nav.open(to),
              content: (
                <>
                  <ArrowUpRight />
                  <span>
                    <MatchText value={q} text={name} />
                  </span>
                </>
              ),
            })),
          ]}
        />
      </div>
    </Sheet>
  )
}
