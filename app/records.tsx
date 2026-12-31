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
import { Sheet, Notice, Field, fileDownload, Desk, err, CopyAction } from './common'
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
    j.mode === '실시간' &&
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
      show('수정할 내용을 작성해 주세요.')
      return
    }
    if (ongoing || !body.trim() || (approve && duplicate)) return
    const revision = [
      ...(j.revision || []),
      (approve ? '승인' : '수정 요청') +
        ' · ' +
        new Date().toLocaleString('ko-KR') +
        (correction ? ' · ' + correction : '') +
        (j.body !== body ? '\n수정 전 · ' + j.body.slice(0, 3100) : ''),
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
      approve ? '승인한 문서를 기록했어요. 외부 전송은 하지 않았어요.' : '수정 요청을 기록했어요.',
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
          proof: [...j.proof.slice(0, 31), 'SN75 · PUT / GET 내용 확인 · ' + a.time + 'ms'],
        })
        show('Hippius에 저장하고 재조회했어요.')
      } else {
        const a = await d.request('archive', { id: j.archive })
        if (a.record.body !== j.body || a.record.title !== j.title) throw Error('문서 버전이 다릅니다.')
        if (a.record.rule) preview(a.record.rule)
        show('원격 승인본과 대조 완료 · ' + a.time + 'ms')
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
      subtitle={j.by + ' · ' + j.date + ' · ' + j.mode}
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
          <span className="tag">{j.stage}</span>
          <div className="flex">
            <CopyAction text={body} />
            <button
              className="soft slim"
              onClick={() =>
                fileDownload('TAO-report.md', exportReport({ ...j, body }), 'text/markdown')
              }
            >
              <Download />
              저장
            </button>
          </div>
        </div>
        {duplicate && !done && (
          <div className="warning">
            먼저 승인된 다른 행사에 같은 로그가 포함돼요. 새로 대조해야 합니다.
          </div>
        )}
        {j.run && !done && (
          <p className="hint">
            검증 수치와 원문은 고정됩니다. 조건이 달라지면 캠페인을 다시 점검하세요.
          </p>
        )}
        {j.locked && (
          <div className="warning">
            지급 조건이 확인되지 않았습니다. 전체 지급 완료 공지는 승인할 수 없어요. 진행 상황만
            기록합니다.
          </div>
        )}
        {j.run && (
          <>
            <Memos r={j.run} />
            <RunPanel r={j.run} mode={j.mode} />
            {referenced?.run && (
              <details>
                <summary>이전 승인본과 비교</summary>
                <p>
                  {referenced.title} · {referenced.date}
                </p>
                <p>이전　{referenced.run.report}</p>
                <p>현재　{j.run.report}</p>
                <p>이전 규칙　{referenced.rule || '없음'}</p>
                <p>이번 인계　{j.run.rule || '없음'}</p>
              </details>
            )}
            <details>
              <summary>전체 결재 원문</summary>
              <div className="paper">{body}</div>
            </details>
          </>
        )}
        {j.run ? null : done || ongoing || j.locked ? (
          <div className="paper">{body}</div>
        ) : (
          <Field title="결과물 · 직접 교정할 수 있어요">
            <textarea rows={10} value={body} maxLength={31000} onChange={(e) => set(e.target.value)} />
          </Field>
        )}
        {j.proof.length > 0 && (
          <details>
            <summary>업무 근거와 호출 기록 · {j.proof.length}</summary>
            <Evidence proof={j.proof} />
          </details>
        )}
        {!!j.revision?.length && (
          <details>
            <summary>변경 이력 · {j.revision.length}</summary>
            <Evidence proof={j.revision} />
          </details>
        )}
        {ongoing ? (
          <p className="note">
            업무가 아직 진행 중입니다. 다시 배정한 뒤 결과를 받아 결재를 요청하세요.
          </p>
        ) : !done ? (
          <>
            <Field title="수정 요청 또는 검토 의견">
              <input
                maxLength={420}
                value={correction}
                onChange={(e) => change(e.target.value)}
                placeholder="어떤 내용을 고쳐야 하나요?"
              />
            </Field>
            <Field title="다음 업무에도 적용할 회사 규칙">
              <input
                maxLength={420}
                placeholder="예: 일정은 UTC와 KST로 함께 적기"
                value={rule}
                onChange={(e) => learn(e.target.value)}
              />
            </Field>
            <p className="hint">
              승인 시 {isLiveJob(j) ? '실시간' : '체험'} 규칙에 반영됩니다. 외부 게시와 송금은 실행하지
              않습니다.
            </p>
          </>
        ) : (
          <>
            <div className="note">{j.rule ? '승인한 기준 · ' + j.rule : '승인된 업무 기록입니다.'}</div>
            {d.configs[75] &&
            d.live &&
            isLiveJob(j) &&
            d.data.people.some((p) => p.tools.includes(75)) ? (
              <div className="note">
                <p>
                  승인본 내용과 규칙을 Hippius 비공개 버킷에 보냅니다. 민감 정보가 없는지 확인하세요.
                </p>
                <button className="soft" onClick={archive} disabled={busy}>
                  <Cloud />
                  {j.archive ? '원격 기록과 규칙 비교' : 'Hippius 저장 및 재조회'}
                </button>
              </div>
            ) : (
              <p className="hint">
                현재 오피스에 저장됩니다. SN75 보관에는 실시간 모드와 기록 담당자 권한이 필요해요.
              </p>
            )}
          </>
        )}
        {done && j.archive && j.run && d.live && d.configs[75] && j.mode === '실시간' && (
          <details>
            <summary>파트너용 열람 링크</summary>
            <p>
              아래 집계와 익명 대조표를 별도 파일로 보관해요. 링크를 아는 사람은 15분간 파일을 받을 수
              있어요. 만료 후에도 이미 받은 복사본은 남습니다. 자동으로 발송하지 않아요.
            </p>
            <div className="paper">{j.run.report + '\n' + j.run.ledger.join('\n')}</div>
            <button className="soft slim" onClick={issueLink} disabled={busy}>
              요약 파일 저장 및 링크 발급
            </button>
            {partner && <CopyAction text={partner} label="15분 링크 복사" />}
          </details>
        )}
        {archivedRule && (
          <div className="note">
            <p>현재 기준 · {d.data.rules[0] || '없음'}</p>
            <p>승인본 · {archivedRule}</p>
            <button
              className="textBtn"
              onClick={() => {
                d.update((db) => ({
                  ...db,
                  rules: [archivedRule, ...db.rules.filter((r) => r !== archivedRule)].slice(0, 30),
                }))
                preview('')
                show('저장한 규칙을 다음 업무에 적용합니다.')
              }}
            >
              회사 규칙으로 복원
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
            파트너용 보고서
          </button>
        )}
        <Notice message={status} />
      </div>
      <div className="foot">
        {done ? (
          <button className="primary" onClick={close}>
            확인
          </button>
        ) : (
          <>
            {!isReport && (
              <button
                className="textBtn"
                disabled={d.live !== isLiveJob(j)}
                title={
                  d.live !== isLiveJob(j)
                    ? '작성 당시의 실행 모드에서만 다시 배정할 수 있습니다.'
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
                다시 배정
              </button>
            )}
            {!ongoing && (
              <>
                <button className="soft" onClick={() => decide(false)}>
                  수정 요청
                </button>
                <button
                  className="primary"
                  disabled={!body.trim() || duplicate}
                  onClick={() => decide(true)}
                >
                  <Check />
                  {j.locked ? '진행 안내 승인' : '승인'}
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
      title={approval ? '결재함' : '업무 보드'}
      subtitle={
        approval
          ? '직원들이 올린 결과물을 확인하고 교정하세요.'
          : '회의와 업무, 캠페인 검토 기록이 모이는 곳이에요.'
      }
      icon={<span className="symbol">{approval ? <ClipboardCheck /> : <FileText />}</span>}
      onClose={close}
    >
      <div className="sheetBody boardList">
        <div className="boardFilters">
          <input
            type="search"
            aria-label="업무 검색"
            placeholder="제목, 담당자, 내용 검색"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          <select aria-label="담당자 필터" value={person} onChange={(e) => selectPerson(e.target.value)}>
            <option value="">모든 담당자</option>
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
              {t} <small aria-hidden>{inStage(t).length}</small>
            </button>
          ))}
        </div>
        {jobs.length ? (
          jobs.map((j) => {
            const crew = peopleFor(j, d.data.people)
            return (
              <button className="job" key={j.id} onClick={() => show(j)}>
                <span className={'tag ' + (j.stage === '승인 완료' ? 'mint' : '')}>{j.stage}</span>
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
                    {j.by} · {j.mode}
                  </small>
                </div>
                <time>{lastEdited(j.date)}</time>
                <ChevronRight size={17} />
              </button>
            )
          })
        ) : d.data.jobs.length ? (
          <div className="greet">
            <h3>조건에 맞는 업무가 없습니다.</h3>
            <button
              className="textBtn"
              onClick={() => {
                choose('전체')
                selectPerson('')
                set('')
              }}
            >
              필터와 검색어 지우기
            </button>
          </div>
        ) : (
          <div className="greet">
            <FileText size={38} />
            <h3>표시할 업무가 없어요.</h3>
            <p>팀에 업무를 맡기거나 필터를 바꿔 보세요.</p>
            <button className="primary" onClick={start}>
              <Plus />
              업무 배정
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
      title="회사 기억"
      icon={
        <span className="symbol">
          <BookMarked />
        </span>
      }
      subtitle="모드별로 최근 규칙 5개를 직원 대화와 업무에 반영합니다."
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
              {real ? '실시간 규칙' : '체험 규칙'}
            </button>
          ))}
        </div>
        {live && (
          <p className="hint">
            실시간 규칙은 AI 요청에 포함됩니다. 기존 버전에서 가져온 규칙은 사용 전 확인하세요.
          </p>
        )}
        <Field title={row < 0 ? '새 회사 규칙' : '규칙 편집'}>
          <textarea
            rows={3}
            value={text}
            maxLength={420}
            onChange={(e) => set(e.target.value)}
            placeholder="예: 공식 자료를 확인할 수 없는 수치는 제외한다."
          />
        </Field>
        <button className="primary" onClick={save} disabled={!text.trim()}>
          <Plus />
          {row < 0 ? '규칙 추가' : '변경 저장'}
        </button>
        {row >= 0 && (
          <button
            className="soft"
            onClick={() => {
              editing(-1)
              set('')
            }}
          >
            취소
          </button>
        )}
        <h4>기억한 규칙 · {rules.length}</h4>
        {rules.map((v, i) => (
          <div className="job" key={i}>
            <span className="grow">{v}</span>
            <button
              className="icon"
              title="편집"
              onClick={() => {
                editing(i)
                set(v)
              }}
            >
              <PencilLine />
            </button>
            <button
              className="icon"
              title="삭제"
              disabled={row !== -1}
              onClick={() => d.update((s) => ({ ...s, [field]: rules.filter((_, j) => j !== i) }))}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        {!rules.length && <div className="note">결재할 때 담당자에게 남긴 규칙도 이곳에 쌓여요.</div>}
      </div>
    </Sheet>
  )
}
export function NetworkPanel({ d, close }: { d: Desk; close: () => void }) {
  const latest = d.data.jobs.find((j) => j.run && j.mode === '실시간')?.run
  return (
    <Sheet
      title="서브넷 설정"
      icon={
        <span className="symbol">
          <Network />
        </span>
      }
      subtitle="공급자 호출과 체험 데이터를 구분합니다."
      onClose={close}
    >
      <div className="sheetBody">
        {!d.probe && !d.offline && !d.configs[19] && (
          <div className="note">
            이 기기의 체험 기록은 로그인 후 계정 기록과 분리돼요. 필요하면 오피스 설정에서 백업하세요.
            <p>
              <a className="textBtn signIn" href="/signin-with-chatgpt?return_to=%2F">
                로그인하고 서버 연결
              </a>
            </p>
          </div>
        )}
        {d.probe && (
          <div className="note">
            개인 미리보기에서는 SN19 공개 거래만 실제로 조회할 수 있습니다. 나머지 업무에는 체험 데이터가
            사용됩니다.
          </div>
        )}
        <div className="seg">
          <button className={!d.live ? 'selected' : ''} onClick={() => d.setLive(false)}>
            체험 모드
          </button>
          <button
            className={d.live ? 'selected' : ''}
            disabled={d.offline || !d.configs[19]}
            onClick={() => d.setLive(true)}
          >
            {d.offline ? '오프라인 체험판' : '실시간 모드'}
          </button>
        </div>
        <p className="hint">
          {d.live
            ? '키가 설정된 공급자만 사용하며 응답 실패 시 자동으로 예시를 섞지 않아요.'
            : '시뮬레이션 자료와 직무별 예시 응답을 사용합니다. 비용이 발생하지 않아요.'}
        </p>
        <div className="connectionSummary">
          <div>
            <small>서버 설정</small>
            <b>{nets.filter((n) => d.configs[n]).length} / 5</b>
          </div>
          <div>
            <small>이번 세션 응답</small>
            <b>{nets.filter((n) => d.calls[n]?.status === '응답 수신').length} / 5</b>
          </div>
          <div>
            <small>최근 실시간 캠페인</small>
            <b>{latest ? new Set(latest.team).size + ' / 5' : '기록 없음'}</b>
          </div>
        </div>
        <p className="hint">
          세션 응답은 서비스별 마지막 요청 기준입니다. 캠페인에는 실제 결과물에 쓰인 서비스만 집계합니다.
          과거 공개 거래 검증은 집계에서 제외됩니다.
        </p>
        {nets.map((n, i) => (
          <div className="netrow" key={n}>
            <div className="split">
              <b>
                SN{n} · {catalog[i][0]}
              </b>
              <span className={'tag ' + (d.configs[n] ? 'mint' : '')}>
                {d.probe && n === 19
                  ? '공개 검증 전용'
                  : d.configs[n]
                    ? n === 19
                      ? '키 불필요'
                      : '설정됨'
                    : '미설정'}
              </span>
            </div>
            <p>{catalog[i][1]}</p>
            <code>{catalog[i][2]}</code>
            <div className="netMeta">
              <span>
                {d.calls[n]
                  ? d.calls[n].status +
                    (d.calls[n].status === '요청 중' ? '' : ' · ' + d.calls[n].ms + ' ms')
                  : '이번 세션 호출 없음'}
              </span>
              {latest?.team.includes(n) && <span>캠페인에 사용</span>}
            </div>
            {n === 19 && <Verification d={d} />}
          </div>
        ))}
        <p className="hint">
          키는 서버의 비밀 환경 변수로만 설정하세요. ‘설정됨’은 실제 호출 성공을 의미하지 않습니다. 공개
          RPC는 별도 키 없이 사용할 수 있어요.
        </p>
        <details>
          <summary>처리 범위 및 사용 한도</summary>
          <p>
            프롬프트와 관련 맥락을 Chutes 및 선택한 모델 제공사가 처리하며, 검색어는 선택한 데이터
            제공사로 전송합니다. 실거래 검토에는 공개 거래 해시를 보냅니다. 승인본은 따로 저장할 때만
            Hippius로 전송합니다.
          </p>
          <p>
            실시간 요청은 유료일 수 있어요. 자동 게시, 서명, 송금 기능은 없습니다. AI 내용은 반드시
            검토하세요. 총 AI 호출은 하루 최대 250회이며 직원별 한도와 별도로 적용됩니다.
          </p>
        </details>
      </div>
      <div className="foot">
        <button className="primary" onClick={close}>
          확인
        </button>
      </div>
    </Sheet>
  )
}
