'use client'
import { useRef, useState } from 'react'
import { ArrowUp, ChevronDown, UsersRound, Workflow } from 'lucide-react'
import { DotFace } from './dotFaces'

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
}: Props) {
  const [mode, choose] = useState<'chat' | 'task' | 'team'>('chat')
  const employee = people.find((p) => p.id === who) ?? people[0]
  const input = useRef<HTMLTextAreaElement>(null)
  const max = 1400
  const disabledSubmit = disabled || !draft.trim()
  const action =
    mode === 'task'
      ? confirmTask
        ? '배정 확인'
        : '업무 시작'
      : mode === 'team'
        ? confirmTask
          ? '진행 확인'
          : '팀에 맡기기'
        : '보내기'
  const hint =
    mode === 'task'
      ? '담당자에게 맡길 일과 원하는 결과를 적어 주세요'
      : mode === 'team'
        ? '팀이 나눠서 처리할 일과 원하는 결과를 적어 주세요'
        : '메시지를 입력하세요'
  const submit = () => {
    if (disabledSubmit || !employee) return
    send(draft.trim(), employee.id, mode)
  }
  return (
    <div className="requestArea">
      <h1>{!employee ? '함께 일할 팀원을 추가하세요' : '어떤 일을 맡길까요?'}</h1>
      {!employee ? (
        <button className="makeTeam" onClick={add}>
          <UsersRound />팀 구성하기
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
            aria-label="요청 내용"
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
                aria-label="요청할 팀원"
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
                {group && people.length > 1 && <option value="group">여러 명에게 배정…</option>}
              </select>
            </label>
            <div className="requestModes" role="group" aria-label="요청 방법">
              <button
                aria-pressed={mode === 'chat'}
                onClick={() => {
                  choose('chat')
                  input.current?.focus()
                }}
              >
                대화
              </button>
              <button
                aria-pressed={mode === 'task'}
                onClick={() => {
                  choose('task')
                  input.current?.focus()
                }}
              >
                업무 지시
              </button>
              <button
                className="teamMode"
                aria-pressed={mode === 'team'}
                aria-label="팀 업무"
                title="총괄이 일을 나누고 팀이 차례로 처리한 뒤 결재함에 올립니다"
                onClick={() => {
                  choose('team')
                  input.current?.focus()
                }}
              >
                <Workflow />
                <span>팀 업무</span>
              </button>
              {mode === 'task' && group && (
                <button
                  className="manyPeople"
                  aria-label="새 업무"
                  title="여러 명에게 배정"
                  onClick={group}
                >
                  <UsersRound />
                  <span>공동 배정</span>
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
