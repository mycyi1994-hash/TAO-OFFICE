'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { Workflow, Check, CircleDashed, RotateCcw, ClipboardCheck, TriangleAlert } from 'lucide-react'
import { Sheet, Notice, Busy, type Desk } from './common'
import { Portrait } from './room'
import type { Job, Staff } from './studio'
import { isLiveJob } from './examples'
import { cut, progress, type FlowStep } from './flow'
import type { Flows } from './flowRunner'
import { modeLabel, tr } from './lang'

type Mark = '대기' | '진행 중' | '완료' | '다시 작성 대기' | '통과' | '의견 남김' | '재작업 요청'
// The Korean value drives styling through data-state. Only the visible label changes.
const markLabel = (state: Mark) =>
  tr(
    state,
    {
      대기: 'Waiting',
      '진행 중': 'In progress',
      완료: 'Done',
      '다시 작성 대기': 'Rewrite pending',
      통과: 'Passed',
      '의견 남김': 'Comment left',
      '재작업 요청': 'Rework requested',
    }[state],
  )
function Row({
  who,
  title,
  state,
  meta,
  children,
}: {
  who?: Staff
  title: string
  state: Mark
  meta?: string
  children?: ReactNode
}) {
  const settled = ['완료', '통과'].includes(state)
  return (
    <li className="runRow" data-state={state}>
      <span className="runMark" aria-hidden>
        {state === '진행 중' ? (
          <i />
        ) : settled ? (
          <Check />
        ) : state === '대기' ? (
          <CircleDashed />
        ) : (
          <RotateCcw />
        )}
      </span>
      {who && <Portrait p={who} size={32} />}
      <div className="runText">
        <div className="runTitle">
          <b>{who?.name ?? tr('팀원', 'Teammate')}</b>
          <span>{title}</span>
        </div>
        {meta && <small>{meta}</small>}
        {children}
      </div>
      <span className="runState">{markLabel(state)}</span>
    </li>
  )
}
const firstLine = (text: string) =>
  text
    .split('\n')
    .map((v) => v.trim())
    .find((v) => v.length > 8 && !v.startsWith('「')) || text.trim().split('\n')[0]

export function TeamRun({
  d,
  flows,
  job,
  draft,
  close,
  review,
  begin,
}: {
  d: Desk
  flows: Flows
  job?: Job
  // A live run costs provider calls, so it waits here for an explicit start.
  draft?: { request: string; lead: Staff }
  close: () => void
  review: (j: Job) => void
  begin: () => void
}) {
  const people = d.data.people
  const [halting, halt] = useState(false)
  const gone = !job?.flow && !draft
  // The job can be removed elsewhere while this panel is open.
  useEffect(() => {
    if (gone) close()
  })
  const symbol = (
    <span className="symbol">
      <Workflow />
    </span>
  )
  if (!job?.flow) {
    if (!draft) return null
    const blocked = !draft.lead.tools.includes(64) || !d.configs[64]
    return (
      <Sheet
        wide
        title={tr('팀에 맡기기', 'Hand to team')}
        subtitle={tr(
          draft.lead.name + ' 총괄 · 실시간 모드',
          'Lead ' + draft.lead.name + ' · Live mode',
        )}
        icon={symbol}
        onClose={close}
      >
        <div className="sheetBody teamRun">
          <div className="paper">{draft.request}</div>
          <ol className="runSteps">
            <li>
              {tr(
                draft.lead.name + ' 담당자가 업무를 2~4단계로 나누고 담당자를 정합니다.',
                draft.lead.name + ' splits the work into 2 to 4 steps and names an owner for each.',
              )}
            </li>
            <li>
              {tr(
                '담당자가 차례로 처리합니다. 도구 권한이 있으면 공개 자료를 먼저 조회합니다.',
                'Owners work in turn. An owner with tool permission reads public sources first.',
              )}
            </li>
            <li>
              {tr(
                draft.lead.name + ' 담당자가 검수하고 필요하면 한 번 다시 맡긴 뒤 결재함에 올립니다.',
                draft.lead.name + ' reviews, may send one step back once, then sends it to Approvals.',
              )}
            </li>
          </ol>
          <p className="hint">
            {tr(
              'SN64를 5~9회 호출합니다. 직원별 일일 한도에 포함되고 비용이 발생할 수 있어요. 외부 게시와 송금은 하지 않습니다.',
              "This makes 5 to 9 SN64 calls. They count toward each teammate's daily limit and may cost money. Nothing is posted or paid.",
            )}
          </p>
          {blocked && (
            <Notice
              message={tr(
                '총괄 담당자의 SN64 사용 권한과 서버의 Chutes 설정이 필요합니다.',
                'The lead needs SN64 permission and the server needs its Chutes settings.',
              )}
            />
          )}
        </div>
        <div className="foot">
          <button className="soft" onClick={close}>
            {tr('취소', 'Cancel')}
          </button>
          <button className="primary" disabled={blocked} onClick={begin}>
            {tr('진행 시작', 'Start run')}
          </button>
        </div>
      </Sheet>
    )
  }
  const flow = job.flow
  const live = isLiveJob(job)
  const running = flows.active.includes(job.id)
  const finished = flow.phase === 'done'
  const { done, total } = progress(flow)
  const lead = people.find((p) => p.id === flow.leadId)
  const current = flow.phase === 'work' ? flow.steps.find((s) => s.status !== '완료') : undefined
  const worker = people.find((p) => p.id === current?.ownerId)
  const mark = (s: FlowStep): Mark =>
    s.status === '완료'
      ? '완료'
      : s === current && running
        ? '진행 중'
        : s.status === '재작업'
          ? '다시 작성 대기'
          : '대기'
  const tool = (s: FlowStep) =>
    !s.tool
      ? undefined
      : s.tool === 19
        ? 'SN19' + tr(' · 공개 RPC로 Base를 실제 조회', ' · reads Base for real through the public RPC')
        : !live
        ? 'SN' + s.tool + tr(' · 체험 모드에서는 조회하지 않아요', ' · not read in demo mode')
        : !d.configs[s.tool]
          ? 'SN' +
            s.tool +
            tr(' 미설정 · 조회 없이 진행', ' not configured · continues without a lookup')
          : 'SN' +
            s.tool +
            (s.tool === 22 ? tr(' 웹 검색', ' web search') : tr(' X 수집', ' X posts')) +
            (s.query ? ' · ' + s.query : '')
  const result = finished ? flow.steps.at(-1)?.output : undefined
  const leadName = lead?.name ?? tr('총괄', 'Lead')
  const count = done + ' / ' + total
  const status = running
    ? flow.phase === 'plan'
      ? tr(leadName + ' 계획 중', leadName + ' is planning')
      : flow.phase === 'review'
        ? tr(leadName + ' 검수 중', leadName + ' is reviewing')
        : tr(
            (worker?.name ?? '담당자') + ' 작업 중 · ' + Math.min(done + 1, total) + ' / ' + total,
            (worker?.name ?? 'Owner') + ' is working · ' + Math.min(done + 1, total) + ' / ' + total,
          )
    : finished
      ? tr('검수 완료 · 결재 대기', 'Reviewed · waiting for approval')
      : flow.error
        ? tr('멈춤 · ' + count + '단계 완료', 'Stopped · ' + count + ' steps done')
        : total
          ? tr('대기 중 · ' + count + '단계 완료', 'Waiting · ' + count + ' steps done')
          : tr('시작 전', 'Not started')
  return (
    <Sheet
      wide
      title={tr('팀 업무 진행', 'Team task progress')}
      subtitle={job.title}
      icon={symbol}
      actions={
        <span className="sessionMode">
          {live ? tr('실시간 SN64', 'Live SN64') : tr('체험 모드', 'Demo mode')}
        </span>
      }
      onClose={close}
    >
      <div className="sheetBody teamRun">
        <details className="runRequest">
          <summary>{tr('요청 원문', 'Original request')}</summary>
          <div className="paper">{flow.request}</div>
        </details>
        <ol className="runList" aria-label={tr('진행 단계', 'Steps')}>
          <Row
            who={lead}
            title={tr('업무 나누기', 'Split the work')}
            state={flow.phase === 'plan' ? (running ? '진행 중' : '대기') : '완료'}
            meta={
              flow.phase === 'plan'
                ? undefined
                : tr(total + '단계 · ', total + ' steps · ') + modeLabel(flow.planBy ?? '')
            }
          />
          {flow.steps.map((s) => (
            <Row
              key={s.id}
              who={people.find((p) => p.id === s.ownerId)}
              title={s.task}
              state={mark(s)}
              meta={
                [tool(s), cut(s) ? tr('길이 한도로 잘림', 'cut at the length limit') : '']
                  .filter(Boolean)
                  .join(' · ') || undefined
              }
            >
              {s.note && <p className="runNote">{tr('검수 의견 · ', 'Review comment · ') + s.note}</p>}
              {s.output && (
                <details className="runOut">
                  <summary>{firstLine(s.output)}</summary>
                  <div className="paper">{s.output}</div>
                  {!!s.proof?.length && (
                    <div className="evidence">
                      {s.proof.map((v, i) => (
                        <div key={i}>{v}</div>
                      ))}
                    </div>
                  )}
                </details>
              )}
            </Row>
          ))}
          <Row
            who={lead}
            title={tr('검수', 'Review')}
            state={
              flow.phase === 'review'
                ? running
                  ? '진행 중'
                  : '대기'
                : !flow.review
                  ? '대기'
                  : !finished
                    ? '재작업 요청'
                    : flow.review.verdict === '통과'
                      ? '통과'
                      : '의견 남김'
            }
            meta={flow.phase === 'review' ? undefined : flow.review?.note}
          />
        </ol>
        {result && (
          <section className="runResult">
            <h3>{tr('결과물', 'Result')}</h3>
            <div className="paper">{result}</div>
          </section>
        )}
        {flow.error && !running && (
          <div className="runError" role="alert">
            <TriangleAlert />
            <span>{flow.error}</span>
          </div>
        )}
        {!finished && !running && d.live !== live && (
          <p className="hint">
            {tr(
              (live ? '실시간' : '체험') +
                ' 모드에서 맡긴 업무입니다. 같은 모드로 바꾸면 이어서 진행할 수 있어요.',
              'This task was started in ' +
                (live ? 'live' : 'demo') +
                ' mode. Switch to that mode to continue it.',
            )}
          </p>
        )}
      </div>
      <div className="foot">
        <span className="grow muted runStatus" role="status">
          {running ? <Busy text={status} /> : status}
        </span>
        <button className="soft" onClick={close}>
          {running ? tr('닫고 계속 진행', 'Close and keep running') : tr('닫기', 'Close')}
        </button>
        {running ? (
          <button
            className="soft"
            disabled={halting}
            onClick={() => {
              halt(true)
              flows.stop(job.id)
            }}
          >
            {halting ? tr('이번 단계 후 멈춤', 'Stops after this step') : tr('중지', 'Stop')}
          </button>
        ) : finished ? (
          <button className="primary" onClick={() => review(job)}>
            <ClipboardCheck />
            {tr('검토하고 결재하기', 'Review and approve')}
          </button>
        ) : (
          <button
            className="primary"
            disabled={d.live !== live}
            onClick={() => {
              halt(false)
              void flows.run(job)
            }}
          >
            {total || flow.error ? tr('이어서 진행', 'Continue') : tr('진행 시작', 'Start run')}
          </button>
        )}
      </div>
    </Sheet>
  )
}
