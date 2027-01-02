'use client'
import { useState } from 'react'
import {
  Check,
  ChevronRight,
  Download,
  FileText,
  BookMarked,
  Cloud,
  ClipboardCheck,
  Plus,
  Trash2,
  Network,
  PencilLine,
} from 'lucide-react'
import { isLiveJob, ownsJob } from './examples'
import { lastEdited, peopleFor } from './workPreview'
import { Portrait } from './room'
import { Verification } from './verification'
import { exportReport } from './audit'
import { Memos, RunPanel } from './reviewData'
import { Job, remember, rulesFor, nets, catalog } from './studio'
import { catalogEn } from './english'
import { Sheet, Notice, Field, fileDownload, Desk, err, CopyAction } from './common'
import { tr, english, stageLabel, modeLabel, showDate } from './lang'
export function Evidence({ proof }: { proof: string[] }) {
  return (
    <div className="evidence">
      {proof.map((v, i) => (
        <div key={i}>{v}</div>
      ))}
    </div>
  )
}
export function Review({
  d,
  id,
  close,
  reassign,
}: {
  d: Desk
  id: string
  close: () => void
  reassign: (text: string, job: Job) => void
}) {
  const j = d.data.jobs.find((q) => q.id === id)!
  const [body, set] = useState(j.body),
    [correction, change] = useState(''),
    [rule, learn] = useState(''),
    [busy, setBusy] = useState(false),
    [status, show] = useState('')
  const ongoing = j.stage === '진행 중'
  const done = j.stage === '승인 완료'
  const [archivedRule, preview] = useState('')
  const [partner, setLink] = useState('')
  const referenced = d.data.jobs.find(
    (other) =>
      other.id !== j.id &&
      other.run &&
      other.stage === '승인 완료' &&
      other.run.domain === j.run?.domain,
  )
  const duplicate = !!(
    j.run?.terminal &&
    (j.mode === '실시간' || j.mode === '온체인 대조') &&
    d.data.jobs.some(
      (x) =>
        x.id !== j.id &&
        x.run?.terminal &&
        x.stage === '승인 완료' &&
        x.run.logIds.some((k) => j.run?.logIds.includes(k)),
    )
  )
  const isReport = !!j.run
  function update(patch: Partial<Job>, saveRule = false) {
    d.update((db) => ({
      ...remember(db, isLiveJob(j), saveRule ? rule : ''),
      jobs: db.jobs.map((q) => (q.id === j.id ? { ...q, ...patch } : q)),
    }))
  }
  function decide(approve: boolean) {
    if (!approve && !correction.trim()) {
      show(tr('수정할 내용을 작성해 주세요.', 'Describe what needs to change.'))
      return
    }
    if (ongoing || !body.trim() || (approve && duplicate)) return
    const revision = [
      ...(j.revision || []),
      (approve ? tr('승인', 'Approved') : tr('수정 요청', 'Changes requested')) +
        ' · ' +
        new Date().toLocaleString(english() ? 'en-US' : 'ko-KR') +
        (correction ? ' · ' + correction : '') +
        (j.body !== body ? tr('\n수정 전 · ', '\nBefore edit · ') + j.body.slice(0, 3100) : ''),
    ].slice(-20)
    update(
      {
        stage: approve ? '승인 완료' : '수정 요청',
        body,
        revision,
        rule: approve ? rule.trim() : '',
        archive: undefined,
      },
      approve,
    )
    d.notify(
      approve
        ? tr(
            '승인한 문서를 기록했어요. 외부 전송은 하지 않았어요.',
            'Approval recorded. Nothing was sent outside the office.',
          )
        : tr('수정 요청을 기록했어요.', 'Change request recorded.'),
    )
    close()
  }
  async function issueLink() {
    if (!j.archive || !j.run || busy) return
    setBusy(true)
    show('')
    try {
      const v = await d.request('archive', { id: j.archive, partner: true })
      if (v.url) setLink(v.url)
    } catch (e) {
      show(err(e))
    } finally {
      setBusy(false)
    }
  }
  async function archive() {
    setBusy(true)
    show('')
    try {
      if (!j.archive) {
        const a = await d.request('archive', {
          save: {
            title: j.title,
            body: j.body,
            date: j.date,
            mode: j.mode,
            rule: j.rule || '',
            ...(j.run
              ? {
                  audit: {
                    key: j.run.key,
                    at: j.run.at,
                    ledger: j.run.ledger,
                    summary: j.run.report,
                    trace: j.run.trace || [],
                  },
                }
              : {}),
          },
        })
        update({
          archive: a.id,
          ...(j.run
            ? {
                run: {
                  ...j.run,
                  team: [...new Set([...j.run.team, 75])],
                  trace: [...(j.run.trace || []), 'SN75 · Hippius PUT / GET · ' + a.time + 'ms'].slice(
                    -25,
                  ),
                },
              }
            : {}),
          proof: [
            ...j.proof.slice(0, 31),
            tr('SN75 · PUT / GET 내용 확인 · ', 'SN75 · PUT / GET content verified · ') + a.time + 'ms',
          ],
        })
        show(tr('Hippius에 저장하고 재조회했어요.', 'Saved to Hippius and read back.'))
      } else {
        const a = await d.request('archive', { id: j.archive })
        if (a.record.body !== j.body || a.record.title !== j.title)
          throw Error(tr('문서 버전이 다릅니다.', 'The document version does not match.'))
        if (a.record.rule) preview(a.record.rule)
        show(tr('원격 승인본과 대조 완료 · ', 'Matched the remote approved copy · ') + a.time + 'ms')
      }
    } catch (e) {
      show(err(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet
      wide
      title={j.title}
      subtitle={j.by + ' · ' + showDate(j.date) + ' · ' + modeLabel(j.mode)}
      icon={
        <span className="symbol">
          <ClipboardCheck />
        </span>
      }
      onClose={() => {
        if (!busy) close()
      }}
    >
      <div className="sheetBody">
        <div className="split">
          <span className="tag">{stageLabel(j.stage)}</span>
          <div className="flex">
            <CopyAction text={body} />
            <button
              className="soft slim"
              onClick={() =>
                fileDownload('TAO-report.md', exportReport({ ...j, body }), 'text/markdown')
              }
            >
              <Download />
              {tr('저장', 'Save')}
            </button>
          </div>
        </div>
        {duplicate && !done && (
          <div className="warning">
            {tr(
              '먼저 승인된 다른 행사에 같은 로그가 포함돼요. 새로 대조해야 합니다.',
              'Another approved campaign already includes the same logs. Run a new check.',
            )}
          </div>
        )}
        {j.run && !done && (
          <p className="hint">
            {tr(
              '검증 수치와 원문은 고정됩니다. 조건이 달라지면 캠페인을 다시 점검하세요.',
              'Verified figures and source text are locked. If the terms change, run the campaign check again.',
            )}
          </p>
        )}
        {j.locked && (
          <div className="warning">
            {tr(
              '지급 조건이 확인되지 않았습니다. 전체 지급 완료 공지는 승인할 수 없어요. 진행 상황만 기록합니다.',
              'Payout terms are not confirmed. A full payout notice cannot be approved. Only progress is recorded.',
            )}
          </div>
        )}
        {j.run && (
          <>
            <Memos r={j.run} />
            <RunPanel r={j.run} mode={j.mode} />
            {referenced?.run && (
              <details>
                <summary>
                  {tr('이전 승인본과 비교', 'Compare with the previous approved version')}
                </summary>
                <p>
                  {referenced.title} · {showDate(referenced.date)}
                </p>
                <p>
                  {tr('이전　', 'Previous: ')}
                  {referenced.run.report}
                </p>
                <p>
                  {tr('현재　', 'Current: ')}
                  {j.run.report}
                </p>
                <p>
                  {tr('이전 규칙　', 'Previous rule: ')}
                  {referenced.rule || tr('없음', 'None')}
                </p>
                <p>
                  {tr('이번 인계　', 'This handoff: ')}
                  {j.run.rule || tr('없음', 'None')}
                </p>
              </details>
            )}
            <details>
              <summary>{tr('전체 결재 원문', 'Full approval text')}</summary>
              <div className="paper">{body}</div>
            </details>
          </>
        )}
        {j.run ? null : done || ongoing || j.locked ? (
          <div className="paper">{body}</div>
        ) : (
          <Field title={tr('결과물 · 직접 교정할 수 있어요', 'Result · you can edit it directly')}>
            <textarea rows={10} value={body} maxLength={31000} onChange={(e) => set(e.target.value)} />
          </Field>
        )}
        {j.proof.length > 0 && (
          <details>
            <summary>
              {tr('업무 근거와 호출 기록 · ', 'Evidence and call records · ')}
              {j.proof.length}
            </summary>
            <Evidence proof={j.proof.map((v) => modeLabel(v))} />
          </details>
        )}
        {!!j.revision?.length && (
          <details>
            <summary>
              {tr('변경 이력 · ', 'Change history · ')}
              {j.revision.length}
            </summary>
            <Evidence proof={j.revision} />
          </details>
        )}
        {ongoing ? (
          <p className="note">
            {tr(
              '업무가 아직 진행 중입니다. 다시 배정한 뒤 결과를 받아 결재를 요청하세요.',
              'This task is still in progress. Reassign it, then send the result for approval.',
            )}
          </p>
        ) : !done ? (
          <>
            <Field title={tr('수정 요청 또는 검토 의견', 'Change request or review note')}>
              <input
                maxLength={420}
                value={correction}
                onChange={(e) => change(e.target.value)}
                placeholder={tr('어떤 내용을 고쳐야 하나요?', 'What needs to change?')}
              />
            </Field>
            <Field title={tr('다음 업무에도 적용할 회사 규칙', 'Company rule to apply to future tasks')}>
              <input
                maxLength={420}
                placeholder={tr(
                  '예: 일정은 UTC와 KST로 함께 적기',
                  'e.g. Give times in both UTC and KST',
                )}
                value={rule}
                onChange={(e) => learn(e.target.value)}
              />
            </Field>
            <p className="hint">
              {tr('승인 시 ', 'On approval this is added to the ')}
              {isLiveJob(j) ? tr('실시간', 'live') : tr('체험', 'demo')}
              {tr(
                ' 규칙에 반영됩니다. 외부 게시와 송금은 실행하지 않습니다.',
                ' rules. Nothing is posted or paid out externally.',
              )}
            </p>
          </>
        ) : (
          <>
            <div className="note">
              {j.rule
                ? tr('승인한 기준 · ', 'Approved rule · ') + j.rule
                : tr('승인된 업무 기록입니다.', 'This task record is approved.')}
            </div>
            {d.configs[75] &&
            d.live &&
            isLiveJob(j) &&
            d.data.people.some((p) => p.tools.includes(75)) ? (
              <div className="note">
                <p>
                  {tr(
                    '승인본 내용과 규칙을 Hippius 비공개 버킷에 보냅니다. 민감 정보가 없는지 확인하세요.',
                    'This sends the approved text and rule to a private Hippius bucket. Check that it holds no sensitive information.',
                  )}
                </p>
                <button className="soft" onClick={archive} disabled={busy}>
                  <Cloud />
                  {j.archive
                    ? tr('원격 기록과 규칙 비교', 'Compare with the remote record and rule')
                    : tr('Hippius 저장 및 재조회', 'Save to Hippius and read back')}
                </button>
              </div>
            ) : (
              <p className="hint">
                {tr(
                  '현재 오피스에 저장됩니다. SN75 보관에는 실시간 모드와 기록 담당자 권한이 필요해요.',
                  'Saved in this office. Archiving to SN75 needs Live mode and a teammate with records access.',
                )}
              </p>
            )}
          </>
        )}
        {done && j.archive && j.run && d.live && d.configs[75] && j.mode === '실시간' && (
          <details>
            <summary>{tr('파트너용 열람 링크', 'Partner view link')}</summary>
            <p>
              {tr(
                '아래 집계와 익명 대조표를 별도 파일로 보관해요. 링크를 아는 사람은 15분간 파일을 받을 수 있어요. 만료 후에도 이미 받은 복사본은 남습니다. 자동으로 발송하지 않아요.',
                'The totals and anonymized reconciliation table below are kept as a separate file. Anyone with the link can download it for 15 minutes. Copies already downloaded remain after it expires. Nothing is sent automatically.',
              )}
            </p>
            <div className="paper">{j.run.report + '\n' + j.run.ledger.join('\n')}</div>
            <button className="soft slim" onClick={issueLink} disabled={busy}>
              {tr('요약 파일 저장 및 링크 발급', 'Save summary file and create link')}
            </button>
            {partner && (
              <CopyAction text={partner} label={tr('15분 링크 복사', 'Copy 15-minute link')} />
            )}
          </details>
        )}
        {archivedRule && (
          <div className="note">
            <p>
              {tr('현재 기준 · ', 'Current rule · ')}
              {d.data.rules[0] || tr('없음', 'None')}
            </p>
            <p>
              {tr('승인본 · ', 'Approved copy · ')}
              {archivedRule}
            </p>
            <button
              className="textBtn"
              onClick={() => {
                d.update((db) => ({
                  ...db,
                  rules: [archivedRule, ...db.rules.filter((r) => r !== archivedRule)].slice(0, 30),
                }))
                preview('')
                show(
                  tr(
                    '저장한 규칙을 다음 업무에 적용합니다.',
                    'The saved rule will apply to the next tasks.',
                  ),
                )
              }}
            >
              {tr('회사 규칙으로 복원', 'Restore as company rule')}
            </button>
          </div>
        )}
        {done && j.run && (
          <button
            className="soft"
            onClick={() =>
              fileDownload('TAO-partner-report.md', exportReport(j, false), 'text/markdown')
            }
          >
            <Download />
            {tr('파트너용 보고서', 'Partner report')}
          </button>
        )}
        <Notice message={status} />
      </div>
      <div className="foot">
        {done ? (
          <button className="primary" onClick={close}>
            {tr('확인', 'OK')}
          </button>
        ) : (
          <>
            {!isReport && (
              <button
                className="textBtn"
                disabled={d.live !== isLiveJob(j)}
                title={
                  d.live !== isLiveJob(j)
                    ? tr(
                        '작성 당시의 실행 모드에서만 다시 배정할 수 있습니다.',
                        'You can reassign only in the mode this task was created in.',
                      )
                    : undefined
                }
                onClick={() =>
                  reassign(
                    (
                      j.title +
                      '\n' +
                      (correction || j.revision?.at(-1)?.slice(0, 400) || '') +
                      '\n' +
                      body
                    ).slice(0, 1400),
                    j,
                  )
                }
              >
                {tr('다시 배정', 'Reassign')}
              </button>
            )}
            {!ongoing && (
              <>
                <button className="soft" onClick={() => decide(false)}>
                  {tr('수정 요청', 'Request changes')}
                </button>
                <button
                  className="primary"
                  disabled={!body.trim() || duplicate}
                  onClick={() => decide(true)}
                >
                  <Check />
                  {j.locked ? tr('진행 안내 승인', 'Approve progress notice') : tr('승인', 'Approve')}
                </button>
              </>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}
export function Jobs({
  d,
  approval,
  close,
  show,
  start,
}: {
  d: Desk
  approval: boolean
  close: () => void
  show: (j: Job) => void
  start: () => void
}) {
  const [filter, choose] = useState(approval ? '검토 대기' : '전체'),
    [q, set] = useState('')
  const [person, selectPerson] = useState('')
  const matches = d.data.jobs.filter(
    (j) =>
      (!person || ownsJob(j, person)) &&
      [j.title, j.by, j.body].join(' ').toLowerCase().includes(q.toLowerCase().trim()),
  )
  const inStage = (stage: string) => matches.filter((j) => stage === '전체' || j.stage === stage)
  const jobs = inStage(filter)
  return (
    <Sheet
      wide
      title={approval ? tr('결재함', 'Approvals') : tr('업무 보드', 'Task board')}
      subtitle={
        approval
          ? tr(
              '직원들이 올린 결과물을 확인하고 교정하세요.',
              'Review and edit the results your team submitted.',
            )
          : tr(
              '회의와 업무, 캠페인 검토 기록이 모이는 곳이에요.',
              'Meetings, tasks and campaign review records are collected here.',
            )
      }
      icon={<span className="symbol">{approval ? <ClipboardCheck /> : <FileText />}</span>}
      onClose={close}
    >
      <div className="sheetBody boardList">
        <div className="boardFilters">
          <input
            type="search"
            aria-label={tr('업무 검색', 'Search tasks')}
            placeholder={tr('제목, 담당자, 내용 검색', 'Search title, owner or content')}
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          <select
            aria-label={tr('담당자 필터', 'Owner filter')}
            value={person}
            onChange={(e) => selectPerson(e.target.value)}
          >
            <option value="">{tr('모든 담당자', 'All owners')}</option>
            {d.data.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="segments flex">
          {['전체', '진행 중', '검토 대기', '수정 요청', '승인 완료'].map((t) => (
            <button
              key={t}
              onClick={() => choose(t)}
              aria-pressed={filter === t}
              className={'slim ' + (t === filter ? 'selected' : '')}
            >
              {t === '전체' ? tr('전체', 'All') : stageLabel(t)}{' '}
              <small aria-hidden>{inStage(t).length}</small>
            </button>
          ))}
        </div>
        {jobs.length ? (
          jobs.map((j) => {
            const crew = peopleFor(j, d.data.people)
            return (
              <button className="job" key={j.id} onClick={() => show(j)}>
                <span className={'tag ' + (j.stage === '승인 완료' ? 'mint' : '')}>
                  {stageLabel(j.stage)}
                </span>
                <div className="grow">
                  <b>{j.title}</b>
                  <small>
                    {crew.length > 0 && (
                      <span className="jobOwners" aria-hidden>
                        {crew.slice(0, 2).map((p) => (
                          <Portrait key={p.id} p={p} size={22} />
                        ))}
                        {crew.length > 2 && <span>+{crew.length - 2}</span>}
                      </span>
                    )}
                    {j.by} · {modeLabel(j.mode)}
                  </small>
                </div>
                <time>{english() ? showDate(j.date) : lastEdited(j.date)}</time>
                <ChevronRight size={17} />
              </button>
            )
          })
        ) : d.data.jobs.length ? (
          <div className="greet">
            <h3>{tr('조건에 맞는 업무가 없습니다.', 'No tasks match these filters.')}</h3>
            <button
              className="textBtn"
              onClick={() => {
                choose('전체')
                selectPerson('')
                set('')
              }}
            >
              {tr('필터와 검색어 지우기', 'Clear filters and search')}
            </button>
          </div>
        ) : (
          <div className="greet">
            <FileText size={38} />
            <h3>{tr('표시할 업무가 없어요.', 'No tasks to show.')}</h3>
            <p>
              {tr(
                '팀에 업무를 맡기거나 필터를 바꿔 보세요.',
                'Assign a task to the team or change the filters.',
              )}
            </p>
            <button className="primary" onClick={start}>
              <Plus />
              {tr('업무 배정', 'Assign task')}
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}
export function Rules({ d, close }: { d: Desk; close: () => void }) {
  const [text, set] = useState(''),
    [row, editing] = useState(-1)
  const [live, setLive] = useState(d.live)
  const rules = rulesFor(d.data, live)
  const field = live ? 'rules' : 'practiceRules'
  const save = () => {
    if (!text.trim()) return
    d.update((s) => ({
      ...s,
      [field]: [text.trim(), ...rules.filter((t, i) => i !== row && t !== text.trim())].slice(0, 30),
    }))
    set('')
    editing(-1)
  }
  return (
    <Sheet
      title={tr('회사 기억', 'Company memory')}
      icon={
        <span className="symbol">
          <BookMarked />
        </span>
      }
      subtitle={tr(
        '모드별로 최근 규칙 5개를 직원 대화와 업무에 반영합니다.',
        'The 5 most recent rules for each mode are applied to teammate chats and tasks.',
      )}
      onClose={close}
    >
      <div className="sheetBody">
        <div className="seg">
          {[false, true].map((real) => (
            <button
              key={String(real)}
              disabled={row >= 0 || !!text}
              className={real === live ? 'selected' : ''}
              onClick={() => setLive(real)}
            >
              {real ? tr('실시간 규칙', 'Live rules') : tr('체험 규칙', 'Demo rules')}
            </button>
          ))}
        </div>
        {live && (
          <p className="hint">
            {tr(
              '실시간 규칙은 AI 요청에 포함됩니다. 기존 버전에서 가져온 규칙은 사용 전 확인하세요.',
              'Live rules are included in AI requests. Check rules imported from an earlier version before use.',
            )}
          </p>
        )}
        <Field title={row < 0 ? tr('새 회사 규칙', 'New company rule') : tr('규칙 편집', 'Edit rule')}>
          <textarea
            rows={3}
            value={text}
            maxLength={420}
            onChange={(e) => set(e.target.value)}
            placeholder={tr(
              '예: 공식 자료를 확인할 수 없는 수치는 제외한다.',
              'e.g. Leave out figures that official sources cannot confirm.',
            )}
          />
        </Field>
        <button className="primary" onClick={save} disabled={!text.trim()}>
          <Plus />
          {row < 0 ? tr('규칙 추가', 'Add rule') : tr('변경 저장', 'Save changes')}
        </button>
        {row >= 0 && (
          <button
            className="soft"
            onClick={() => {
              editing(-1)
              set('')
            }}
          >
            {tr('취소', 'Cancel')}
          </button>
        )}
        <h4 aria-level={3}>
          {tr('기억한 규칙 · ', 'Saved rules · ')}
          {rules.length}
        </h4>
        {rules.map((v, i) => (
          <div className="job" key={i}>
            <span className="grow">{v}</span>
            <button
              className="icon"
              title={tr('편집', 'Edit')}
              onClick={() => {
                editing(i)
                set(v)
              }}
            >
              <PencilLine />
            </button>
            <button
              className="icon"
              title={tr('삭제', 'Delete')}
              disabled={row !== -1}
              onClick={() => d.update((s) => ({ ...s, [field]: rules.filter((_, j) => j !== i) }))}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        {!rules.length && (
          <div className="note">
            {tr(
              '결재할 때 담당자에게 남긴 규칙도 이곳에 쌓여요.',
              'Rules you leave for an owner during approval are also collected here.',
            )}
          </div>
        )}
      </div>
    </Sheet>
  )
}
const callLabel = (status: string) =>
  status === '요청 중'
    ? tr('요청 중', 'Requesting')
    : status === '응답 수신'
      ? tr('응답 수신', 'Response received')
      : status === '요청 실패'
        ? tr('요청 실패', 'Request failed')
        : status
export function NetworkPanel({ d, close }: { d: Desk; close: () => void }) {
  const latest = d.data.jobs.find((j) => j.run && j.mode === '실시간')?.run
  return (
    <Sheet
      title={tr('서브넷 설정', 'Subnet settings')}
      icon={
        <span className="symbol">
          <Network />
        </span>
      }
      subtitle={tr(
        '공급자 호출과 체험 데이터를 구분합니다.',
        'Separates provider calls from demo data.',
      )}
      onClose={close}
    >
      <div className="sheetBody">
        {!d.probe && !d.offline && !d.configs[19] && (
          <div className="note">
            {tr(
              '이 기기의 체험 기록은 로그인 후 계정 기록과 분리돼요. 필요하면 오피스 설정에서 백업하세요.',
              'Demo records on this device stay separate from your account records after you sign in. Back them up in office settings if needed.',
            )}
            <p>
              <a className="textBtn signIn" href="/signin-with-chatgpt?return_to=%2F">
                {tr('로그인하고 서버 연결', 'Sign in and connect the server')}
              </a>
            </p>
          </div>
        )}
        {d.probe && (
          <div className="note">
            {tr(
              '개인 미리보기에서는 SN19 공개 거래만 실제로 조회할 수 있습니다. 나머지 업무에는 체험 데이터가 사용됩니다.',
              'In the personal preview only SN19 public transactions are looked up for real. Other tasks use demo data.',
            )}
          </div>
        )}
        <div className="seg">
          <button className={!d.live ? 'selected' : ''} onClick={() => d.setLive(false)}>
            {tr('체험 모드', 'Demo mode')}
          </button>
          <button
            className={d.live ? 'selected' : ''}
            disabled={d.offline || !d.configs[19]}
            onClick={() => d.setLive(true)}
          >
            {d.offline ? tr('오프라인 체험판', 'Offline demo') : tr('실시간 모드', 'Live mode')}
          </button>
        </div>
        <p className="hint">
          {d.live
            ? tr(
                '키가 설정된 공급자만 사용하며 응답 실패 시 자동으로 예시를 섞지 않아요.',
                'Only providers with a configured key are used. Failed responses are never filled in with samples.',
              )
            : tr(
                '시뮬레이션 자료와 직무별 예시 응답을 사용합니다. 비용이 발생하지 않아요.',
                'Uses simulated data and sample responses for each role. There is no cost.',
              )}
        </p>
        <div className="connectionSummary">
          <div>
            <small>{tr('서버 설정', 'Server setup')}</small>
            <b>{nets.filter((n) => d.configs[n]).length} / 5</b>
          </div>
          <div>
            <small>{tr('이번 세션 응답', 'Responses this session')}</small>
            <b>{nets.filter((n) => d.calls[n]?.status === '응답 수신').length} / 5</b>
          </div>
          <div>
            <small>{tr('최근 실시간 캠페인', 'Latest live campaign')}</small>
            <b>{latest ? new Set(latest.team).size + ' / 5' : tr('기록 없음', 'No record')}</b>
          </div>
        </div>
        <p className="hint">
          {tr(
            '세션 응답은 서비스별 마지막 요청 기준입니다. 캠페인에는 실제 결과물에 쓰인 서비스만 집계합니다. 과거 공개 거래 검증은 집계에서 제외됩니다.',
            'Session responses reflect the last request to each service. The campaign count includes only services used in the actual result. Past public transaction checks are not counted.',
          )}
        </p>
        {nets.map((n, i) => (
          <div className="netrow" key={n}>
            <div className="split">
              <b>
                SN{n} · {catalog[i][0]}
              </b>
              <span className={'tag ' + (d.configs[n] ? 'mint' : '')}>
                {d.probe && n === 19
                  ? tr('공개 검증 전용', 'Public verification only')
                  : d.configs[n]
                    ? n === 19
                      ? tr('키 불필요', 'No key needed')
                      : tr('설정됨', 'Configured')
                    : tr('미설정', 'Not configured')}
              </span>
            </div>
            <p>{(english() ? catalogEn : catalog)[i][1]}</p>
            <code>{(english() ? catalogEn : catalog)[i][2]}</code>
            <div className="netMeta">
              <span>
                {d.calls[n]
                  ? callLabel(d.calls[n].status) +
                    (d.calls[n].status === '요청 중' ? '' : ' · ' + d.calls[n].ms + ' ms')
                  : tr('이번 세션 호출 없음', 'No calls this session')}
              </span>
              {latest?.team.includes(n) && <span>{tr('캠페인에 사용', 'Used in campaign')}</span>}
            </div>
            {n === 19 && <Verification d={d} english={english()} />}
          </div>
        ))}
        <p className="hint">
          {tr(
            '키는 서버의 비밀 환경 변수로만 설정하세요. ‘설정됨’은 실제 호출 성공을 의미하지 않습니다. 공개 RPC는 별도 키 없이 사용할 수 있어요.',
            'Set keys only as secret environment variables on the server. ‘Configured’ does not mean a call has succeeded. The public RPC works without a key.',
          )}
        </p>
        <details>
          <summary>{tr('처리 범위 및 사용 한도', 'Data handling and usage limits')}</summary>
          <p>
            {tr(
              '프롬프트와 관련 맥락을 Chutes 및 선택한 모델 제공사가 처리하며, 검색어는 선택한 데이터 제공사로 전송합니다. 실거래 검토에는 공개 거래 해시를 보냅니다. 승인본은 따로 저장할 때만 Hippius로 전송합니다.',
              'Prompts and related context are processed by Chutes and the selected model provider, and search terms are sent to the selected data provider. Live transaction reviews send public transaction hashes. Approved copies go to Hippius only when you save them there.',
            )}
          </p>
          <p>
            {tr(
              '실시간 요청은 유료일 수 있어요. 자동 게시, 서명, 송금 기능은 없습니다. AI 내용은 반드시 검토하세요. 총 AI 호출은 하루 최대 250회이며 직원별 한도와 별도로 적용됩니다.',
              'Live requests may be paid. There is no automatic posting, signing or transfer. Always review AI output. AI calls are capped at 250 per day in total, separately from per-teammate limits.',
            )}
          </p>
        </details>
      </div>
      <div className="foot">
        <button className="primary" onClick={close}>
          {tr('확인', 'OK')}
        </button>
      </div>
    </Sheet>
  )
}
