'use client'
import { CommandList } from './commandList'
import { useState } from 'react'
import {
  Plus,
  CornerDownRight,
  PencilLine,
  ChevronDown,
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
          조직 템플릿
        </button>
        <button className="primary" onClick={() => nav.open('hire')}>
          <Plus />첫 직원 추가
        </button>
      </div>
    )
  return (
    <section className="ink-brief compactBrief">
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
        <button className="ink-cta" aria-label="업무 지시하기" onClick={submit}>
          {selected ? selected.name + '에게 맡기기' : '업무 맡기기'}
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
        <span>
          업무명{jobs.some(isExample) ? (jobs.every(isExample) ? ' · 예시' : ' · 예시 포함') : ''}
        </span>
        <span>담당 직원</span>
        <span>상태</span>
        <span>수정 시각</span>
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
                      ? 'A01 초과 지급 · A10 수령 기록 미확인'
                      : isExample(j) && j.id === 'example-2'
                        ? '보상 조회와 미수령 문의 안내 검토'
                        : j.body.split('\n').filter(Boolean)[0]}
                  </small>
                )}
              </span>
              {!isExample(j) && (
                <small className={live ? 'sourceLive' : ''}>
                  {live ? '실시간' : j.mode === '합성 시연' ? '합성' : '체험'}
                </small>
              )}
            </span>
            <span className="taskOwner" title={j.by}>
              <span>
                {crew.length
                  ? crew.length <= 2
                    ? crew.map((p) => p.name).join(' · ')
                    : crew[0].name + ' 외 ' + (crew.length - 1) + '명'
                  : j.by}
              </span>
            </span>
            <span className={'stage stage' + stages.indexOf(j.stage)}>
              {j.stage === '승인 완료' ? <CircleCheck /> : <i />}
              {j.stage}
            </span>
            <span className="updated">{lastEdited(j.date)}</span>
            <ChevronRight className="taskArrow" />
          </button>
        )
      })}
    </div>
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
            avatar={<Portrait p={p} size={80} />}
            name={p.name}
            role={p.role}
            description={p.skill}
            edit={() => nav.edit(p)}
            actions={
              <>
                <button className="studioMain" onClick={() => nav.assign(p)}>
                  {draft.trim() ? <PencilLine /> : <Plus />}
                  {draft.trim() ? '초안 이어쓰기' : '업무 맡기기'}
                </button>
                <button className="studioSoft" onClick={() => nav.chat(p)}>
                  <MessageSquareText />
                  1:1 대화
                </button>
              </>
            }
          />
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
        </section>
        <div className="staffWork">
          <section className="workIndex">
            <div className="queueHead">
              <h2>
                담당 업무 <span>{queue.length}</span>
              </h2>
              <JobFilter
                label="담당 업무 상태"
                stage={stage}
                jobs={jobs}
                change={(v) => {
                  choose(v)
                  pick('')
                }}
              />
            </div>
            <div className="queueList" role="group" aria-label="담당 업무 목록">
              {queue.map((j, i) => (
                <button
                  className="deskJob"
                  key={j.id}
                  aria-pressed={current === j}
                  onClick={() => pick(j.id)}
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
                  <span className="queueMeta" data-wait={j.stage === '검토 대기'}>
                    {j.stage === '승인 완료' ? (
                      <CircleCheck />
                    ) : j.stage === '검토 대기' ? (
                      <Inbox />
                    ) : (
                      <FileText />
                    )}
                    {j.stage}
                    <time>{lastEdited(j.date)}</time>
                  </span>
                  <strong>{j.title}</strong>
                </button>
              ))}
            </div>
          </section>
          {current ? (
            <article className="readingPane" aria-labelledby="docTitle" key={current.id}>
              <div className="paperByline">
                <span>
                  {isExample(current)
                    ? '예시 업무'
                    : current.mode === '합성 시연'
                      ? '합성 시연'
                      : d.live
                        ? '실시간 업무'
                        : '체험 업무'}
                </span>
                <span>{current.stage}</span>
                <time>{lastEdited(current.date)}</time>
              </div>
              <h2 id="docTitle">{current.title}</h2>
              {!!colleagues.length && (
                <div className="relatedStaff">
                  <span>함께한 팀원</span>
                  {colleagues.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => nav.profile(person)}
                      title={person.role}
                      aria-label={person.name + ' 업무 공간 열기'}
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
                <details className="docSources">
                  <summary>
                    <ChevronRight />
                    근거와 검토 이력
                  </summary>
                  {current.proof?.map((line, i) => (
                    <p key={'source' + i}>{line}</p>
                  ))}
                  {current.revision?.map((line, i) => (
                    <p key={'log' + i}>{line}</p>
                  ))}
                </details>
              )}
              <div className="docFooter">
                <button onClick={() => nav.report(current)}>
                  {current.stage === '검토 대기' ? '검토하고 결재하기' : '문서 열기'}
                  <ArrowRight />
                </button>
                <button
                  onClick={() => onFollowUp(current)}
                  title={draft.trim() ? '작성 중인 초안을 유지합니다.' : undefined}
                >
                  <CornerDownRight />
                  {draft.trim() ? '작성 중인 업무' : '후속 업무 맡기기'}
                </button>
              </div>
            </article>
          ) : (
            <div className="readingPane noJobs">
              <h2>아직 맡긴 업무가 없습니다.</h2>
              <button onClick={() => nav.assign(p)}>
                <Plus />
                {p.name}에게 첫 업무 맡기기
              </button>
            </div>
          )}
          <section className="workChat">
            <h2>
              <button className="recentTitle" onClick={() => nav.chat(p)}>
                최근 대화
                <span>
                  {reply ? '이어서 대화' : '대화 시작'}
                  <ArrowRight />
                </span>
              </button>
            </h2>
            {question && (
              <div>
                <b>나</b>
                <p>{question.text}</p>
              </div>
            )}
            {reply && reply !== question && (
              <div>
                <b>{reply.who}</b>
                <p>
                  {reply.text.includes('• ')
                    ? reply.text.split('\n').filter(Boolean).at(-1)
                    : reply.text}
                </p>
              </div>
            )}
            {!reply && <p>아직 이 모드에서 나눈 대화가 없습니다.</p>}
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
  const staff = d.data.people.filter((p) => matches(p.name, p.role, p.skill))
  const jobs = d.data.jobs.filter((j) => matches(j.title, j.by, j.body)).slice(0, 15)
  const options = [
    ['home', '팀 홈'],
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
        <CommandList
          value={q}
          change={set}
          label="통합 검색어"
          placeholder="직원, 업무, 메뉴 검색"
          items={[
            ...staff.map((p) => ({
              id: 'staff' + p.id,
              group: '직원',
              name: p.name,
              run: () => nav.profile(p),
              content: (
                <>
                  <Portrait p={p} size={30} />
                  {p.name}
                  <small>{p.role}</small>
                </>
              ),
            })),
            ...jobs.map((j) => ({
              id: 'job' + j.id,
              group: '업무',
              name: j.title,
              run: () => nav.report(j),
              content: (
                <>
                  <FileText />
                  <span title={j.title}>{j.title}</span>
                  <small>{j.mode}</small>
                </>
              ),
            })),
            ...(matches('새 업무 업무 맡기기')
              ? [
                  {
                    id: 'new',
                    group: '바로가기',
                    name: '새 업무',
                    run: () => nav.assign(),
                    content: (
                      <>
                        <Plus />새 업무
                      </>
                    ),
                  },
                ]
              : []),
            ...links.map(([to, name]) => ({
              id: to,
              group: '바로가기',
              name,
              run: () => nav.open(to),
              content: (
                <>
                  <ArrowUpRight />
                  {name}
                </>
              ),
            })),
          ]}
        />
      </div>
    </Sheet>
  )
}
