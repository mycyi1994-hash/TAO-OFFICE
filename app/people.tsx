'use client'
import { useEffect, useRef, useState } from 'react'
import { Check, Settings2, Send, UsersRound, FileCheck, ListChecks, ClipboardCheck } from 'lucide-react'
import type { Source } from '../lib/providers'
import { Staff, colors, Msg, Job, uid, date, chatKey } from './studio'
import { Sheet, DD, Field, Busy, Notice, Desk, CopyAction, err } from './common'
import { Portrait } from './room'
import { PixelMeeting } from './floor/meeting'
export function Composer({
  send,
  placeholder,
  disabled = false,
  initial = '',
  label = '보내기',
}: {
  send: (q: string) => void
  placeholder: string
  disabled?: boolean
  initial?: string
  label?: string
}) {
  const [q, set] = useState(initial)
  function go() {
    if (!q.trim() || disabled) return
    send(q.trim())
    set('')
  }
  return (
    <div className="composer">
      <textarea
        aria-label={placeholder}
        placeholder={placeholder}
        rows={2}
        maxLength={1400}
        value={q}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.shiftKey) {
            e.preventDefault()
            go()
          }
        }}
      />
      <button
        className="send"
        title={label}
        aria-label={label}
        disabled={disabled || !q.trim()}
        onClick={go}
      >
        <Send size={18} />
      </button>
    </div>
  )
}
export function Dialogs({
  msgs,
  roster,
  busy,
  meeting,
}: {
  msgs: Msg[]
  roster: Staff[]
  busy: string
  meeting?: boolean
}) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const viewport = end.current?.closest('.threadBody')
    if (!viewport) return
    viewport.scrollTop = viewport.scrollHeight
    const check = () => {
      viewport.toggleAttribute('data-scrolled', viewport.scrollTop > 5)
    }
    check()
    viewport.addEventListener('scroll', check)
    const observer = new ResizeObserver(check)
    observer.observe(viewport)
    return () => {
      observer.disconnect()
      viewport.removeEventListener('scroll', check)
    }
  }, [msgs.length, busy])
  return (
    <div className="thread" aria-live="polite">
      {msgs.map((m, i) => {
        const p = roster.find((s) => (m.speakerId ? s.id === m.speakerId : s.name === m.who))
        return (
          <div className={'chatRow ' + (!p ? 'mine' : '')} key={i}>
            {p && <Portrait p={p} size={32} />}
            <div>
              <div className="speaker">
                {m.who}
                <small>{meeting && p ? p.role : m.mode}</small>
              </div>
              <div className="bubble">
                {m.text.includes('• ')
                  ? m.text.split('\n').map((line, i) => {
                      const [phase, ...what] = line.slice(2).split('　')
                      if (line.startsWith('• ') && what.length)
                        return (
                          <div key={i} className="phase">
                            <b>{phase}</b>
                            <span>{what.join('　')}</span>
                          </div>
                        )
                      return (
                        line && (
                          <div key={i} className={i === 0 ? 'answerTitle' : 'answerNote'}>
                            {line}
                          </div>
                        )
                      )
                    })
                  : m.text}
              </div>
              {!!m.proof?.length && (
                <details className="chatTrace">
                  <summary>응답 근거 · {m.proof.length}건</summary>
                  {m.proof.map((s, i) => {
                    const url = s.split(' ').at(-1) || ''
                    return (
                      <p key={i}>
                        {/^https:\/\/[^\s]+$/.test(url) ? (
                          <a href={url} rel="noreferrer" target="_blank">
                            {s.slice(0, -url.length)} ↗
                          </a>
                        ) : (
                          s
                        )}
                      </p>
                    )
                  })}
                </details>
              )}
            </div>
          </div>
        )
      })}
      {busy && <Busy text={busy} />}
      <div ref={end} />
    </div>
  )
}
export function Chat({
  d,
  p,
  close,
  edit,
  report,
  batch,
}: {
  d: Desk
  p: Staff
  close: () => void
  edit: () => void
  report: (j: Job) => void
  batch: (q: string, id: string) => void
}) {
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const key = chatKey(p.id, d.live)
  const hist = d.data.chats[key] || []
  const blocked = d.live && (!d.configs[64] || !p.tools.includes(64))
  const [chosen, net] = useState(0),
    [topic, topicSet] = useState(''),
    [retry, again] = useState('')
  const external = p.tools.filter((n) => n === 13 || n === 22)
  const [sourceBusy, sourceState] = useState('')
  const shortcuts = /기록|비서/.test(p.role)
    ? ['회의 기록 양식을 만들어 줘', '다음 회차에 전달할 내용을 정리해 줘']
    : /온체인|리스크|토큰/.test(p.role)
      ? ['지급 확인에 필요한 자료를 알려 줘', '중복 지급을 어떻게 찾을까?']
      : /커뮤니티/.test(p.role)
        ? ['지급 지연 문의 답변을 써 줘', '참여자 문의를 어떻게 분류할까?']
        : ['새 캠페인에 필요한 준비물을 정리해 줘', '이번 주 우선순위를 제안해 줘']
  function append(m: Msg) {
    d.update((s) => ({ ...s, chats: { ...s.chats, [key]: [...(s.chats[key] || []), m].slice(-100) } }))
  }
  async function send(text: string, retryOnly = false) {
    if (busy) return
    if (chosen && (!topic.trim() || !d.live || !d.configs[chosen])) {
      setError('도구 설정과 공개 검색어를 확인하세요.')
      again(text)
      return
    }
    setBusy(true)
    setError('')
    again('')
    if (!retryOnly) append({ who: '나', text, mode: chosen ? 'SN' + chosen + ' 검색' : '' })
    try {
      let context = '',
        proof: string[] = []
      if (chosen && d.live) {
        sourceState('SN' + chosen + ' 자료 조회 중')
        const r = await d.request('tools', { net: chosen, query: topic.trim() })
        const docs = (r.result as Source[]).slice(0, 8)
        if (!docs.length) throw Error('검색 결과가 없어 AI 작성을 보류했어요. 검색어를 바꿔 보세요.')
        context =
          '공개 자료에서 확인한 사실만 적고, 문장마다 [번호]로 근거를 표시해 주세요.\n' +
          docs.map((s, i) => '[' + (i + 1) + '] ' + s.title + ' ' + s.excerpt).join('\n')
        proof = [
          'SN' + chosen + ' · ' + r.at + ' · ' + r.time + 'ms',
          ...docs.map((s, i) => '[' + (i + 1) + '] ' + s.title + ' ' + s.url),
        ]
        sourceState('')
      }
      const v = await d.talk(p, text, retryOnly ? hist.slice(0, -1) : hist, context)
      append({ who: p.name, speakerId: p.id, ...v, proof: [...proof, ...(v.proof || [])] })
    } catch (e) {
      setError(err(e))
      again(text)
    } finally {
      sourceState('')
      setBusy(false)
    }
  }
  const last = hist.at(-1)
  const analyst = last?.text.includes('온체인 분석 담당자')
    ? d.data.people.find((a) => a.id !== p.id && /온체인/.test(a.role))
    : undefined
  const submit = () => {
    if (!last || last.who === '나') return
    const j: Job = {
      id: uid(),
      title:
        hist
          .filter((m) => m.who === '나')
          .at(-1)
          ?.text.slice(0, 140) || '대화 결과',
      date: date(),
      by: p.name,
      stage: '검토 대기',
      body: last.text,
      mode: last.mode,
      ownerId: p.id,
      participants: [p.id],
      proof: [last.mode, ...(last.proof || [])],
    }
    d.push(j)
    report(j)
  }
  return (
    <Sheet
      title={p.name}
      subtitle={p.role + ' · ' + (d.live ? '실시간 모드' : '체험 모드')}
      actions={
        <button className="icon" aria-label="직원 설정" title="직원 설정" disabled={busy} onClick={edit}>
          <Settings2 />
        </button>
      }
      side
      icon={<Portrait p={p} size={44} />}
      onClose={() => {
        if (!busy) close()
        else setError('답변을 받은 뒤 닫을 수 있어요.')
      }}
    >
      {blocked && (
        <Notice message="실시간 대화에는 Chutes 설정과 직원의 SN64 사용 권한이 모두 필요합니다." />
      )}
      <div className="sheetBody threadBody">
        {hist.length === 0 ? (
          <div className="greet">
            <Portrait p={p} size={76} />
            <h3>안녕하세요, {p.name}입니다.</h3>
            <p>
              {p.skill} 업무를 맡고 있어요.
              <br />
              오늘은 무엇부터 시작할까요?
            </p>
            {['역할을 소개해 줘', ...shortcuts].map((q) => (
              <button className="suggestion" disabled={blocked} key={q} onClick={() => send(q)}>
                {q}
              </button>
            ))}
          </div>
        ) : (
          <Dialogs msgs={hist} roster={[p]} busy={busy ? sourceBusy || p.name + ' 작성 중' : ''} />
        )}
        {last && last.who !== '나' && (
          <div className="chatActions">
            <CopyAction text={last.text} />
            <button className="soft slim" aria-label="업무 위임" onClick={() => batch(last.text, p.id)}>
              <UsersRound />
              {analyst ? analyst.name + '에게 위임' : '업무 위임'}
            </button>
            <button className="soft slim" onClick={submit}>
              <FileCheck />
              결재 요청
            </button>
          </div>
        )}
        <Notice message={error} />
        {retry && (
          <button className="soft slim" onClick={() => send(retry, hist.at(-1)?.text === retry)}>
            다시 요청
          </button>
        )}
      </div>
      <div className="messageFoot">
        {d.live && external.length > 0 && (
          <div className="selectSource">
            <div className="flex">
              <button
                className={!chosen ? 'selected slim' : 'soft slim'}
                onClick={() => net(0)}
                disabled={busy}
              >
                대화
              </button>
              {external.map((n) => (
                <button
                  key={n}
                  className={chosen === n ? 'selected slim' : 'soft slim'}
                  disabled={busy || !d.configs[n]}
                  onClick={() => net(n)}
                >
                  SN{n} {n === 13 ? 'X' : '웹'} 검색
                </button>
              ))}
            </div>
            {!!chosen && (
              <input
                maxLength={110}
                placeholder="검색 서비스에 보낼 키워드만 입력하세요"
                value={topic}
                onChange={(e) => topicSet(e.target.value)}
              />
            )}
          </div>
        )}
        <Composer placeholder={p.name + '에게 메시지 보내기'} send={send} disabled={busy || blocked} />
        {d.live && <small>Chutes AI 응답 · 민감한 정보는 입력하지 마세요.</small>}
      </div>
    </Sheet>
  )
}
export function Meeting({
  onDraft,
  light,
  d,
  onClose,
  report,
  initial,
  delegate,
  task,
  assigned,
  parent,
}: {
  onDraft: (text: string) => void
  light: number
  parent?: Job
  d: Desk
  onClose: () => void
  report: (j: Job) => void
  initial: string
  delegate: string
  task: boolean
  assigned?: string
}) {
  const people = d.data.people
  const [selected, pick] = useState(
    assigned
      ? [assigned]
      : people
          .filter((p) => p.id !== delegate)
          .sort((a, b) =>
            delegate && initial.includes('온체인 분석 담당자')
              ? Number(/온체인/.test(b.role)) - Number(/온체인/.test(a.role))
              : 0,
          )
          .map((p) => p.id)
          .slice(0, delegate ? 1 : 10),
  )
  const roster = people.filter((p) => selected.includes(p.id))
  const [topic, updateTopic] = useState(initial.slice(0, 1400)),
    [hist, setHist] = useState<Msg[]>([]),
    [error, warn] = useState(''),
    [busy, setBusy] = useState(''),
    [started, setStarted] = useState(false)
  function setTopic(text: string) {
    updateTopic(text)
    onDraft(text)
  }
  const [showRoom, toggleRoom] = useState(false)
  const [notes, takeNotes] = useState('')
  const [notebook, openNotes] = useState(false)
  const noteBody = notes.trim() ? '회의 메모\n' + notes.trim() + '\n\n' : ''
  const unavailable = d.live && roster.some((p) => !p.tools.includes(64) || !d.configs[64])
  const [lead, setLead] = useState('')
  const pid = useRef(parent?.id || uid()),
    running = useRef(false),
    next = useRef(''),
    [pending, setPending] = useState('')
  const active = roster.find((p) => p.id === lead) || roster[0]
  const draft = (msgs: Msg[], stage = '진행 중'): Job => ({
    id: pid.current,
    date: date(),
    participants: roster.map((p) => p.id),
    revision: parent
      ? [
          ...(parent.revision || []),
          '다시 배정 · ' + date() + '\n과거 결과 · ' + parent.body.slice(0, 3600),
        ].slice(-20)
      : [],
    title: parent?.title || (task ? '' : '회의 · ') + topic.trim().slice(0, 160),
    by: roster.map((p) => p.name).join(', '),
    body: msgs
      .map((m) => m.who + ' · ' + m.mode + '\n' + m.text)
      .join('\n\n')
      .slice(0, 32000),
    stage,
    proof: msgs
      .filter((m) => m.who !== '나')
      .slice(-28)
      .map((m) => m.who + ' / ' + m.mode + ' ' + (m.proof?.join(' ') || '')),
    mode: d.live ? '실시간' : '체험',
    ownerId: active?.id,
  })
  function record(j: Job) {
    d.update((db) => ({ ...db, jobs: [j, ...db.jobs.filter((a) => a.id !== j.id)].slice(0, 120) }))
  }
  function hold(msgs: Msg[]) {
    setHist(msgs)
    record(draft(msgs))
  }
  async function discuss(q: string) {
    if (!roster.length || running.current || !q.trim()) return
    if (!started) onDraft('')
    setStarted(true)
    running.current = true
    warn('')
    let request = q
    let msgs = [...hist, { who: '나', text: q, mode: hist.length ? '추가 지시' : '안건' }]
    hold(msgs)
    try {
      for (const p of roster) {
        setBusy(p.name + ' 의견 작성 중')
        if (next.current) {
          request = next.current
          msgs.push({ who: '나', text: next.current, mode: '추가 지시' })
          next.current = ''
          setPending('')
        }
        const context = msgs
          .map((x) => x.who + ' · ' + x.text)
          .join('\n')
          .slice(-11500)
        const reply = await d.talk(
          p,
          d.live
            ? (task
                ? '요청된 업무를 수행하고 바로 검토할 수 있는 결과물을 작성하세요. '
                : '이전 직원의 내용은 반복하지 말고 자신의 관점에서 3문장 이내로 의견과 다음 행동을 제안하세요. ') +
                request
            : request,
          [],
          context,
        )
        // Only use the scripted Orbit Days scenario while the example is present.
        const orbit =
          !d.live &&
          !task &&
          /Orbit Days/i.test(request) &&
          /지급|누락/.test(request) &&
          d.data.jobs.some((j) => j.id === 'example-0' && j.mode === '예시 업무')
        const response = orbit
          ? /온체인/.test(p.role)
            ? 'A01의 초과분 10 USDC는 A10에 산입하지 않겠습니다. A10의 수령 주소와 전송 기록부터 대조하겠습니다.'
            : /리서/.test(p.role)
              ? '공고에 명시된 1인당 10 USDC와 참가자 명단을 대조하고, 확인된 주소와 미확인 주소를 구분하겠습니다.'
              : /마케팅/.test(p.role)
                ? '전원 지급 완료 공지는 보류하겠습니다. A10 확인 전에는 진행 상황만 알리고, 대조가 끝나는 대로 결과를 안내하겠습니다.'
                : reply.text
          : reply.text
        msgs = [
          ...msgs,
          {
            who: p.name,
            speakerId: p.id,
            text: response.slice(0, task ? 5000 : 1100),
            mode: orbit ? '체험 · 예시 보고서' : reply.mode,
            proof: reply.proof,
          },
        ]
        hold(msgs)
      }
      if (next.current) {
        const extra = next.current
        next.current = ''
        setPending('')
        msgs.push({ who: '나', text: extra, mode: '추가 지시' })
        hold(msgs)
        const follow = await d.talk(
          active,
          extra,
          [],
          msgs
            .map((m) => m.who + ' ' + m.text)
            .join('\n')
            .slice(-11000),
        )
        msgs = [...msgs, { who: active.name, text: follow.text.slice(0, 1200), mode: follow.mode }]
        hold(msgs)
      }
    } catch (e) {
      warn(err(e))
    } finally {
      running.current = false
      setBusy('')
    }
  }
  function closeMeeting() {
    if (started && !task && notes.trim()) {
      const j = draft(hist)
      j.body = (noteBody + j.body).slice(0, 32000)
      record(j)
    }
    onClose()
  }
  async function finish() {
    if (error || !active || !hist.some((m) => m.who !== '나') || busy) return
    setBusy('결과 정리 중')
    warn('')
    try {
      const pieces = hist.filter((m) => m.who !== '나')
      const summary = task
        ? pieces.map((m) => m.who + '\n' + m.text).join('\n\n')
        : d.live
          ? (
              await d.talk(
                active,
                '아래 회의에서 합의한 사항과 남은 쟁점, 담당자별 다음 행동을 정확하게 정리해 주세요.',
                [],
                hist
                  .map((m) => m.who + ' ' + m.text)
                  .join('\n')
                  .slice(-13200),
              )
            ).text
          : '회의 안건　' +
            topic +
            '\n\n' +
            pieces
              .map(
                (m) =>
                  m.who +
                  ' · ' +
                  m.text
                    .split('\n')
                    .filter((line) => !line.startsWith('「') && !line.startsWith('팀 기준'))
                    .filter(Boolean)
                    .at(0),
              )
              .join('\n\n') +
            '\n\n다음 단계　' +
            active.name +
            ' 담당자가 위 의견을 취합해 대표에게 검토를 요청합니다.'
      const j = draft(hist, '검토 대기')
      j.body = (noteBody + summary + (task ? '' : '\n\n─ 회의 기록 ─\n' + j.body)).slice(0, 31000)
      record(j)
      report(j)
    } catch (e) {
      warn(err(e))
    } finally {
      setBusy('')
    }
  }
  const title = task ? '업무 배정' : '회의실'
  return (
    <Sheet
      wide
      title={started && !task ? '팀 회의' : title}
      actions={
        started && !task && <span className="sessionMode">{d.live ? '실시간 SN64' : '체험 모드'}</span>
      }
      subtitle={
        started
          ? topic.trim().slice(0, 70)
          : task
            ? '업무를 수행할 직원을 선택하세요.'
            : '참석자를 골라 서로의 의견을 검토하세요.'
      }
      icon={<span className="symbol">{task ? <ListChecks /> : <UsersRound />}</span>}
      onClose={() => {
        if (!busy) closeMeeting()
        else warn('발언이 끝나면 업무 보드에 저장하고 닫을 수 있어요.')
      }}
    >
      {!started ? (
        <div className="sheetBody">
          <Field title={parent ? '수정 지시' : task ? '업무 요청' : '회의 안건'}>
            <textarea
              rows={3}
              placeholder={
                task
                  ? '조사할 주제나 필요한 결과물을 입력하세요.'
                  : '예: 다음 베타 출시를 어떤 방식으로 알릴까요?'
              }
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={1400}
            />
          </Field>
          {!topic && (
            <div className="flex flexWrap">
              {(task
                ? ['베타 출시 체크리스트 작성', '파트너 제안서 개요 작성']
                : ['이벤트 종료 공지와 고객 응대 기준', '다음 베타의 첫 사용자 확보 방법']
              ).map((x) => (
                <button className="soft slim" key={x} onClick={() => setTopic(x)}>
                  {x}
                </button>
              ))}
            </div>
          )}
          <div className="split">
            <h4>
              {task ? '담당자' : '참석자'} · {roster.length}명
            </h4>
            <button
              className="textBtn"
              onClick={() => pick(selected.length === people.length ? [] : people.map((p) => p.id))}
            >
              {selected.length === people.length ? '전체 해제' : '전체 선택'}
            </button>
          </div>
          <div className="participants">
            {people.map((p) => (
              <button
                key={p.id}
                onClick={() =>
                  pick(
                    selected.includes(p.id) ? selected.filter((x) => x !== p.id) : [...selected, p.id],
                  )
                }
                className={selected.includes(p.id) ? 'picked' : ''}
              >
                <Portrait p={p} />
                <div className="grow">
                  <b>{p.name}</b>
                  <small>{p.role}</small>
                </div>
                {selected.includes(p.id) && <Check size={16} />}
              </button>
            ))}
          </div>
          {!task && roster.length > 0 && (
            <Field title="회의 진행 및 최종 정리">
              <DD
                label="진행자"
                value={active?.name}
                options={roster.map((p) => p.name)}
                onChange={(v) => setLead(roster.find((p) => p.name === v)?.id || '')}
              />
            </Field>
          )}
          {unavailable && <Notice message="선택한 모든 직원에게 SN64 권한과 서버 설정이 필요합니다." />}
          {delegate && (
            <p className="hint">
              {people.find((p) => p.id === delegate)?.name}의 답변을 인계합니다. 새 담당자와 업무 지시를
              확인하세요.
            </p>
          )}
          <div className="note">
            {!people.length
              ? '오피스에서 먼저 직원을 채용해 주세요.'
              : d.live
                ? '발언마다 SN64를 호출합니다. 회의 정리에는 요청 1회가 추가돼요.'
                : '체험 모드 · 직무별로 준비된 예시 응답을 사용해요.'}
          </div>
        </div>
      ) : (
        <>
          <div className={task ? 'sessionTask' : 'sessionRoom'} data-notes={notebook}>
            <div className="sessionThread">
              <div className="meetingStrip">
                {showRoom ? (
                  <span className="meetingLead">
                    {task ? '담당' : '진행'} · {active?.name}
                  </span>
                ) : (
                  <div className="speakerList">
                    {roster.map((p) => (
                      <button
                        key={p.id}
                        disabled={!!busy || task}
                        aria-label={p.name + ' 진행자 지정'}
                        aria-pressed={p.id === active?.id}
                        className={d.working.includes(p.id) ? 'speaking' : ''}
                        onClick={() => setLead(p.id)}
                      >
                        <Portrait p={p} size={26} />
                        {p.name}
                        {d.working.includes(p.id) ? (
                          <small>작성 중</small>
                        ) : !task && p.id === active?.id ? (
                          <small>진행</small>
                        ) : null}
                      </button>
                    ))}
                  </div>
                )}
                {!task && (
                  <button
                    className="textBtn showNotes"
                    aria-pressed={notebook}
                    onClick={() => openNotes(!notebook)}
                  >
                    메모
                  </button>
                )}
                <button
                  className="textBtn"
                  aria-pressed={showRoom}
                  onClick={() => toggleRoom(!showRoom)}
                >
                  <UsersRound />
                  {showRoom ? '접기' : '픽셀 보기'}
                </button>
              </div>
              {showRoom && (
                <PixelMeeting
                  team={roster.map((p) => ({
                    id: p.id,
                    name: p.name,
                    role: p.role,
                    seat: p.seat,
                    face: p.portrait ?? p.color,
                    hair: p.hair,
                    color: colors[p.color],
                    busy: d.working.includes(p.id),
                  }))}
                  light={light}
                  selected={active ? [active.id] : []}
                  disabled={!!busy || task}
                  onPick={setLead}
                />
              )}
              <div className="sheetBody threadBody">
                <Dialogs
                  key={String(showRoom)}
                  meeting={!task}
                  msgs={!task && topic.trim().length <= 70 ? hist.slice(1) : hist}
                  roster={roster}
                  busy={busy}
                />
                <Notice message={pending ? '다음 발언에 반영 · ' + pending : ''} />
              </div>
              {!task && (
                <div className="messageFoot">
                  <Composer
                    placeholder={busy ? '발언 중 추가 지시' : '추가로 논의할 내용'}
                    send={(q) => {
                      if (busy) {
                        next.current = q
                        setPending(q)
                      } else discuss(q)
                    }}
                    disabled={!!pending || busy === '결과 정리 중' || hist.length > 45}
                  />
                </div>
              )}
            </div>
            {!task && (
              <div className="meetingNotebook">
                <header>
                  <h3>회의 메모</h3>
                  <button className="textBtn showNotes" onClick={() => openNotes(false)}>
                    대화로 돌아가기
                  </button>
                </header>
                <label>
                  결정 사항과 다음 할 일
                  <textarea
                    aria-label="결정 사항과 다음 할 일"
                    placeholder="결정 내용과 담당자, 기한을 적어 주세요."
                    rows={4}
                    maxLength={1400}
                    value={notes}
                    disabled={busy === '결과 정리 중'}
                    onChange={(ev) => takeNotes(ev.target.value)}
                  />
                </label>
                <p>회의록 첫 부분에 함께 저장됩니다.</p>
                {!d.live &&
                  /Orbit Days/i.test(topic) &&
                  hist.some((m) => m.mode === '체험 · 예시 보고서') && (
                    <div className="sourceNote">
                      <b>검토 자료</b>Orbit Days 캠페인 결과 보고서
                      <small>체험용 자료 · 지급 완료 공지 보류</small>
                    </div>
                  )}
                <details className="rollCall">
                  <summary>참석자 {roster.length}명</summary>
                  {roster.map((person) => (
                    <div key={person.id} className="voiceNote">
                      <b>
                        <Portrait p={person} size={30} />
                        {person.name}
                        <small>{person.role}</small>
                      </b>
                    </div>
                  ))}
                </details>
              </div>
            )}
          </div>
        </>
      )}
      <Notice message={error} />
      {error && !busy && (
        <button
          className="soft"
          onClick={() => {
            setStarted(false)
            setHist([])
            warn('')
            next.current = ''
            setPending('')
          }}
        >
          참석자와 요청 다시 확인
        </button>
      )}
      <div className="foot">
        <span className="grow muted">{busy || ''}</span>
        <button className="soft" disabled={!!busy} onClick={closeMeeting}>
          {started ? '기록 후 닫기' : '취소'}
        </button>
        {!started ? (
          <button
            className="primary"
            disabled={unavailable || !topic.trim() || roster.length < (task ? 1 : 2)}
            onClick={() => discuss(topic)}
          >
            {task ? '업무 시작' : '회의 시작'}
          </button>
        ) : (
          <button
            className="primary"
            disabled={!!busy || !!error || !hist.some((m) => m.who !== '나')}
            onClick={finish}
          >
            <ClipboardCheck />
            {task ? '결재 요청' : '회의록 결재'}
          </button>
        )}
      </div>
    </Sheet>
  )
}
