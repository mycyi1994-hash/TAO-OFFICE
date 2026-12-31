'use client'
import { useState, type ReactNode } from 'react'
import { Inbox, Video, BookOpen, Network, ScanLine, History } from 'lucide-react'
import { WorkspaceShell } from './workspaceShell'
import { RequestBox, type RequestMode } from './requestBox'
import { WorkOverview } from './workPreview'

import { type Desk, Sheet } from './common'
import { type Staff, chatKey } from './studio'
import type { Navigation } from './workspace'
import { isExample, isLiveJob } from './examples'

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
        links={[[Inbox, '결재함', () => nav.open('approval'), inbox.length]]}
        tools={[
          [History, '팀 활동', () => nav.open('activity')],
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
            <button
              className="oh-btn"
              aria-label="회의 소집"
              onClick={() => {
                const who = people.find((p) => p.id === recipient) ?? people[0]
                if (atHome && who) request(draft, who, 'meeting')
                else nav.open('meeting')
              }}
            >
              <Video />
              <span>팀 회의</span>
            </button>
          </>
        }
      >
        {conversation ||
          (atHome ? (
            <div className="oh-scroll">
              <div className="entryDesk">
                <RequestBox
                  key={'request-' + d.live}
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
