'use client'
import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { Armchair, Check, Maximize, Minus, Plus, Move } from 'lucide-react'
import { scenery, workstation, W, H, seatLocations, starField, renderMeeting, loungePet } from './art'
import { drawHead } from './floor/pixels'
import { Staff, colors } from './studio'
import { tr } from './lang'

export function PixelPortrait({ p, size = 38 }: { p: Staff; size?: number }) {
  const el = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = el.current?.getContext('2d')
    if (c) drawHead(c, { face: p.portrait ?? p.color, color: colors[p.color], hair: p.hair })
  }, [p.portrait, p.color, p.hair])
  return (
    <span
      className="portrait"
      style={{
        width: size,
        height: size,
        background: colors[p.color] + '25',
        borderColor: colors[p.color] + '46',
      }}
    >
      <canvas ref={el} width="56" height="56" aria-hidden="true" />
    </span>
  )
}
import { DotFace } from './dotFaces'
export function Portrait({ p, size = 38 }: { p: Staff; size?: number }) {
  const k = p.portrait ?? p.color
  return (
    <span className="portrait face" aria-hidden style={{ width: size, height: size }}>
      <DotFace face={k} />
    </span>
  )
}
export function Sky({ lighting = 0 }: { lighting?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current!
    const c = el.getContext('2d')!
    const draw = () => {
      el.width = Math.max(1, Math.round(el.clientWidth / 2))
      el.height = Math.max(1, Math.round(el.clientHeight / 2))
      starField(c, el.width, el.height, lighting)
    }
    const observer = new ResizeObserver(draw)
    observer.observe(el)
    draw()
    return () => observer.disconnect()
  }, [lighting])
  return <canvas className="sky" aria-hidden ref={canvas} />
}
type Props = {
  people: Staff[]
  working: string[]
  meet?: boolean
  open: (p: Staff) => void
  move: (a: number, b: number) => void
  hire: () => void
  quiet?: boolean
  lighting?: number
}
export function Room({ people, working, meet, open, move, hire, quiet, lighting = 0 }: Props) {
  const bg = useRef<HTMLCanvasElement>(null),
    front = useRef<HTMLCanvasElement>(null),
    parent = useRef<HTMLDivElement>(null)
  const [edit, setEdit] = useState(false),
    [target, setTarget] = useState(-1),
    [zoom, setZoom] = useState(1),
    [pan, setPan] = useState([0, 0]),
    [dim, setDim] = useState([950, 615])
  const drag = useRef<number[]>([])
  const maxSeat = Math.max(0, ...people.map((p) => p.seat)) + 1
  const centers = useMemo(
    () =>
      meet
        ? people.map((_, i) => {
            const top = Math.ceil(people.length / 2),
              row = i >= top ? 1 : 0
            const index = i - (row ? top : 0),
              count = row ? people.length - top : top
            const offset = (index - (count - 1) / 2) * Math.min(70, 200 / Math.max(1, count - 1))
            return [260 + offset, row ? 229 : 164] as [number, number]
          })
        : seatLocations(maxSeat),
    [maxSeat, meet, people],
  )
  const pos = useCallback(
    (s: Staff) => (meet ? centers[people.indexOf(s)] : centers[s.seat]),
    [centers, people, meet],
  )
  const [w, h] = dim
  const factor = Math.min((w / W) * (w < 600 ? 1.09 : 1), (h / H) * 1.02)
  const scale = meet ? Math.min(w / 284, h / 151) : factor * zoom
  const crowded = maxSeat >= 8
  useEffect(() => {
    const elem = parent.current!
    const obs = new ResizeObserver(() => setDim([elem.clientWidth, elem.clientHeight]))
    obs.observe(elem)
    return () => obs.disconnect()
  }, [])
  useEffect(() => {
    const ctx = bg.current?.getContext('2d')
    if (ctx) scenery(ctx, crowded, lighting)
  }, [crowded, lighting])
  useEffect(() => {
    let t = 0
    const c = front.current!.getContext('2d')!
    const draw = () => {
      c.clearRect(0, 0, W, H)
      const sorted = [...people].sort((a, b) => pos(a)[1] - pos(b)[1])
      if (meet) renderMeeting(c)
      else loungePet(c, t, crowded)
      sorted.forEach((p) => {
        const [x, y] = pos(p)
        c.save()
        c.translate(x, y)
        if (crowded && !meet) c.scale(0.9, 0.9)
        if (meet && x > 260) c.scale(-1, 1)
        workstation(c, p, 0, 0, t, working.includes(p.id), !!meet)
        c.restore()
      })
      t++
    }
    draw()
    if (quiet || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => {
      if (!document.hidden) draw()
    }, 260)
    return () => clearInterval(timer)
  }, [people, working, meet, quiet, pos, crowded])
  function reset() {
    setPan([0, 0])
    setZoom(1)
  }
  function adjust(a: number) {
    const n = Math.max(0.75, Math.min(2.35, zoom + a))
    setZoom(n)
    if (n <= 1) setPan([0, 0])
  }
  return (
    <div
      className={`room ${meet ? 'meetingStage' : ''} ${crowded ? 'fullRoom' : ''} ${w < 600 && zoom < 1.3 ? 'tightRoom' : ''}`}
      ref={parent}
    >
      <div
        className="viewport"
        style={{
          cursor: zoom > 1 ? 'grab' : 'default',
          touchAction: zoom > 1 ? 'none' : 'manipulation',
        }}
        onPointerDown={(e) => {
          if (zoom <= 1 || (e.target as HTMLElement).closest('button')) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = [e.clientX - pan[0], e.clientY - pan[1]]
        }}
        onPointerMove={(e) => {
          if (!drag.current.length) return
          const bound = (n: number, m: number) => Math.min(m, Math.max(-m, n))
          setPan([
            bound(e.clientX - drag.current[0], w * 0.5),
            bound(e.clientY - drag.current[1], h * 0.58),
          ])
        }}
        onLostPointerCapture={() => (drag.current = [])}
        onPointerUp={() => (drag.current = [])}
      >
        <div
          className="board"
          style={{
            width: W * scale,
            height: H * scale,
            left: 'calc(50% + ' + pan[0] + 'px)',
            top: 'calc(50% + ' + (pan[1] - (meet ? 10 * scale : 0)) + 'px)',
          }}
        >
          <canvas
            className={meet ? 'conferenceBackdrop' : ''}
            ref={bg}
            width={W}
            height={H}
            aria-label={tr('노을이 보이는 픽셀 오피스', 'Pixel office with a sunset view')}
          />
          <canvas ref={front} width={W} height={H} aria-hidden />
          {people.map((p) => {
            const [x, y] = pos(p),
              busy = working.includes(p.id)
            return (
              <button
                key={p.id}
                className={`station ${target === p.seat ? 'focused' : ''} ${busy ? 'doing' : ''}`}
                aria-label={
                  meet
                    ? tr(p.name + ' 진행자 선택', 'Choose ' + p.name + ' as facilitator')
                    : edit
                      ? tr(p.name + ' 자리 선택', 'Select the seat of ' + p.name)
                      : tr(p.name + ' 대화', 'Chat with ' + p.name)
                }
                title={p.name + ' · ' + p.role}
                style={{
                  left: (x / W) * 100 + '%',
                  top: (y / H) * 100 + '%',
                  height: Math.max(meet || crowded ? 29 : 37, scale * (meet ? 32 : 42)),
                  width: Math.max(crowded ? 37 : 44, scale * 39),
                }}
                onClick={() => {
                  if (!edit) {
                    open(p)
                    return
                  }
                  if (target === -1) setTarget(p.seat)
                  else {
                    if (target !== p.seat) move(target, p.seat)
                    setTarget(-1)
                  }
                }}
              >
                <span className={'nameplate ' + (meet && y > 190 ? 'nearPlate' : '')}>
                  {busy ? <span className="blink" /> : <i />}
                  <span className="tagName">{p.name}</span>
                  {busy && <em>···</em>}
                </span>
                <span className="underfoot" />
              </button>
            )
          })}
          {!people.length && (
            <button className="primary emptyHire" onClick={hire}>
              <Plus size={18} /> {tr('첫 직원 채용', 'Add first member')}
            </button>
          )}
        </div>
      </div>
      {!meet && (
        <>
          <div className="roomtools">
            <button
              className={edit ? 'toolOn' : ''}
              title={tr('직원 자리 교환', 'Swap teammate seats')}
              onClick={() => {
                setEdit(!edit)
                setTarget(-1)
              }}
            >
              {edit ? <Check /> : <Armchair />}
              <span>{edit ? tr('배치 완료', 'Done arranging') : tr('자리 배치', 'Arrange seats')}</span>
            </button>
            <div className="zoom">
              <button
                title={tr('축소', 'Zoom out')}
                aria-label={tr('축소', 'Zoom out')}
                disabled={zoom <= 0.75}
                onClick={() => adjust(-0.25)}
              >
                <Minus />
              </button>
              <button className="percent" title={tr('기본 크기', 'Default size')} onClick={reset}>
                {Math.round(zoom * 100)}%
              </button>
              <button
                title={tr('확대', 'Zoom in')}
                aria-label={tr('확대', 'Zoom in')}
                disabled={zoom >= 2.35}
                onClick={() => adjust(0.25)}
              >
                <Plus />
              </button>
              <button
                title={tr('화면에 맞추기', 'Fit to screen')}
                aria-label={tr('화면에 맞추기', 'Fit to screen')}
                onClick={reset}
              >
                <Maximize />
              </button>
            </div>
          </div>
          {edit && (
            <div className="moveHint">
              <Move size={16} />
              {people.length < 2
                ? tr(
                    '직원을 두 명 이상 채용하면 자리를 교환할 수 있어요.',
                    'Add at least two members to swap seats.',
                  )
                : target < 0
                  ? tr('이동할 직원을 선택하세요', 'Select a teammate to move')
                  : tr('자리를 바꿀 상대를 선택하세요', 'Select who to swap seats with')}
            </div>
          )}
        </>
      )}
    </div>
  )
}
