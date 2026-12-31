'use client'
import { useState } from 'react'
import {
  Activity,
  ChevronRight,
  ArchiveRestore,
  Download,
  FileCheck2,
  MessagesSquare,
} from 'lucide-react'
import { Desk, Sheet, Notice, fileDownload } from './common'
import { chatKey,today, type Staff, type Workspace } from './studio'
import { Portrait } from './room'
import { officeSchema } from './models'
import { tr, english, stageLabel } from './lang'

const count = (n: number, word: string) => n + ' ' + word + (n === 1 ? '' : 's')

export function Backup({ d, close }: { d: Desk; close: () => void }) {
  const [review, read] = useState<Workspace | null>(null),
    [error, warn] = useState('')
  async function parse(file?: File) {
    read(null)
    warn('')
    if (!file) return
    try {
      if (file.size > 3000000) throw Error()
      const v = officeSchema.parse(JSON.parse(await file.text()))
      if (new TextEncoder().encode(JSON.stringify(v)).length > 1490000) throw Error()
      read(v)
    } catch {
      warn(
        tr(
          '백업 형식 또는 크기를 확인하세요. 기존 기록은 바뀌지 않았습니다.',
          'Check the backup format or size. Existing records were not changed.',
        ),
      )
    }
  }
  return (
    <>
      <button
        className="job"
        onClick={() =>
          fileDownload('TAO-Office.json', JSON.stringify(d.data, null, 2), 'application/json')
        }
      >
        <Download />
        <b className="grow">{tr('팀과 업무 기록 다운로드', 'Download team and task records')}</b>
      </button>
      <details>
        <summary>{tr('백업 복원과 기록 관리', 'Restore a backup and manage records')}</summary>
        <p>
          {tr(
            '검증된 JSON 백업을 가져옵니다. 직원 설정과 대화, 업무, 규칙을 교체해요. 서버의 API 키나 호출 한도는 바뀌지 않아요.',
            'Imports a validated JSON backup. It replaces teammate settings, chats, tasks and rules. ' +
              'Server API keys and call limits do not change.',
          )}
        </p>
        <input
          type="file"
          aria-label={tr('백업 파일', 'Backup file')}
          accept=".json,application/json"
          onChange={(e) => parse(e.target.files?.[0])}
        />
        {review && (
          <div className="note">
            <p>
              {english() ? (
                [
                  review.title,
                  count(review.people.length, 'teammate'),
                  count(review.jobs.length, 'task'),
                  count(review.rules.length + (review.practiceRules?.length || 0), 'rule'),
                ].join(' · ')
              ) : (
                <>
                  {review.title} · {review.people.length}명 · 업무 {review.jobs.length}건 · 규칙{' '}
                  {review.rules.length+(review.practiceRules?.length||0)}개
                </>
              )}
            </p>
            <button
              className="soft"
              disabled={d.working.length > 0}
              onClick={() => {
                fileDownload('TAO-before-restore.json', JSON.stringify(d.data), 'application/json')
                d.setLive(false)
                d.update((db) => ({ ...review, day: db.day, usage: db.usage }))
                close()
                d.notify(
                  tr(
                    '기존 오피스를 백업하고 팀을 복원했어요.',
                    'Backed up the current office and restored the team.',
                  ),
                )
              }}
            >
              <ArchiveRestore />
              {tr('현재 팀 백업 후 교체', 'Back up current team and replace')}
            </button>
          </div>
        )}
        <Notice message={error} />
        <p>
          {tr('용량 ', 'Storage ')}
          {Math.ceil(new TextEncoder().encode(JSON.stringify(d.data)).length / 1000)}
          {tr(
            ' / 1,500 KB · 업무 120건, 직원별 메시지 100개까지 최근 기록을 유지해요.',
            ' / 1,500 KB · Keeps the latest 120 tasks and 100 messages per teammate.',
          )}
        </p>
        {Object.keys(d.data.chats).length > 0 && (
          <button
            className="textBtn"
            onClick={() => {
              fileDownload('TAO-before-cleanup.json', JSON.stringify(d.data), 'application/json')
              d.update((db) => ({ ...db, chats: {} }))
              d.notify(tr('개별 대화를 백업한 뒤 비웠어요.', 'Backed up the chats, then cleared them.'))
              close()
            }}
          >
            {tr('전체 백업 후 1:1 대화 비우기', 'Back up everything, then clear chats')}
          </button>
        )}
      </details>
    </>
  )
}
export function ActivityPanel({
  d,
  close,
  edit,
}: {
  d: Desk
  close: () => void
  edit: (p: Staff) => void
}) {
  const { jobs, people, chats, usage, day } = d.data
  const calls = day === today() ? Object.values(usage).reduce((a, b) => a + b, 0) : 0
  const sent = jobs.filter((j) => j.stage === '승인 완료')
  return (
    <Sheet
      wide
      title={tr('팀 활동', 'Team activity')}
      subtitle={tr(
        '업무 참여와 실제 요청 수를 직원별로 비교해요.',
        'Compare task involvement and actual request counts by teammate.',
      )}
      onClose={close}
      icon={
        <span className="symbol">
          <Activity />
        </span>
      }
    >
      <div className="sheetBody">
        <div className="metrics">
          {[
            ['승인 문서', sent.length],
            ['검토 대기', jobs.filter((j) => j.stage === '검토 대기').length],
            ['오늘 AI 요청', calls],
          ].map(([s, v], i) => (
            <div key={s}>
              <small>
                {english() ? ['Approved documents', stageLabel('검토 대기'), 'AI requests today'][i] : s}
              </small>
              <b>{v}</b>
            </div>
          ))}
        </div>
        <div className="activity">
          {people.map((p) => {
            const belongs = (j: (typeof jobs)[number]) =>
              j.ownerId === p.id || j.participants?.includes(p.id)
            const n = jobs.filter(belongs),
              ok = sent.filter(belongs).length
            const spent = day === today() ? usage[p.id] || 0 : 0
            return (
              <button className="activityRow" key={p.id} onClick={() => edit(p)}>
                <Portrait p={p} size={40} />
                <div className="grow">
                  <b>
                    {p.name} <small>{p.role}</small>
                  </b>
                  <span>
                    <MessagesSquare />
                    {tr('대화 ', 'Messages ')}
                    {[...(chats[p.id] || []),...(chats[chatKey(p.id,true)]||[])].filter((m) => m.who === '나').length}
                    {tr('회', '')}　
                    <FileCheck2 />
                    {tr('참여 ', 'Tasks ')}
                    {n.length}
                    {tr('건 · 승인 ', ' · Approved ')}
                    {ok}
                    {tr('건', '')}
                  </span>
                  <div
                    className="meter"
                    aria-label={tr('한도 ' + spent + ' / ' + p.limit, 'Limit ' + spent + ' / ' + p.limit)}
                  >
                    <i style={{ width: Math.min(100, (spent / Math.max(1, p.limit)) * 100) + '%' }} />
                  </div>
                </div>
                <span className="callNum">
                  {spent} / {p.limit}
                  <small>{tr('오늘 요청', 'Requests today')}</small>
                </span>
                <ChevronRight size={15} />
              </button>
            )
          })}
        </div>
        <p className="hint">
          {tr(
            '업무는 현재 보관한 기록 기준이며 합성 시연을 포함해요. 요청은 한국 시간 자정에 초기화되고 실패를 포함합니다. 실제 비용은 제공사 청구 내역에서 확인하세요.',
            'Tasks are counted from the records kept now and include synthetic demos. Requests reset ' +
              'at midnight Korea time and include failures. Check actual costs on your provider bill.',
          )}
        </p>
      </div>
      <div className="foot">
        <button className="primary" onClick={close}>
          {tr('확인', 'OK')}
        </button>
      </div>
    </Sheet>
  )
}
