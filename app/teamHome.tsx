'use client'
import { useState, type ReactNode } from 'react'
import { Inbox, Video, BookOpen, Network, ScanLine, History, Radio, Workflow } from 'lucide-react'
import { WorkspaceShell } from './workspaceShell'
import { RequestBox, type RequestMode } from './requestBox'
import { WorkOverview } from './workPreview'

import { type Desk, Sheet } from './common'
import { type Staff, chatKey } from './studio'
import type { Navigation } from './workspace'
import { isExample, isLiveJob } from './examples'
import { english, setLang, syncLabel, tr } from './lang'

type Props = {
  d: Desk
  nav: Navigation
  settings: () => void
  search: () => void
  tour: () => void
  drawer: boolean
  menu: (val: boolean) => void
  start: () => void
  draft: string
  write: (v: string) => void
  disabled: boolean
  request: (q: string, p: Staff, mode: RequestMode) => void
  conversation?: ReactNode
  chatting?: string
  children?: ReactNode
  active?: Staff
  office: boolean
  seat: (id: string) => void
  running: string[]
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
  draft,
  write,
  request,
  disabled,
  active,
  office,
  seat,
  conversation,
  chatting,
  children,
  running,
}: Props) {
  const { title, people } = d.data

  const [askClear, confirm] = useState(false)
  const work = d.data.jobs.filter((j) => isLiveJob(j) === d.live)
  const inbox = work.filter((j) => j.stage === '검토 대기')
  const recent = people
    .flatMap((person) => {
      const history = d.data.chats[chatKey(person.id, d.live)] || []
      const msg = history.findLast((m) => m.who === '나')
      return msg ? [{ at: history.at(-1)?.at ?? 0, name: msg.text, open: () => nav.chat(person) }] : []
    })
    .sort((a, b) => b.at - a.at)
  const [recipient, setRecipient] = useState('')
  // Counts how often the team starter was used, so the request box reopens in team mode each time.
  const [teamStart, startTeam] = useState(0)
  const starters: [typeof ScanLine, string, string, () => void][] = [
    [
      ScanLine,
      tr('캠페인 지급 점검', 'Check a campaign payout'),
      tr('예시 · 총액은 맞는데 한 명이 두 번 받은 경우', 'Sample · the total matches, but one winner was paid twice'),
      () => nav.open('campaign'),
    ],
    [
      Radio,
      tr('실제 거래 대조', 'Check real transfers on Base'),
      tr('SN19로 지금 체인을 읽어요 · 키 불필요', 'Reads the chain now through SN19 · no key needed'),
      () => nav.open('chain'),
    ],
    [
      Workflow,
      tr('팀에 일 맡기기', 'Hand a brief to the team'),
      tr('총괄이 나누고 팀이 처리한 뒤 결재해요', 'The lead splits it, the team works, you approve'),
      () => {
        write(tr('다음 주 베타 출시 공지를 준비해 줘', "Prepare next week's beta launch announcement"))
        startTeam((n) => n + 1)
      },
    ],
  ]
  const atHome = !office && !active
  return (
    <>
      <WorkspaceShell
        workspace={title}
        recent={recent}
        enterOffice={() => nav.open('office')}
        home={() => nav.open('home')}
        drawer={drawer}
        menu={menu}
        search={search}
        members={people.map((p) => ({
          name: p.name,
          role: p.role,
          face: p.portrait ?? p.color,
          selected: p.id === (chatting ?? active?.id),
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
        english={english()}
        links={[[Inbox, tr('결재함', 'Approvals'), () => nav.open('approval'), inbox.length]]}
        tools={[
          [History, tr('팀 활동', 'Team activity'), () => nav.open('activity')],
          [ScanLine, tr('캠페인 점검', 'Campaign check'), () => nav.open('campaign')],
          [BookOpen, tr('회사 기억', 'Company memory'), () => nav.open('rules')],
        ]}
        bottom={[Network, tr('서브넷 연결', 'Subnets'), () => nav.open('network')]}
        extra={
          <>
            <span>{syncLabel(d.sync)}</span>
            <button onClick={() => nav.open('jobs')}>{tr('업무 보드', 'Task board')}</button>
            <button onClick={tour}>English tour</button>
            <button onClick={() => setLang(english() ? 'ko' : 'en')}>{english() ? '한국어로 보기' : 'English'}</button>
            {work.some(isExample) && (
              <button onClick={() => confirm(true)}>{tr('예시 업무 지우기', 'Remove sample tasks')}</button>
            )}
          </>
        }
        status={d.live ? tr('실시간 모드', 'Live mode') : tr('체험 모드', 'Demo mode')}
        live={d.live}
        connection={() => nav.open('network')}
        page={office ? 'office' : active ? 'person' : 'home'}
        back={
          !office && active
            ? {
                name: nav.officeOrigin ? tr('픽셀 오피스', 'Pixel office') : tr('팀 홈', 'Team home'),
                run: nav.back,
              }
            : undefined
        }
        actions={
          <>
            <button
              className="oh-btn"
              aria-label={tr('회의 소집', 'Call meeting')}
              onClick={() => {
                const who = people.find((p) => p.id === recipient) ?? people[0]
                if (atHome && who) request(draft, who, 'meeting')
                else nav.open('meeting')
              }}
            >
              <Video />
              <span>{tr('팀 회의', 'Team meeting')}</span>
            </button>
          </>
        }
      >
        {conversation ||
          (atHome ? (
            <div className="oh-scroll">
              <div className="entryDesk">
                <RequestBox
                  key={'request-' + d.live + '-' + teamStart}
                  initial={teamStart ? 'team' : undefined}
                  recipient={recipient}
                  onSelect={setRecipient}
                  group={start}
                  people={people.map((p) => ({ ...p, face: p.portrait ?? p.color }))}
                  draft={draft}
                  write={write}
                  disabled={disabled}
                  add={() => nav.open('members')}
                  confirmTask={d.live}
                  send={(text, id, mode) => {
                    const p = people.find((member) => member.id === id)
                    if (p) request(text, p, mode)
                  }}
                />
                {!!people.length && (
                  <section className="starters" aria-label={tr('여기서 시작', 'Start here')}>
                    {starters.map(([Icon, name, about, run]) => (
                      <button key={name} onClick={run} disabled={disabled}>
                        <Icon />
                        <span>
                          <strong>{name}</strong>
                          <small>{about}</small>
                        </span>
                      </button>
                    ))}
                  </section>
                )}
                <WorkOverview
                  key={'work-' + d.live}
                  jobs={work}
                  people={people}
                  nav={nav}
                  start={start}
                  running={running}
                />
              </div>
            </div>
          ) : (
            children
          ))}
      </WorkspaceShell>
      {askClear && (
        <Sheet small title={tr('예시 업무 삭제', 'Remove sample tasks')} onClose={() => confirm(false)}>
          <div className="sheetBody">
            {tr(
              '예시 업무 ' +
                work.filter(isExample).length +
                '건과 그 안의 수정 내역을 삭제합니다. 직접 만든 업무와 회사 규칙은 유지됩니다.',
              'This removes ' +
                work.filter(isExample).length +
                ' sample tasks and their revision history. Tasks you created and company rules stay.',
            )}
          </div>
          <div className="foot">
            <button className="soft" onClick={() => confirm(false)}>
              {tr('취소', 'Cancel')}
            </button>
            <button
              className="danger"
              onClick={() => {
                d.update((db) => ({ ...db, jobs: db.jobs.filter((j) => !isExample(j)) }))
                confirm(false)
              }}
            >
              {tr('삭제', 'Remove')}
            </button>
          </div>
        </Sheet>
      )}
    </>
  )
}
