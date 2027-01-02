'use client'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import {
  Check,
  Settings2,
  Send,
  UsersRound,
  FileCheck,
  ListChecks,
  ClipboardCheck,
  ArrowRight,
  ChevronDown,
  Bookmark,
  Pencil,
  ArrowUpRight,
  Undo2,
  Plus,
  X,
  FileText,
} from 'lucide-react'
import type { Source } from '../lib/providers'
import { Staff, colors, Msg, Job, uid, date, chatKey } from './studio'
import { Sheet, DD, Field, Busy, Notice, Desk, CopyAction, err } from './common'
import { Portrait } from './room'
import { PixelMeeting } from './floor/meeting'
import { tr, english, modeLabel, whoLabel, showDate } from './lang'
export function Composer({
  send,
  placeholder,
  disabled = false,
  initial = '',
  onDraft,
  label = tr('보내기', 'Send'),
}: {
  send: (q: string) => void
  placeholder: string
  disabled?: boolean
  initial?: string
  onDraft?: (text: string) => void
  label?: string
}) {
  const [q, set] = useState(initial)
  const entry = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = entry.current
    if (!el || CSS.supports('field-sizing', 'content')) return
    el.style.height = 'auto'
    el.style.height = el.scrollHeight + 'px'
  }, [q])
  function go() {
    if (!q.trim() || disabled) return
    send(q.trim())
    set('')
    onDraft?.('')
  }
  return (
    <div className="composer messageInput">
      <textarea
        ref={entry}
        aria-label={placeholder}
        placeholder={placeholder}
        rows={1}
        maxLength={1400}
        value={q}
        onChange={(e) => {
          set(e.target.value)
          onDraft?.(e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229 && !e.shiftKey) {
            e.preventDefault()
            go()
          }
        }}
      />
      {q.length >= 1300 && (
        <small className="lettersLeft" role="status">
          {1400 - q.length}
          {tr('자 남음', ' characters left')}
        </small>
      )}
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
// Structured lines are opt-in. Free text and unrecognised lists stay intact.
function phaseOf(line: string) {
  const match = /^• +(.+?)　(.+)$/.exec(line)
  return match ? { phase: match[1], item: match[2] } : undefined
}
function Answer({ text }: { text: string }) {
  if (!text.includes('• ')) return <>{text}</>
  return (
    <>
      {text.split('\n').map((line, i) => {
        const step = phaseOf(line)
        if (step)
          return (
            <div key={i} className="phase">
              <b>{step.phase}</b>
              <span>{step.item}</span>
            </div>
          )
        return (
          line && (
            <div key={i} className={i === 0 ? 'answerTitle' : 'answerNote'}>
              {line}
            </div>
          )
        )
      })}
    </>
  )
}

function Handoff({
  result,
  people,
  sender,
  submit,
  batch,
}: {
  result: Msg
  people: Staff[]
  sender: Staff
  submit: () => void
  batch: (text: string, id: string, receiver?: string) => void
}) {
  const lines = result.text.split('\n')
  const steps = lines.flatMap((line, i) => (phaseOf(line) ? [i] : []))
  const [excluded, omit] = useState<number[]>([])
  const available = people.filter((person) => person.id !== sender.id)
  const analyst = /온체인 분석 담당자|on-chain analyst/i.test(result.text)
    ? available.find((person) => /온체인|on-?chain/i.test(person.role))
    : undefined
  const [receiver, choose] = useState('')
  const selected = available.find((p) => p.id === receiver) ?? analyst ?? available[0]
  const count = steps.length - excluded.length
  const scope = steps.length > 1 && !!selected
  // A recommendation in the note may name someone else. Pass only the chosen work.
  const picked = scope
    ? [
        ...(steps[0] > 0 ? [lines[0]] : []),
        ...steps.filter((i) => !excluded.includes(i)).map((i) => lines[i]),
      ].join('\n')
    : result.text
  const canDelegate = !!selected && (!scope || count > 0)
  return (
    <>
      <div className="bubble delegationAnswer">
        {scope ? (
          lines.map((line, i) => {
            const row = phaseOf(line)
            if (!row)
              return (
                line && (
                  <div key={i} className={i === 0 ? 'answerTitle' : 'answerNote'}>
                    {i !== 0 && (
                      <b>
                        {sender.name}
                        {tr('의 제안', "'s suggestion")}
                      </b>
                    )}
                    {line}
                  </div>
                )
              )
            const included = !excluded.includes(i)
            return (
              <div key={i}>
                {i === steps[0] && (
                  <div className="scopeHeader">
                    <span aria-live="polite">
                      {tr('선택한 항목', 'Selected')}{' '}
                      <strong>
                        {count} / {steps.length}
                      </strong>
                    </span>
                    <button type="button" onClick={() => omit(excluded.length ? [] : steps)}>
                      {excluded.length ? tr('전체 선택', 'Select all') : tr('전체 해제', 'Clear all')}
                    </button>
                  </div>
                )}
                <label className="phase handoffLine">
                  <input
                    type="checkbox"
                    aria-label={tr(row.phase + ' 위임 항목', 'Delegate item: ' + row.phase)}
                    checked={included}
                    onChange={() => omit(included ? [...excluded, i] : excluded.filter((n) => n !== i))}
                  />
                  <Check aria-hidden="true" />
                  <b>{row.phase}</b>
                  <span>{row.item}</span>
                </label>
              </div>
            )
          })
        ) : (
          <Answer text={result.text} />
        )}
      </div>
      <div className="responseRail">
        <div className="responseTools">
          <CopyAction
            text={result.text}
            label={scope ? tr('전체 복사', 'Copy all') : tr('답변 복사', 'Copy reply')}
          />
          <button onClick={submit}>
            <FileCheck />
            {scope
              ? tr('답변 전체 결재 요청', 'Send full reply for approval')
              : tr('결재 요청', 'Send for approval')}
          </button>
        </div>
        {scope && canDelegate && (
          <details className="pickedPreview">
            <summary>
              <ChevronDown />
              {tr('위임 미리보기', 'Delegation preview')}
            </summary>
            <div>{picked}</div>
            <CopyAction text={picked} label={tr('선택 항목 복사', 'Copy selected')} />
          </details>
        )}
      </div>
      {selected && (
        <div className="handoff">
          <label className="handoffOwner">
            <Portrait p={selected} size={38} />
            <span>
              <small>{tr('위임 담당자', 'Delegate to')}</small>
              <span className="receiverLine">
                <strong>{selected.name}</strong>
                <span>{selected.role}</span>
              </span>
            </span>
            <span className="switchReceiver">
              {tr('변경 ', 'Change ')}
              <ChevronDown aria-hidden="true" />
            </span>
            <select
              aria-label={tr('위임 담당자', 'Delegate to')}
              value={selected.id}
              onChange={(ev) => choose(ev.currentTarget.value)}
            >
              {available.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name} · {person.role}
                </option>
              ))}
            </select>
          </label>
          <button
            className="handoffNext"
            title={tr(selected.name + '에게 전달할 내용 검토', 'Review what goes to ' + selected.name)}
            disabled={!canDelegate}
            onClick={() => batch(picked, sender.id, selected.id)}
          >
            {scope
              ? tr('선택 ' + count + '건 위임', 'Delegate ' + count + ' selected')
              : tr('업무 위임', 'Delegate task')}
            <ArrowRight aria-hidden="true" />
          </button>
        </div>
      )}
      {scope && !count && (
        <p className="handoffTip" role="status">
          {tr('위임할 항목을 한 개 이상 선택하세요.', 'Select at least one item to delegate.')}
        </p>
      )}
      {selected && picked.length > 1400 && (
        <p className="handoffTip">
          {tr(
            '다음 화면에서 앞 1,400자만 업무 요청으로 가져옵니다.',
            'Only the first 1,400 characters carry over to the task request on the next screen.',
          )}
        </p>
      )}
    </>
  )
}
type Excerpt = { selected: (index: number) => boolean; toggle: (index: number) => void; full: boolean }
export function Dialogs({
  msgs,
  roster,
  busy,
  meeting,
  latest,
  excerpt,
}: {
  latest?: ReactNode
  excerpt?: Excerpt
  msgs: Msg[]
  roster: Staff[]
  busy: string
  meeting?: boolean
}) {
  const end = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const asked = msgs.at(-1)?.who === '나'
  // Keep readers in place during long rounds and while adding an excerpt.
  useEffect(() => {
    const viewport = end.current?.closest('.threadBody')
    if (!viewport) return
    const check = () => {
      follow.current = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 30
      viewport.toggleAttribute('data-scrolled', viewport.scrollTop > 5)
    }
    const adjust = () => {
      if (follow.current) viewport.scrollTop = viewport.scrollHeight
      check()
    }
    if (asked) follow.current = true
    adjust()
    viewport.addEventListener('scroll', check)
    const observer = new ResizeObserver(adjust)
    observer.observe(viewport)
    return () => {
      observer.disconnect()
      viewport.removeEventListener('scroll', check)
    }
  }, [msgs.length, busy, asked])
  return (
    <div className="thread" aria-live="polite">
      {msgs.map((m, i) => {
        const p = roster.find((s) => (m.speakerId ? s.id === m.speakerId : s.name === m.who))
        return (
          <div
            className={'chatRow ' + (!p ? 'mine' : '')}
            key={i}
            data-cited={excerpt?.selected(i)}
            id={excerpt ? 'meeting-message-' + i : undefined}
            tabIndex={excerpt ? -1 : undefined}
          >
            {p && <Portrait p={p} size={32} />}
            <div>
              <div className="speaker">
                {whoLabel(m.who)}
                <small>
                  {meeting && p
                    ? p.role +
                      (m.mode.includes('잘림')
                        ? tr(' · 길이 한도로 잘림', ' · cut at the length limit')
                        : '')
                    : modeLabel(m.mode)}
                </small>
                {p && excerpt && (
                  <button
                    type="button"
                    className="saveRemark"
                    disabled={excerpt.full && !excerpt.selected(i)}
                    aria-label={tr(
                      m.who + ' 발언을 메모에 담기',
                      'Save ' + m.who + "'s remark to notes",
                    )}
                    aria-pressed={excerpt.selected(i)}
                    title={
                      excerpt.selected(i)
                        ? tr('메모에서 빼기', 'Remove from notes')
                        : tr('메모에 담기', 'Save to notes')
                    }
                    onClick={() => excerpt.toggle(i)}
                  >
                    <Bookmark aria-hidden="true" />
                    <span>
                      {excerpt.selected(i)
                        ? tr('메모에 담음', 'Saved to notes')
                        : tr('메모에 담기', 'Save to notes')}
                    </span>
                  </button>
                )}
              </div>
              {latest && i === msgs.length - 1 ? (
                latest
              ) : (
                <div className="bubble">
                  <Answer text={m.text} />
                </div>
              )}
              {!!m.proof?.length && (
                <details className="chatTrace">
                  <summary>
                    {tr('응답 근거 · ', 'Reply evidence · ')}
                    {m.proof.length}
                    {tr('건', '')}
                  </summary>
                  {m.proof.map((s, i) => {
                    const url = s.split(' ').at(-1) || ''
                    return (
                      <p key={i}>
                        {/^https:\/\/[^\s]+$/.test(url) ? (
                          <a href={url} rel="noreferrer" target="_blank">
                            {s.slice(0, -url.length)} ↗
                          </a>
                        ) : (
                          modeLabel(s)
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
// Consume the explicit home submission once, even when Strict Mode replays a
// newly opened sheet's effects. A saved draft or a configuration change must
// never cause a request on its own.
function useHomeSubmission(enabled: boolean, start: () => void) {
  const consumed = useRef(false)
  const submit = useEffectEvent(start)
  useEffect(() => {
    if (consumed.current) return
    consumed.current = true
    if (enabled) submit()
  }, [enabled])
}

export function Chat({
  d,
  p,
  busy,
  setBusy,
  submitted,
  inline,
  draft,
  saveDraft,
  delivered,
  close,
  edit,
  report,
  batch,
}: {
  d: Desk
  p: Staff
  busy: boolean
  setBusy: (busy: boolean) => void
  inline?: boolean
  draft: string
  saveDraft: (v: string) => void
  submitted?: string
  delivered: () => void
  close: () => void
  edit: () => void
  report: (j: Job) => void
  batch: (q: string, id: string, receiver?: string) => void
}) {
  const [error, setError] = useState('')
  const key = chatKey(p.id, d.live)
  const hist = d.data.chats[key] || []
  const blocked = d.live && (!d.configs[64] || !p.tools.includes(64))
  const [chosen, net] = useState(0),
    [topic, topicSet] = useState(''),
    [retry, again] = useState('')
  const external = p.tools.filter((n) => n === 13 || n === 22)
  const [sourceBusy, sourceState] = useState('')
  const shortcuts = /기록|비서|records|assistant/i.test(p.role)
    ? [
        tr('회의 기록 양식을 만들어 줘', 'Make a meeting minutes template'),
        tr('다음 회차에 전달할 내용을 정리해 줘', 'Write up the handoff for the next round'),
      ]
    : /온체인|리스크|토큰|on-?chain|risk|token/i.test(p.role)
      ? [
          tr('지급 확인에 필요한 자료를 알려 줘', 'Tell me what is needed to verify a payout'),
          tr('중복 지급을 어떻게 찾을까?', 'How do we find duplicate payouts?'),
        ]
      : /커뮤니티|community/i.test(p.role)
        ? [
            tr('지급 지연 문의 답변을 써 줘', 'Write a reply to questions about late payouts'),
            tr('참여자 문의를 어떻게 분류할까?', 'How should we sort participant questions?'),
          ]
        : [
            tr('새 캠페인에 필요한 준비물을 정리해 줘', 'List what a new campaign needs'),
            tr('이번 주 우선순위를 제안해 줘', "Suggest this week's priorities"),
          ]
  function append(m: Msg) {
    const message = { ...m, at: Date.now() }
    d.update((s) => ({
      ...s,
      chats: { ...s.chats, [key]: [...(s.chats[key] || []), message].slice(-100) },
    }))
  }
  async function send(text: string, retryOnly = false) {
    if (busy || blocked) return
    if (chosen && (!topic.trim() || !d.live || !d.configs[chosen])) {
      setError(
        tr('도구 설정과 공개 검색어를 확인하세요.', 'Check the tool setup and the public search terms.'),
      )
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
        sourceState(tr('SN' + chosen + ' 자료 조회 중', 'Looking up SN' + chosen + ' sources'))
        const r = await d.request('tools', { net: chosen, query: topic.trim() })
        const docs = (r.result as Source[]).slice(0, 8)
        if (!docs.length)
          throw Error(
            tr(
              '검색 결과가 없어 AI 작성을 보류했어요. 검색어를 바꿔 보세요.',
              'No search results, so the AI draft is on hold. Try different search terms.',
            ),
          )
        context =
          tr(
            '공개 자료에서 확인한 사실만 적고, 문장마다 [번호]로 근거를 표시해 주세요.\n',
            'Write only facts confirmed in the public sources, ' +
              'and cite the evidence for each sentence as [number].\n',
          ) + docs.map((s, i) => '[' + (i + 1) + '] ' + s.title + ' ' + s.excerpt).join('\n')
        proof = [
          'SN' + chosen + ' · ' + r.at + ' · ' + r.time + 'ms',
          ...docs.map((s, i) => '[' + (i + 1) + '] ' + s.title + ' ' + s.url),
        ]
        sourceState('')
      }
      const v = await d.talk(p, text, retryOnly ? hist.slice(0, -1) : hist, context)
      append({ who: p.name, speakerId: p.id, ...v, proof: [...proof, ...(v.proof || [])] })
      if (submitted === text) delivered()
    } catch (e) {
      setError(err(e))
      again(text)
    } finally {
      sourceState('')
      setBusy(false)
    }
  }
  useHomeSubmission(!!submitted && !blocked, () => {
    if (submitted) void send(submitted)
  })
  const last = hist.at(-1)
  const submit = () => {
    if (!last || last.who === '나') return
    const j: Job = {
      id: uid(),
      title:
        hist
          .filter((m) => m.who === '나')
          .at(-1)
          ?.text.slice(0, 140) || tr('대화 결과', 'Chat result'),
      date: date(),
      by: p.name,
      stage: '검토 대기',
      body: last.text,
      mode: last.mode,
      ownerId: p.id,
      participants: [p.id],
      proof: [modeLabel(last.mode), ...(last.proof || [])],
    }
    d.push(j)
    report(j)
  }
  return (
    <Sheet
      title={p.name}
      subtitle={
        p.role + ' · ' + (d.live ? tr('실시간 모드', 'Live mode') : tr('체험 모드', 'Demo mode'))
      }
      actions={
        <button
          className="icon"
          aria-label={tr('직원 설정', 'Edit teammate')}
          title={tr('직원 설정', 'Edit teammate')}
          disabled={busy}
          onClick={edit}
        >
          <Settings2 />
        </button>
      }
      side
      inline={inline}
      icon={<Portrait p={p} size={44} />}
      onClose={() => {
        if (!busy) close()
        else
          setError(tr('답변을 받은 뒤 닫을 수 있어요.', 'You can close this after the reply arrives.'))
      }}
    >
      {blocked && (
        <Notice
          message={tr(
            '실시간 대화에는 Chutes 설정과 직원의 SN64 사용 권한이 모두 필요합니다.',
            'Live chat needs both the Chutes setup and SN64 access for this teammate.',
          )}
        />
      )}
      <div className="sheetBody threadBody">
        {hist.length === 0 ? (
          <div className="greet">
            <Portrait p={p} size={76} />
            <h3>
              {tr('안녕하세요, ', 'Hello, I am ')}
              {p.name}
              {tr('입니다.', '.')}
            </h3>
            <p>
              {english() ? 'My area: ' + p.skill + '.' : <>{p.skill} 업무를 맡고 있어요.</>}
              <br />
              {tr('오늘은 무엇부터 시작할까요?', 'Where should we start today?')}
            </p>
            {[tr('역할을 소개해 줘', 'Introduce your role'), ...shortcuts].map((q) => (
              <button className="suggestion" disabled={blocked} key={q} onClick={() => send(q)}>
                {q}
              </button>
            ))}
          </div>
        ) : (
          <Dialogs
            msgs={hist}
            roster={[p]}
            busy={busy ? sourceBusy || tr(p.name + ' 작성 중', p.name + ' is writing') : ''}
            latest={
              last && last.who !== '나' && !busy ? (
                <Handoff
                  key={hist.length}
                  result={last}
                  sender={p}
                  people={d.data.people}
                  batch={batch}
                  submit={submit}
                />
              ) : undefined
            }
          />
        )}
        <Notice message={error} />
        {retry && (
          <button className="soft slim" onClick={() => send(retry, hist.at(-1)?.text === retry)}>
            {tr('다시 요청', 'Try again')}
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
                {tr('대화', 'Chat')}
              </button>
              {external.map((n) => (
                <button
                  key={n}
                  className={chosen === n ? 'selected slim' : 'soft slim'}
                  disabled={busy || !d.configs[n]}
                  onClick={() => net(n)}
                >
                  SN{n} {n === 13 ? 'X' : tr('웹', 'web')}
                  {tr(' 검색', ' search')}
                </button>
              ))}
            </div>
            {!!chosen && (
              <input
                maxLength={110}
                placeholder={tr(
                  '검색 서비스에 보낼 키워드만 입력하세요',
                  'Enter only the keywords to send to the search service',
                )}
                value={topic}
                onChange={(e) => topicSet(e.target.value)}
              />
            )}
          </div>
        )}
        <Composer
          initial={draft}
          onDraft={saveDraft}
          placeholder={tr(p.name + '에게 메시지 보내기', 'Message ' + p.name)}
          send={send}
          disabled={busy || blocked}
        />
        {d.live && (
          <small>
            {tr(
              'Chutes AI 응답 · 민감한 정보는 입력하지 마세요.',
              'Chutes AI replies · Do not enter sensitive information.',
            )}
          </small>
        )}
      </div>
    </Sheet>
  )
}
type FollowUp = { owner: string; text: string; due: string }
const blankFollowUp = { owner: '', text: '', due: '' }
export function Meeting({
  onDraft,
  light,
  d,
  onClose,
  report,
  initial,
  delegate,
  task,
  startDemo,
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
  startDemo: boolean
  assigned?: string
}) {
  const people = d.data.people
  const [selected, pick] = useState(
    task && assigned
      ? [assigned]
      : people
          .filter((p) => p.id !== delegate)
          .sort((a, b) =>
            delegate && /온체인 분석 담당자|on-chain analyst/i.test(initial)
              ? Number(/온체인|on-?chain/i.test(b.role)) - Number(/온체인|on-?chain/i.test(a.role))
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
  const [excerpts, saveExcerpts] = useState<Msg[]>([])
  const [actions, setActions] = useState<FollowUp[]>([])
  const [adding, editAction] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)
  const [removed, rememberRemoval] = useState<{ index: number; step: FollowUp } | null>(null)
  const [entry, writeAction] = useState<FollowUp>(blankFollowUp)
  const [spoken, complete] = useState(0)
  // What stopped, kept as data. The retry always runs with the current notes and roster.
  const [failed, setFailed] = useState<{
    label: string
    resume?: { request: string; msgs: Msg[]; at: number }
  } | null>(null)
  const source =
    !d.live && hist.some((m) => m.mode === '체험 · 예시 보고서')
      ? d.data.jobs.find((j) => j.id === 'example-0' && j.mode === '예시 업무')
      : undefined
  const transcript = !task && topic.trim().length <= 70 ? hist.slice(1) : hist
  const toggleExcerpt = (msg: Msg) =>
    saveExcerpts((items) =>
      items.includes(msg)
        ? items.filter((item) => item !== msg)
        : items.length < 8
          ? [...items, msg]
          : items,
    )
  const hasDraft = adding && !!entry.text.trim()
  const toSave = !hasDraft
    ? actions
    : editing === null
      ? [...actions, entry]
      : actions.map((v, i) => (i === editing ? entry : v))
  const selectionSummary = [
    notes.trim() ? tr('결정 사항', 'Decisions') : '',
    toSave.length ? tr('후속 업무 ' + toSave.length + '건', 'Follow-ups ' + toSave.length) : '',
    excerpts.length ? tr('인용 ' + excerpts.length + '건', 'Quotes ' + excerpts.length) : '',
  ]
    .filter(Boolean)
    .join(' · ')
  function showSource(m: Msg) {
    openNotes(false)
    requestAnimationFrame(() => {
      const el = document.getElementById('meeting-message-' + transcript.indexOf(m))
      el?.focus({ preventScroll: true })
      el?.scrollIntoView({ block: 'nearest' })
    })
  }
  function endAction() {
    editAction(false)
    setEditing(null)
    writeAction(blankFollowUp)
  }
  const noteBody = [
    notes.trim() ? tr('회의 메모\n', 'Meeting notes\n') + notes.trim() : '',
    toSave.length
      ? tr('후속 업무\n', 'Follow-ups\n') +
        toSave
          .map((item) =>
            [roster.find((p) => p.id === item.owner)?.name, item.due.trim(), item.text.trim()]
              .filter(Boolean)
              .join(' · '),
          )
          .join('\n')
      : '',
    excerpts.length
      ? tr('선택한 발언\n', 'Selected remarks\n') +
        excerpts.map((m) => whoLabel(m.who) + ' · ' + m.text).join('\n')
      : '',
  ]
    .filter(Boolean)
    .map((block) => block + '\n\n')
    .join('')
  const limitExcerpts = excerpts.length >= 8
  const organizing = busy === '결과 정리 중'
  const busyText = !english()
    ? busy
    : organizing
      ? 'Summarizing the result'
      : busy.replace(' 의견 작성 중', ' is writing')

  const unavailable = d.live && roster.some((p) => !p.tools.includes(64) || !d.configs[64])
  const [lead, setLead] = useState(assigned ?? '')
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
          tr('다시 배정 · ', 'Reassigned · ') +
            showDate(date()) +
            tr('\n과거 결과 · ', '\nEarlier result · ') +
            parent.body.slice(0, 3600),
        ].slice(-20)
      : [],
    title: parent?.title || (task ? '' : tr('회의 · ', 'Meeting · ')) + topic.trim().slice(0, 160),
    by: roster.map((p) => p.name).join(', '),
    body: msgs
      .map((m) => whoLabel(m.who) + ' · ' + modeLabel(m.mode) + '\n' + m.text)
      .join('\n\n')
      .slice(0, 32000),
    stage,
    proof: msgs
      .filter((m) => m.who !== '나')
      .slice(-28)
      .map((m) => m.who + ' / ' + modeLabel(m.mode) + ' ' + (m.proof?.join(' ') || '')),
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
  // One pass over the roster from `from`. Finished statements are kept when a
  // later speaker fails, and the failed step can be continued without repeating them.
  async function round(q: string, held: Msg[], from: number, restore = '') {
    if (running.current) return
    running.current = true
    complete(from)
    warn('')
    setFailed(null)
    let request = q
    let msgs = held
    let at = from
    try {
      for (; at < roster.length; at++) {
        const p = roster[at]
        setBusy(p.name + ' 의견 작성 중')
        if (next.current) {
          request = next.current
          msgs = [...msgs, { who: '나', text: next.current, mode: '추가 지시' }]
          next.current = ''
          setPending('')
        }
        const context = msgs
          .map((x) => whoLabel(x.who) + ' · ' + x.text)
          .join('\n')
          .slice(-11500)
        const reply = await d.talk(
          p,
          d.live
            ? (task
                ? tr(
                    '요청된 업무를 수행하고 바로 검토할 수 있는 결과물을 작성하세요. ',
                    'Carry out the requested task and write a result that can be reviewed right away. ',
                  )
                : tr(
                    '이전 직원의 내용은 반복하지 말고 자신의 관점에서 3문장 이내로 의견과 다음 행동을 제안하세요. ',
                    'Do not repeat what earlier teammates said. From your own point of view, ' +
                      'give your opinion and a next action in three sentences or fewer. ',
                  )) + request
            : request,
          [],
          context,
        )
        // Only use the scripted Orbit Days scenario while the example is present.
        const orbit =
          !d.live &&
          !task &&
          /Orbit Days/i.test(request) &&
          /지급|누락|paid|payout|payment|missing/i.test(request) &&
          d.data.jobs.some((j) => j.id === 'example-0' && j.mode === '예시 업무')
        const response = orbit
          ? /온체인|on-?chain/i.test(p.role)
            ? tr(
                'A01의 초과분 10 USDC는 A10에 산입하지 않겠습니다. A10의 수령 주소와 전송 기록부터 대조하겠습니다.',
                'I will not count the extra 10 USDC sent to A01 toward A10. ' +
                  "I will start by checking A10's receiving address against the transfer records.",
              )
            : /리서|research/i.test(p.role)
              ? tr(
                  '공고에 명시된 1인당 10 USDC와 참가자 명단을 대조하고, 확인된 주소와 미확인 주소를 구분하겠습니다.',
                  'I will check the participant list against the 10 USDC per person stated in ' +
                    'the announcement, and separate confirmed addresses from unconfirmed ones.',
                )
              : /마케팅|marketing/i.test(p.role)
                ? tr(
                    '전원 지급 완료 공지는 보류하겠습니다. A10 확인 전에는 진행 상황만 알리고, 대조가 끝나는 대로 결과를 안내하겠습니다.',
                    'I will hold the "everyone was paid" notice. Until A10 is confirmed I will share ' +
                      'progress only, and announce the result as soon as the check is done.',
                  )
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
        complete((n) => n + 1)
      }
      if (next.current) {
        // The instruction stays queued until it is answered, so a retry asks it again.
        const extra = next.current
        const asked = [...msgs, { who: '나', text: extra, mode: '추가 지시' }]
        hold(asked)
        setBusy(active.name + ' 의견 작성 중')
        const follow = await d.talk(
          active,
          extra,
          [],
          asked
            .map((m) => whoLabel(m.who) + ' ' + m.text)
            .join('\n')
            .slice(-11000),
        )
        next.current = ''
        setPending('')
        msgs = [
          ...asked,
          {
            who: active.name,
            speakerId: active.id,
            text: follow.text.slice(0, 1200),
            mode: follow.mode,
          },
        ]
        hold(msgs)
      }
    } catch (e) {
      if (restore) onDraft(restore)
      warn(err(e))
      const stalled = roster[at]
      setFailed({
        label:
          roster.length === 1 || !stalled
            ? tr('다시 요청', 'Try again')
            : tr(
                stalled.name + (at ? '부터 이어서 진행' : '부터 다시 진행'),
                (at ? 'Continue from ' : 'Restart from ') + stalled.name,
              ),
        resume: { request, msgs, at },
      })
    } finally {
      running.current = false
      setBusy('')
    }
  }
  async function discuss(q: string) {
    if (!roster.length || running.current || !q.trim()) return
    const fresh = !started
    if (fresh) onDraft('')
    setStarted(true)
    const msgs = [...hist, { who: '나', text: q, mode: hist.length ? '추가 지시' : '안건' }]
    hold(msgs)
    await round(q, msgs, 0, fresh && task ? q : '')
  }
  useHomeSubmission(startDemo && task && !d.live && !!assigned, () => {
    if (roster.length === 1 && active.id === assigned) void discuss(topic)
  })
  function closeMeeting() {
    if (started && !task && noteBody) {
      const j = draft(hist)
      j.body = (noteBody + j.body).slice(0, 32000)
      record(j)
    }
    onClose()
  }
  async function finish(retry = false) {
    if ((error && !retry) || !active || !hist.some((m) => m.who !== '나') || busy) return
    setBusy('결과 정리 중')
    warn('')
    setFailed(null)
    try {
      const pieces = hist.filter((m) => m.who !== '나')
      const summary = task
        ? pieces
            .map(
              (m) =>
                m.who +
                (m.mode.includes('잘림')
                  ? tr(' · 길이 한도로 잘림', ' · cut at the length limit')
                  : '') +
                '\n' +
                m.text,
            )
            .join('\n\n')
        : d.live
          ? (
              await d.talk(
                active,
                tr(
                  '아래 회의에서 합의한 사항과 남은 쟁점, 담당자별 다음 행동을 정확하게 정리해 주세요.',
                  'Summarize accurately what was agreed in the meeting below, the open issues, ' +
                    'and the next action for each owner.',
                ),
                [],
                hist
                  .map((m) => whoLabel(m.who) + ' ' + m.text)
                  .join('\n')
                  .slice(-13200),
              )
            ).text
          : tr('회의 안건　', 'Agenda　') +
            topic +
            '\n\n' +
            pieces
              .map(
                (m) =>
                  m.who +
                  ' · ' +
                  m.text
                    .split('\n')
                    .filter((line) => !/^(「|팀 기준|Team rule)/.test(line))
                    .filter(Boolean)
                    .at(0),
              )
              .join('\n\n') +
            tr('\n\n다음 단계　', '\n\nNext step　') +
            active.name +
            tr(
              ' 담당자가 위 의견을 취합해 대표에게 검토를 요청합니다.',
              ' gathers the views above and asks you to review them.',
            )
      const j = draft(hist, '검토 대기')
      j.body = (
        noteBody +
        summary +
        (task ? '' : tr('\n\n─ 회의 기록 ─\n', '\n\n─ Meeting transcript ─\n') + j.body)
      ).slice(0, 31000)
      record(j)
      report(j)
    } catch (e) {
      warn(err(e))
      setFailed({ label: tr('결과 다시 정리', 'Summarize again') })
    } finally {
      setBusy('')
    }
  }
  const title = task ? tr('업무 배정', 'Assign task') : tr('회의실', 'Meeting room')
  return (
    <Sheet
      wide
      title={started && !task ? tr('팀 회의', 'Team meeting') : title}
      actions={
        started &&
        !task && (
          <span className="sessionMode">
            {d.live ? tr('실시간 SN64', 'Live SN64') : tr('체험 모드', 'Demo mode')}
          </span>
        )
      }
      subtitle={
        started
          ? topic.trim().slice(0, 70)
          : task
            ? tr(
                '담당자와 함께 검토할 팀원을 선택하세요.',
                'Choose the teammates who will review with the owner.',
              )
            : tr(
                '두 명 이상을 선택해 회의를 시작하세요.',
                'Select two or more people to start the meeting.',
              )
      }
      icon={<span className="symbol">{task ? <ListChecks /> : <UsersRound />}</span>}
      onClose={() => {
        if (!busy) closeMeeting()
        else
          warn(
            tr(
              '발언이 끝나면 업무 보드에 저장하고 닫을 수 있어요.',
              'Once the current remark ends, you can save to the task board and close.',
            ),
          )
      }}
    >
      {!started ? (
        <div className="sheetBody briefSplit">
          <section className="briefCompose">
            <Field
              title={
                parent
                  ? tr('수정 지시', 'Revision instructions')
                  : task
                    ? tr('업무 요청', 'Task request')
                    : tr('회의 안건', 'Meeting agenda')
              }
            >
              <textarea
                rows={4}
                placeholder={
                  task
                    ? tr(
                        '조사할 주제나 필요한 결과물을 입력하세요.',
                        'Enter a topic to research or the deliverable you need.',
                      )
                    : tr(
                        '예: 다음 베타 출시를 어떤 방식으로 알릴까요?',
                        'e.g. How should we announce the next beta launch?',
                      )
                }
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                maxLength={1400}
              />
            </Field>
            <div className="briefCount">{topic.length.toLocaleString('ko-KR')} / 1,400</div>
            {!topic && (
              <div className="briefExamples">
                {(task
                  ? [
                      tr('베타 출시 체크리스트 작성', 'Write a beta launch checklist'),
                      tr('파트너 제안서 개요 작성', 'Outline a partner proposal'),
                    ]
                  : [
                      tr(
                        '이벤트 종료 공지와 고객 응대 기준',
                        'Event closing notice and customer reply guidelines',
                      ),
                      tr(
                        '다음 베타의 첫 사용자 확보 방법',
                        'How to win the first users of the next beta',
                      ),
                    ]
                ).map((x) => (
                  <button className="soft slim" key={x} onClick={() => setTopic(x)}>
                    {x}
                  </button>
                ))}
              </div>
            )}
            {roster.length > 0 && (!task || roster.length > 1) && (
              <Field
                title={
                  task
                    ? tr('대표 담당자', 'Lead owner')
                    : tr('회의 진행 및 최종 정리', 'Facilitation and final summary')
                }
              >
                <DD
                  label={task ? tr('대표 담당자', 'Lead owner') : tr('진행자', 'Facilitator')}
                  value={active?.name}
                  options={roster.map((p) => p.name)}
                  onChange={(v) => setLead(roster.find((p) => p.name === v)?.id || '')}
                />
              </Field>
            )}
            {unavailable && (
              <Notice
                message={tr(
                  '선택한 모든 직원에게 SN64 권한과 서버 설정이 필요합니다.',
                  'Every selected teammate needs SN64 access and the server setup.',
                )}
              />
            )}
            {delegate && (
              <p className="hint">
                {people.find((p) => p.id === delegate)?.name}
                {tr(
                  '의 답변을 인계합니다. 새 담당자와 업무 지시를 확인하세요.',
                  "'s reply is handed over. Check the new owner and the task request.",
                )}
              </p>
            )}
            <div className="briefMode">
              {!people.length
                ? tr('오피스에서 먼저 직원을 채용해 주세요.', 'Add a member in the office first.')
                : d.live
                  ? tr(
                      '직원별로 SN64를 호출합니다. 회의록 정리에 1회가 추가됩니다.',
                      'SN64 is called once per teammate. Writing the minutes adds one more call.',
                    )
                  : tr(
                      '체험 모드 · 직무별 예시 응답을 사용합니다.',
                      'Demo mode · Uses sample replies for each role.',
                    )}
            </div>
          </section>
          <section className="briefRecipients">
            <div className="split">
              <h4 aria-level={3}>
                {task ? tr('담당자', 'Owners') : tr('참석자', 'Attendees')} · {roster.length}
                {tr('명', '')}
              </h4>
              <button
                className="textBtn"
                onClick={() => pick(selected.length === people.length ? [] : people.map((p) => p.id))}
              >
                {selected.length === people.length
                  ? tr('전체 해제', 'Clear all')
                  : tr('전체 선택', 'Select all')}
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
                  aria-pressed={selected.includes(p.id)}
                  className={selected.includes(p.id) ? 'picked' : ''}
                >
                  <Portrait p={p} />
                  <div className="grow">
                    <b>
                      {p.name} <span>{p.role}</span>
                    </b>
                    {p.skill && p.skill !== p.role && <small>{p.skill}</small>}
                  </div>
                  {roster.length > 1 && p.id === active?.id && (
                    <span className="briefLead">
                      {task ? tr('대표', 'Lead') : tr('진행', 'Facilitator')}
                    </span>
                  )}
                  <span className="pickBox" aria-hidden>
                    {selected.includes(p.id) && <Check size={15} />}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <>
          <div className={task ? 'sessionTask' : 'sessionRoom'} data-notes={notebook}>
            <div className="sessionThread">
              <div className="meetingStrip">
                {showRoom ? (
                  <span className="meetingLead">
                    {task ? tr('담당', 'Owner') : tr('진행', 'Facilitator')}{' '}
                    <strong>{active?.name}</strong>
                    {!task && (
                      <span className="roundProgress" role="status">
                        {spoken} / {roster.length}
                        {tr('명 발언 완료', ' have spoken')}
                      </span>
                    )}
                  </span>
                ) : (
                  <div className="speakerList">
                    {roster.map((p) => (
                      <button
                        key={p.id}
                        disabled={!!busy || task}
                        title={tr(p.name + ' 진행자 지정', 'Make ' + p.name + ' the facilitator')}
                        aria-pressed={p.id === active?.id}
                        className={d.working.includes(p.id) ? 'speaking' : ''}
                        onClick={() => setLead(p.id)}
                      >
                        <Portrait p={p} size={26} />
                        <span className="speakerName" title={p.name}>
                          {p.name}
                        </span>
                        {d.working.includes(p.id) ? (
                          <small>{tr('작성 중', 'Writing')}</small>
                        ) : !task && p.id === active?.id ? (
                          <small>{tr('진행', 'Facilitator')}</small>
                        ) : null}
                      </button>
                    ))}
                  </div>
                )}
                {!task && (
                  <button
                    className="textBtn showNotes"
                    aria-label={tr('메모', 'Notes')}
                    aria-pressed={notebook}
                    onClick={() => openNotes(!notebook)}
                  >
                    {tr('메모', 'Notes')}
                    {excerpts.length > 0 && ' ' + excerpts.length}
                  </button>
                )}
                <button
                  className="textBtn"
                  aria-pressed={showRoom}
                  onClick={() => toggleRoom(!showRoom)}
                >
                  <UsersRound />
                  {showRoom ? tr('접기', 'Collapse') : tr('픽셀 보기', 'Pixel view')}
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
                  english={english()}
                />
              )}
              <div className="sheetBody threadBody">
                <Dialogs
                  meeting={!task}
                  msgs={transcript}
                  excerpt={
                    task
                      ? undefined
                      : {
                          selected: (i) => excerpts.includes(transcript[i]),
                          toggle: (i) => toggleExcerpt(transcript[i]),
                          full: limitExcerpts || organizing,
                        }
                  }
                  roster={roster}
                  busy={busyText}
                />
                <Notice
                  message={
                    pending ? tr('다음 발언에 반영 · ', 'Applies to the next remark · ') + pending : ''
                  }
                />
              </div>
              {!task && (
                <div className="messageFoot">
                  <Composer
                    placeholder={
                      busy
                        ? tr('발언 중 추가 지시', 'Follow-up while they speak')
                        : tr('추가로 논의할 내용', 'More to discuss')
                    }
                    send={(q) => {
                      if (busy) {
                        next.current = q
                        setPending(q)
                      } else discuss(q)
                    }}
                    disabled={!!pending || organizing || hist.length > 45}
                  />
                </div>
              )}
            </div>
            {!task && (
              <div className="meetingNotebook">
                <header>
                  <h3>{tr('회의 메모', 'Meeting notes')}</h3>
                  {noteBody && (
                    <CopyAction text={noteBody.trim()} label={tr('메모 복사', 'Copy notes')} />
                  )}
                  <button className="textBtn showNotes" onClick={() => openNotes(false)}>
                    {tr('대화로 돌아가기', 'Back to the discussion')}
                  </button>
                </header>
                <label>
                  {tr('결정 사항과 다음 할 일', 'Decisions and next steps')}
                  <textarea
                    aria-label={tr('결정 사항과 다음 할 일', 'Decisions and next steps')}
                    placeholder={tr(
                      '결정 내용과 담당자, 기한을 적어 주세요.',
                      'Write down the decision, the owner and the due date.',
                    )}
                    rows={4}
                    maxLength={1400}
                    value={notes}
                    disabled={organizing}
                    onChange={(ev) => takeNotes(ev.target.value)}
                  />
                </label>
                <div className="noteActions">
                  <div className="noteCaption">
                    <h4 aria-level={3}>
                      {tr('후속 업무 ', 'Follow-ups ')}
                      <span>{toSave.length}</span>
                    </h4>
                    {!adding && actions.length < 10 && (
                      <button
                        type="button"
                        className="newAction"
                        aria-label={tr('후속 업무 추가', 'Add follow-up')}
                        disabled={organizing}
                        onClick={() => {
                          setEditing(null)
                          writeAction({ ...blankFollowUp, owner: active.id })
                          editAction(true)
                        }}
                      >
                        <Plus />
                        {tr('추가', 'Add')}
                      </button>
                    )}
                  </div>
                  <p>
                    {tr(
                      '회의록에만 기록됩니다. 업무 배정은 별도입니다.',
                      'Recorded in the minutes only. Assigning tasks is separate.',
                    )}
                  </p>
                  {actions.map((step, i) => {
                    if (editing === i) return null
                    const owner = roster.find((p) => p.id === step.owner)
                    return (
                      <div className="actionReady" key={i}>
                        {owner && <Portrait p={owner} size={30} />}
                        <div>
                          <b>
                            {owner?.name}
                            <small>{step.due}</small>
                          </b>
                          <span>{step.text}</span>
                        </div>
                        <button
                          type="button"
                          aria-label={tr(step.text + ' 수정', 'Edit ' + step.text)}
                          title={tr('후속 업무 수정', 'Edit follow-up')}
                          disabled={organizing || adding}
                          onClick={() => {
                            setEditing(i)
                            writeAction(step)
                            editAction(true)
                          }}
                        >
                          <Pencil />
                        </button>
                        <button
                          type="button"
                          aria-label={tr(step.text + ' 삭제', 'Delete ' + step.text)}
                          disabled={organizing || adding}
                          onClick={() => {
                            rememberRemoval({ index: i, step })
                            setActions((list) => list.filter((_, j) => j !== i))
                          }}
                        >
                          <X />
                        </button>
                      </div>
                    )
                  })}
                  {removed && !adding && actions.length < 10 && (
                    <button
                      type="button"
                      className="undoAction"
                      onClick={() => {
                        setActions((list) => [
                          ...list.slice(0, removed.index),
                          removed.step,
                          ...list.slice(removed.index),
                        ])
                        rememberRemoval(null)
                      }}
                      disabled={organizing}
                    >
                      <Undo2 />
                      {tr('후속 업무 삭제 취소', 'Undo follow-up deletion')}
                    </button>
                  )}
                  {adding && (
                    <form
                      className="actionDraft"
                      onSubmit={(e) => {
                        e.preventDefault()
                        if (hasDraft) {
                          setActions(toSave)
                          endAction()
                        }
                      }}
                    >
                      <div>
                        <label>
                          {tr('담당자', 'Owner')}
                          <select
                            value={entry.owner}
                            aria-label={tr('후속 담당자', 'Follow-up owner')}
                            disabled={organizing}
                            onChange={(e) => writeAction({ ...entry, owner: e.target.value })}
                          >
                            {roster.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          {tr('기한', 'Due')}
                          <input
                            value={entry.due}
                            aria-label={tr('후속 기한', 'Follow-up due date')}
                            placeholder={tr('목요일 15시', 'Thursday 3 PM')}
                            maxLength={40}
                            disabled={organizing}
                            onChange={(e) => writeAction({ ...entry, due: e.target.value })}
                          />
                        </label>
                      </div>
                      <input
                        value={entry.text}
                        aria-label={tr('후속 업무 내용', 'Follow-up details')}
                        placeholder={tr('할 일을 적으세요', 'Describe what needs to be done')}
                        maxLength={160}
                        disabled={organizing}
                        onChange={(e) => writeAction({ ...entry, text: e.target.value })}
                      />
                      <p>
                        {hasDraft
                          ? tr(
                              '작성 중인 업무도 회의록에 포함됩니다.',
                              'The follow-up you are writing is also included in the minutes.',
                            )
                          : tr(
                              '회의록에 담당자와 기한을 기록합니다.',
                              'The owner and due date are recorded in the minutes.',
                            )}
                      </p>
                      <div className="actionControls">
                        <button type="button" disabled={organizing} onClick={endAction}>
                          {tr('취소', 'Cancel')}
                        </button>
                        <button type="submit" disabled={!hasDraft || organizing}>
                          <Check />
                          {editing !== null
                            ? tr('수정 저장', 'Save changes')
                            : tr('메모에 추가', 'Add to notes')}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
                {excerpts.length > 0 && (
                  <div className="meetingExcerpts">
                    <h4 aria-level={3}>
                      <Bookmark />
                      {tr('선택한 발언 ', 'Selected remarks ')}
                      <span>{excerpts.length}</span>
                    </h4>
                    {excerpts.map((m, i) => (
                      <div key={i} className="actionReady">
                        <div>
                          <b>
                            {whoLabel(m.who)}
                            <button
                              type="button"
                              className="excerptLink"
                              onClick={() => showSource(m)}
                              aria-label={tr(
                                m.who + ' 인용 ' + (i + 1) + ' 원문 보기',
                                'View the source of quote ' + (i + 1) + ' by ' + m.who,
                              )}
                            >
                              {tr('원문 ', 'Source ')}
                              {i + 1}
                              <ArrowUpRight />
                            </button>
                          </b>
                          <span>{m.text}</span>
                        </div>
                        <button
                          type="button"
                          aria-label={tr(
                            m.who + ' 발언을 메모에서 빼기',
                            'Remove ' + m.who + "'s remark from notes",
                          )}
                          disabled={organizing}
                          onClick={() => toggleExcerpt(m)}
                        >
                          <X />
                        </button>
                      </div>
                    ))}
                    {limitExcerpts && (
                      <p>
                        {tr(
                          '한 번에 발언을 8개까지 담을 수 있습니다.',
                          'You can save up to 8 remarks at a time.',
                        )}
                      </p>
                    )}
                  </div>
                )}
                {source && (
                  <details className="reviewSource">
                    <summary>
                      <FileText />
                      {source.title}
                      <ChevronDown />
                    </summary>
                    <p>{source.body}</p>
                  </details>
                )}
                <details className="rollCall">
                  <summary>
                    {tr('참석자 ', 'Attendees ')}
                    {roster.length}
                    {tr('명', '')}
                  </summary>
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
        <div className="recoverRow">
          {failed && (
            <button
              className="soft"
              onClick={() => {
                const step = failed.resume
                if (step) void round(step.request, step.msgs, step.at)
                else void finish(true)
              }}
            >
              {failed.label}
            </button>
          )}
          {failed?.resume && hist.some((m) => m.who !== '나') && (
            <button
              className="soft"
              onClick={() => {
                setFailed(null)
                warn('')
                next.current = ''
                setPending('')
              }}
            >
              {tr('지금까지 내용으로 정리', 'Summarize what we have so far')}
            </button>
          )}
          <button
            className="soft"
            onClick={() => {
              setStarted(false)
              setHist([])
              saveExcerpts([])
              setActions([])
              endAction()
              rememberRemoval(null)
              warn('')
              setFailed(null)
              next.current = ''
              setPending('')
            }}
          >
            {tr('참석자와 요청 다시 확인', 'Review the attendees and request again')}
          </button>
        </div>
      )}
      <div className="foot">
        <span className="grow muted noteProgress">
          {busyText ||
            (started
              ? !task && selectionSummary
              : !topic.trim()
                ? task
                  ? tr('요청을 작성하세요', 'Write a request')
                  : tr('안건을 작성하세요', 'Write an agenda')
                : roster.length < (task ? 1 : 2)
                  ? task
                    ? tr('담당자가 필요합니다', 'An owner is required')
                    : tr('최소 2명이 필요합니다', 'At least 2 people are required')
                  : '')}
        </span>
        <button className="soft" disabled={!!busy} onClick={closeMeeting}>
          {started ? tr('기록 후 닫기', 'Save and close') : tr('취소', 'Cancel')}
        </button>
        {!started ? (
          <button
            className="primary"
            disabled={unavailable || !topic.trim() || roster.length < (task ? 1 : 2)}
            onClick={() => discuss(topic)}
          >
            {task ? tr('업무 시작', 'Start task') : tr('회의 시작', 'Start meeting')}
          </button>
        ) : (
          <button
            className="primary"
            disabled={!!busy || !!error || !hist.some((m) => m.who !== '나')}
            onClick={() => void finish()}
          >
            <ClipboardCheck />
            {task
              ? tr('결재 요청', 'Send for approval')
              : tr('회의록 결재', 'Send minutes for approval')}
          </button>
        )}
      </div>
    </Sheet>
  )
}
