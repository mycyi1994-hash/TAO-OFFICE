'use client'
import { useState } from 'react'
import { ClipboardList, ArrowDownToLine } from 'lucide-react'
import type { Run } from './studio'
import { stepsFor, units, idFor, evidenceIndex } from './audit'
import { CopyAction, fileDownload } from './common'
export function Memos({ r }: { r: Run }) {
  const [index, pick] = useState(0)
  const entries = stepsFor(r),
    active = entries[index] || entries[0]
  if (!active) return null
  return (
    <section className="results">
      <div className="split">
        <h4>검토할 문서</h4>
        <CopyAction text={active[1]} />
      </div>
      <div className="flex segments">
        {entries.map(([label], i) => (
          <button
            key={label}
            className={'slim ' + (active[0] === label ? 'selected' : '')}
            onClick={() => pick(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="paper">{active[1]}</div>
      <details className="why" key={active[0]}>
        <summary>이 문서의 근거</summary>
        <p>{active[2]}</p>
        {active[0] === '참가자 공지' && (
          <>
            <p>{r.official}</p>
            {r.ledger.map((l, i) => {
              const linked = r.allocations?.filter(([n]) => n === i + 1) || []
              return linked.length ? (
                <details key={i}>
                  <summary>{l}</summary>
                  {linked.map(([, idx, amount]) => (
                    <p key={idx}>
                      event.{idx} · {units(amount)} USDC
                      <br />
                      {r.logIds[idx]}
                    </p>
                  ))}
                </details>
              ) : (
                <p key={i}>{l}</p>
              )
            })}
          </>
        )}
      </details>
    </section>
  )
}
export function Ledger({
  paid,
  due,
  addrs,
  demo,
}: {
  paid: number[]
  due: number[]
  addrs: string[]
  demo: boolean
}) {
  return (
    <details className="ledgerD">
      <summary>수령 주소별 대조표 · {paid.length}개</summary>
      <div className="split">
        <small>단위 USDC · 명단 순서 기준</small>
        <button
          className="soft slim"
          onClick={() =>
            fileDownload(
              'TAO-reconciliation.csv',
              [
                'recipient,promised,observed,credited',
                ...paid.map((v, i) =>
                  [idFor(i), units(due[i]), units(v), units(Math.min(v, due[i]))].join(','),
                ),
              ].join('\n'),
              'text/csv',
            )
          }
        >
          <ArrowDownToLine />
          CSV
        </button>
      </div>
      <table>
        <thead>
          <tr>
            {['대상', '약속', '확인', '인정', '상태'].map((a) => (
              <th key={a}>{a}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {paid.map((v, i) => (
            <tr key={i}>
              <td>
                {idFor(i)}
                {!demo && <small>{addrs[i]?.slice(-5)}</small>}
              </td>
              <td>{units(due[i])}</td>
              <td>{units(v)}</td>
              <td>{units(Math.min(due[i], v))}</td>
              <td className={v === due[i] ? 'okText' : 'warnText'}>
                {v === due[i] ? '일치' : v > due[i] ? '초과' : '미확인'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}
export function RunPanel({ r, mode }: { r: Run; mode: string }) {
  const list = [...new Set(r.team)]
  return (
    <details>
      <summary>
        실행 기록 · {mode === '합성 시연' ? '합성 데이터' : list.length + '개 서비스 기여'}
      </summary>
      <p>
        {r.key} · {r.at}
      </p>
      <p>
        {mode === '합성 시연'
          ? '합성 사례입니다. 실제 API 호출은 없어요.'
          : list.map((v) => 'SN' + v).join(' · ') + ' ｜ 실제 비용은 제공사 내역과 대조하세요.'}
      </p>
      {r.trace?.map((s, i) => <p key={i}>{s}</p>)}
      <p>공식 기준 · {r.official}</p>
      <p>문의 · {r.notes}</p>
      {r.logIds.length > 0 && (
        <details>
          <summary>지급 근거 ID · {r.logIds.length}건</summary>
          {r.logIds.map((v, i) => {
            const link = r.allocations?.find(([, n]) => n === i)
            return (
              <p key={i}>
                event.{i}{' '}
                {link
                  ? '· ' +
                    (link[0] === 0 ? '명단 밖' : idFor(link[0] - 1)) +
                    ' · ' +
                    units(link[2]) +
                    ' USDC'
                  : ''}
                <br />
                {v}
              </p>
            )
          })}
        </details>
      )}
      <button
        className="soft slim"
        onClick={() =>
          fileDownload(
            'TAO-run-' + r.key + '.json',
            JSON.stringify({ mode, ...r, ...evidenceIndex(r) }, null, 2),
            'application/json',
          )
        }
      >
        <ClipboardList />
        실행 기록 JSON
      </button>
    </details>
  )
}
