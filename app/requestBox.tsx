'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowUp, ChevronDown, UsersRound, Workflow } from 'lucide-react'
import { DotFace } from './dotFaces'
import { tr } from './lang'

export type RequestMode = 'chat' | 'task' | 'meeting' | 'team'
type Colleague = { id: string; name: string; role: string; face: number }
type Props = {
  people: Colleague[]
  recipient: string
  onSelect: (id: string) => void
  group?: () => void
  draft: string
  write: (value: string) => void
  send: (text: string, who: string, mode: RequestMode) => void
  add: () => void
  disabled?: boolean
  confirmTask?: boolean
  // Opens in team mode with the cursor in the box, for a starter on the home screen.
  initial?: 'team'
}

export function RequestBox({
  people,
  draft,
  write,
  send,
  add,
  disabled,
  recipient: who,
  onSelect: select,
  group,
  confirmTask,
  initial,
}: Props) {
  const [mode, choose] = useState<'chat' | 'task' | 'team'>(initial ?? 'chat')
  const employee = people.find((p) => p.id === who) ?? people[0]
  const input = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (initial) input.current?.focus()
  }, [initial])
  const max = 1400
  const disabledSubmit = disabled || !draft.trim()
  const action =
    mode === 'task'
      ? confirmTask
        ? tr('배정 확인', 'Confirm assignment')
        : tr('업무 시작', 'Start task')
      : mode === 'team'
        ? confirmTask
          ? tr('진행 확인', 'Confirm run')
          : tr('팀에 맡기기', 'Hand to team')
        : tr('보내기', 'Send')
  const hint =
    mode === 'task'
      ? tr('담당자에게 맡길 일과 원하는 결과를 적어 주세요', 'Describe the task and the result you want')
      : mode === 'team'
        ? tr(
            '팀이 나눠서 처리할 일과 원하는 결과를 적어 주세요',
            'Describe the work for the team and the result you want',
          )
        : tr('메시지를 입력하세요', 'Type a message')
  const submit = () => {
    if (disabledSubmit || !employee) return
    send(draft.trim(), employee.id, mode)
  }
  return (
    <div className="requestArea">
      <h1>
        {!employee
          ? tr('함께 일할 팀원을 추가하세요', 'Add teammates to work with')
          : tr('어떤 일을 맡길까요?', 'What should the team work on?')}
      </h1>
      {!employee ? (
        <button className="makeTeam" onClick={add}>
          <UsersRound />
          {tr('팀 구성하기', 'Set up a team')}
        </button>
      ) : (
        <div className="requestBox">
          <textarea
            rows={2}
            ref={input}
            maxLength={max}
            value={draft}
            placeholder={hint}
            onChange={(ev) => write(ev.target.value)}
            aria-label={tr('요청 내용', 'Request')}
            onKeyDown={(ev) => {
              if (ev.key !== 'Enter' || ev.shiftKey || ev.nativeEvent.isComposing || ev.keyCode === 229)
                return
              if (!ev.ctrlKey && !ev.metaKey && window.matchMedia('(pointer:coarse)').matches) return
              ev.preventDefault()
              if (!ev.repeat) submit()
            }}
          />
          {draft.length >= max - 80 && (
            <small className="inputCounter" data-limit={draft.length === max} role="status">
              {draft.length} / {max}
            </small>
          )}
          <div className="composeFoot">
            <label className="sendTo">
              <span className="oh-face">
                <DotFace face={employee.face} />
              </span>
              <strong>{employee.name}</strong>
              <span className="specialty">{employee.role}</span>
              <ChevronDown />
              <select
                value={employee.id}
                aria-label={tr('요청할 팀원', 'Teammate')}
                onChange={(ev) => {
                  if (ev.target.value === 'group') return group?.()
                  select(ev.target.value)
                  input.current?.focus()
                }}
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.role}
                  </option>
                ))}
                {group && people.length > 1 && (
                  <option value="group">{tr('여러 명에게 배정…', 'Assign to several…')}</option>
                )}
              </select>
            </label>
            <div className="requestModes" role="group" aria-label={tr('요청 방법', 'Request type')}>
              <button
                aria-pressed={mode === 'chat'}
                onClick={() => {
                  choose('chat')
                  input.current?.focus()
                }}
              >
                {tr('대화', 'Chat')}
              </button>
              <button
                aria-pressed={mode === 'task'}
                onClick={() => {
                  choose('task')
                  input.current?.focus()
                }}
              >
                {tr('업무 지시', 'Assign')}
              </button>
              <button
                className="teamMode"
                aria-pressed={mode === 'team'}
                aria-label={tr('팀 업무', 'Team task')}
                title={tr(
                  '총괄이 일을 나누고 팀이 차례로 처리한 뒤 결재함에 올립니다',
                  'The lead splits the work, the team handles it in turn, and it goes to Approvals',
                )}
                onClick={() => {
                  choose('team')
                  input.current?.focus()
                }}
              >
                <Workflow />
                <span>{tr('팀 업무', 'Team task')}</span>
                <small aria-hidden="true">{tr('팀', 'Team')}</small>
              </button>
              {mode === 'task' && group && (
                <button
                  className="manyPeople"
                  aria-label={tr('새 업무', 'New task')}
                  title={tr('여러 명에게 배정', 'Assign to several')}
                  onClick={group}
                >
                  <UsersRound />
                  <span>{tr('공동 배정', 'Co-assign')}</span>
                </button>
              )}
            </div>
            <button
              className="requestSend"
              aria-label={action}
              title={action}
              disabled={disabledSubmit}
              onClick={submit}
            >
              <span>{action}</span>
              <ArrowUp />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
