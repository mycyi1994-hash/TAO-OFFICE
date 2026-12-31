'use client'
import { useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  ChevronRight,
  Inbox,
  Video,
  Plus,
  BookOpen,
  Network,
  ScanLine,
  History,
} from 'lucide-react'
import { WorkspaceShell } from './workspaceShell'
import { StudioIcon } from './dotIcons'
import { WorkOverview } from './workPreview'
import { DotWindow } from './dotWindow'
import { type Desk, Sheet } from './common'
import { type Staff, templates } from './studio'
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
  draft,
  active,
  office,
  seat,
  children,
}: Props) {
  const { title, people } = d.data

  const [askClear, confirm] = useState(false)
  const work = d.data.jobs.filter((j) => isLiveJob(j) === d.live)
  const inbox = work.filter((j) => j.stage === '검토 대기')
  const template = templates.find((t) => t.title === title)
  const atHome = !office && !active
  return (
    <>
      <WorkspaceShell
        enterOffice={() => nav.open('office')}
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
              <WorkOverview
                key={String(d.live)}
                jobs={work}
                people={people}
                nav={nav}
                draft={draft}
                start={start}
              />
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
