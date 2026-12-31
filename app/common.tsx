'use client'
import { ReactNode, useEffect, useRef, useState } from 'react'
import { X, Check, ChevronDown, LoaderCircle, Copy } from 'lucide-react'
import { exampleOffice } from './examples'
import { officeSchema } from './models'
import { Workspace, team, Staff, Job, Msg, demoReply, today, rulesFor } from './studio'
declare const OFFLINE_DEMO: boolean
export const offline = typeof OFFLINE_DEMO !== 'undefined' && OFFLINE_DEMO
export type ToolState = Record<string, boolean>
export type StateUpdate = (f: (db: Workspace) => Workspace) => void
export type Notify = (text: string) => void
export type Talk = (
  staff: Staff,
  question: string,
  history?: Msg[],
  context?: string,
  publicOnly?: boolean,
) => Promise<{ text: string; mode: string; proof?: string[] }>
export function Sheet({
  children,
  onClose,
  title,
  subtitle,
  wide = false,
  side = false,
  inline = false,
  icon,
  small = false,
  actions,
}: {
  children: ReactNode
  onClose: () => void
  title: string
  subtitle?: string
  wide?: boolean
  side?: boolean
  inline?: boolean
  icon?: ReactNode
  small?: boolean
  actions?: ReactNode
}) {
  const d = useRef<HTMLDialogElement>(null),
    close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const dialog = d.current!
    if (inline) {
      dialog.show()
      const target = dialog.querySelector<HTMLTextAreaElement>('.messageInput textarea:enabled')
      if (target && window.matchMedia('(pointer:fine)').matches) target.focus({ preventScroll: true })
      else dialog.focus({ preventScroll: true })
    } else {
      dialog.showModal()
      close.current?.focus({ preventScroll: true })
    }
    return () => dialog.close()
  }, [inline])
  return (
    <dialog
      aria-label={title}
      data-inline={inline || undefined}
      className={`sheet ${wide ? 'wide' : ''} ${side ? 'side' : ''} ${small ? 'small' : ''}`}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => {
        if (!inline && e.target === e.currentTarget) onClose()
      }}
      ref={d}
    >
      <div className="sheetWrap">
        <div className="sheetHead">
          {icon}
          <div className="grow">
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions}
          <button ref={close} className="icon" aria-label="닫기" onClick={onClose}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Notice({ message }: { message: string }) {
  return message ? (
    <div className="note" role="status">
      {message}
    </div>
  ) : null
}
export function Busy({ text = '처리 중' }: { text?: string }) {
  return (
    <span className="busy">
      <LoaderCircle className="rotating" size={17} />
      {text}
    </span>
  )
}
export function Field({ title, children }: { title: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{title}</span>
      {children}
    </label>
  )
}
export function DD({
  value,
  options,
  onChange,
  label,
}: {
  value: string
  options: string[]
  onChange: (x: string) => void
  label: string
}) {
  return (
    <div className="dd">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((op) => (
          <option key={op} value={op}>
            {op}
          </option>
        ))}
      </select>
      <ChevronDown size={16} />
    </div>
  )
}
export function fileDownload(name: string, data: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([data], { type: type + ';charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
export function CopyAction({ text, label = '복사' }: { text: string; label?: string }) {
  const [copied, set] = useState('')
  return (
    <button
      className="soft slim"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          set('복사됨')
        } catch {
          fileDownload('TAO-Office.txt', text)
          set('파일로 저장됨')
        }
        setTimeout(() => set(''), 2000)
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied || label}
    </button>
  )
}
type ApiResponse = {
  state: {
    probe?: boolean
    local?: boolean
    version: number
    data?: Workspace
    tools?: ToolState
    models?: string[]
  }
  ai: {
    text: string
    time: number
    tokens: number | null
    model: string
    requestId: string
    at: string
    truncated?: boolean
  }
  archive: {
    id: string
    url?: string
    record: { body: string; title: string; rule: string }
    time: number
  }
  probe: ApiResponse['tools']
  tools: {
    time: number
    at: string
    result: unknown
    info: { cost?: number; items?: number; requestId?: string }
  }
}
export async function api<K extends keyof ApiResponse>(
  path: K,
  data?: unknown,
): Promise<ApiResponse[K]> {
  if (offline) {
    if (path === 'state' && !data) return { local: true, version: 0, tools: {} } as ApiResponse[K]
    throw Error('오프라인 체험판에서는 실제 서비스에 연결하지 않아요.')
  }
  const r = await fetch('/api/' + path, {
    method: data ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'X-TAO-Office': '1' },
    cache: 'no-store',
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(56000),
  })
  const d = (await r.json()) as ApiResponse[K] & { error?: string }
  if (!r.ok) throw Error(d.error || '요청을 처리할 수 없습니다.')
  return d
}
export function err(e: unknown) {
  return e instanceof Error ? e.message : '작업에 실패했습니다.'
}
export function useDesk() {
  const localKey = offline ? 'tao-judge-1' : 'tao-local-1'
  const [data, setData] = useState<Workspace>(() => exampleOffice()),
    current = useRef(data)
  const [probe, setProbe] = useState(false)
  const [configs, config] = useState<ToolState>({}),
    [models, setModels] = useState<string[]>([])
  const [sync, setSync] = useState('불러오는 중'),
    [live, setLive] = useState(false)
  const [oldTeam, backup] = useState<Pick<Workspace, 'people' | 'title'> | null>(null)
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  function keepTeam() {
    backup({ people: current.current.people, title: current.current.title })
    if (undoTimer.current) clearTimeout(undoTimer.current)
    undoTimer.current = setTimeout(() => backup(null), 13000)
  }
  const undoTeam = oldTeam
    ? () => {
        update((db) => ({ ...db, ...oldTeam }))
        backup(null)
        notify('이전 직원 구성을 복원했어요.')
      }
    : undefined
  const ver = useRef(0),
    local = useRef(true),
    queue = useRef(Promise.resolve()),
    loaded = useRef(false)
  const [notice, setNote] = useState(''),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [working, setWorking] = useState<string[]>([])
  const notify = (t: string) => {
    setNote(t)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setNote(''), 3300)
  }
  useEffect(() => {
    let alive = true
    api('state')
      .then((x) => {
        if (!alive) return
        local.current = !!x.local
        ver.current = x.version || 0
        config(x.tools || {})
        setProbe(!!x.probe)
        setModels(x.models || [])
        let next = x.data
        if (x.local) {
          try {
            next = JSON.parse(localStorage.getItem(localKey) || 'null')
          } catch {}
        }
        if (!next) next = x.local ? exampleOffice() : team()
        if (next) {
          const parsed = officeSchema.safeParse(next)
          if (!parsed.success) {
            setSync('연결 오류')
            return
          }
          current.current = parsed.data
          setData(parsed.data)
        }
        loaded.current = true
        setSync(x.local ? '이 기기 저장' : '저장됨')
      })
      .catch(() => {
        if (alive) setSync('연결 오류')
      })
    return () => {
      alive = false
    }
  }, [localKey])
  const update: StateUpdate = (f) => {
    if (!loaded.current) {
      notify('데이터 연결을 먼저 확인해 주세요.')
      return
    }
    const d = f(current.current)
    if (!officeSchema.safeParse(d).success) {
      notify('기록 형식을 확인하세요. 이전 상태를 유지했어요.')
      return
    }
    current.current = d
    setData(d)
    if (local.current) {
      try {
        localStorage.setItem(localKey, JSON.stringify(d))
        setSync('이 기기 저장')
      } catch {
        setSync('저장 실패')
      }
      return
    }
    setSync('저장 중')
    queue.current = queue.current.then(async () => {
      if (current.current !== d) return
      try {
        const v = await api('state', { data: d, version: ver.current })
        ver.current = v.version
        if (current.current === d) setSync('저장됨')
      } catch (e) {
        setSync('저장 실패')
        notify(err(e))
      }
    })
  }
  function push(job: Job) {
    update((db) => ({ ...db, jobs: [job, ...db.jobs].slice(0, 120) }))
  }
  // Transient request metadata only. Never infer provider success from a saved office.
  const [calls, setCalls] = useState<Record<number, { status: string; ms: number }>>({})
  async function request<K extends 'ai' | 'tools' | 'archive' | 'probe'>(
    path: K,
    data: Record<string, unknown>,
  ) {
    const n = path === 'ai' ? 64 : path === 'archive' ? 75 : path === 'probe' ? 19 : Number(data.net)
    const started = Date.now()
    function mark(status: string) {
      setCalls((prev) => ({ ...prev, [n]: { status, ms: Date.now() - started } }))
    }
    try {
      mark('요청 중')
      const reply = await api(path, data)
      mark('응답 수신')
      return reply
    } catch (e) {
      mark('요청 실패')
      throw e
    }
  }
  const talk: Talk = async (s, q, hist = [], context = '', publicOnly = false) => {
    const now = current.current,
      rule = rulesFor(now, live).slice(0, 5).join('\n')
    setWorking((a) => [...a, s.id])
    try {
      if (!live) {
        await new Promise((r) => setTimeout(r, 420))
        return { text: demoReply(s, q, rule, hist, now.people, now.jobs), mode: '체험' }
      }
      if (!s.tools.includes(64) || !configs[64]) throw Error('SN64 사용 권한과 키를 확인하세요.')
      if ((now.day === today() ? now.usage[s.id] || 0 : 0) >= s.limit)
        throw Error(s.name + '의 일일 호출 한도에 도달했습니다.')
      update((db) => {
        const u = db.day === today() ? db.usage : {}
        return { ...db, usage: { ...u, [s.id]: (u[s.id] || 0) + 1 }, day: today() }
      })
      const v = await request('ai', {
        staff: publicOnly
          ? {
              ...s,
              memo: '',
              instructions: '',
              name: '에디터',
              skill: '공지 검토',
              role: '문안 편집자',
              voice: '간결한',
            }
          : s,
        query: q,
        history: publicOnly ? [] : hist.slice(-10),
        context: context.slice(0, 13600),
        rule: publicOnly ? '' : rule,
      })
      return {
        text: v.text as string,
        proof: [
          'SN64 · Chutes · ' +
            v.model +
            ' · ' +
            v.at +
            ' · ' +
            v.time +
            'ms · ID ' +
            (v.requestId || '미제공').slice(0, 130) +
            (v.truncated ? ' · 길이 한도에서 중단' : ''),
        ],
        mode:
          'SN64 · ' +
          v.time +
          'ms' +
          (v.tokens ? ' · ' + v.tokens + ' 토큰' : '') +
          (v.truncated ? ' · 길이 한도로 잘림' : ''),
      }
    } finally {
      setWorking((a) => {
        const b = [...a]
        b.splice(b.indexOf(s.id), 1)
        return b
      })
    }
  }
  return {
    offline,
    data,
    configs,
    models,
    sync,
    update,
    push,
    notice,
    notify,
    live,
    setLive,
    talk,
    working,
    calls,
    request,
    probe,
    keepTeam,
    undoTeam,
    discardUndo: () => backup(null),
  }
}
export type Desk = ReturnType<typeof useDesk>
export function ModeTag({ live }: { live: boolean }) {
  return <span className={'tag ' + (live ? 'mint' : '')}>{live ? '실시간' : '체험 모드'}</span>
}
