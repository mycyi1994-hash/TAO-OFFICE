'use client'
import { useState } from 'react'
import { ClipboardList, ArrowDownToLine } from 'lucide-react'
import type { Run } from './studio'
import { stepsFor, units, idFor, evidenceIndex } from './audit'
import { CopyAction, fileDownload } from './common'
import { tr, english } from './lang'
const stepNames: Record<string, string> = {
  '참가자 공지': 'Participant notice',
  '자주 묻는 질문': 'FAQ',
  '파트너 보고서': 'Partner report',
  '다음 회차 인계': 'Next-round handoff',
}
const stepLabel = (label: string) => (english() ? (stepNames[label] ?? label) : label)
export function Memos({ r }: { r: Run }) {
  const [index, pick] = useState(0)
  const entries = stepsFor(r),
    active = entries[index] || entries[0]
  if (!active) return null
  return (
    <section className="results">
      <div className="split">
        <h4 aria-level={3}>{tr('검토할 문서', 'Documents to review')}</h4>
        <CopyAction text={active[1]} />
      </div>
      <div className="flex segments">
        {entries.map(([label], i) => (
          <button
            key={label}
            className={'slim ' + (active[0] === label ? 'selected' : '')}
            onClick={() => pick(i)}
          >
            {stepLabel(label)}
          </button>
        ))}
      </div>
      <div className="paper">{active[1]}</div>
      <details className="why" key={active[0]}>
        <summary>{tr('이 문서의 근거', 'Evidence for this document')}</summary>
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
      <summary>
        {tr('수령 주소별 대조표 · ', 'Reconciliation by recipient address · ')}
        {paid.length}
        {tr('개', '')}
      </summary>
      <div className="split">
        <small>{tr('단위 USDC · 명단 순서 기준', 'Amounts in USDC · in roster order')}</small>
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
            {[
              ['대상', 'Recipient'],
              ['약속', 'Promised'],
              ['확인', 'Observed'],
              ['인정', 'Credited'],
              ['상태', 'Status'],
            ].map(([a, en]) => (
              <th key={a}>{tr(a, en)}</th>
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
                {v === due[i]
                  ? tr('일치', 'Matched')
                  : v > due[i]
                    ? tr('초과', 'Over')
                    : tr('미확인', 'Unconfirmed')}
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
        {tr('실행 기록 · ', 'Run record · ')}
        {mode === '합성 시연'
          ? tr('합성 데이터', 'Synthetic data')
          : tr(
              list.length + '개 서비스 기여',
              list.length + (list.length === 1 ? ' service contributed' : ' services contributed'),
            )}
      </summary>
      <p>
        {r.key} · {r.at}
      </p>
      <p>
        {mode === '합성 시연'
          ? tr(
              '합성 사례입니다. 실제 API 호출은 없어요.',
              'This is a synthetic case. No real API calls were made.',
            )
          : mode === '온체인 대조'
            ? 'SN19' +
              tr(
                ' ｜ 키 없는 공개 RPC로 읽은 실제 체인 기록입니다.',
                ' | Real chain records, read through the public RPC without a key.',
              )
            : list.map((v) => 'SN' + v).join(' · ') +
              tr(
                ' ｜ 실제 비용은 제공사 내역과 대조하세요.',
                ' | Check actual costs against each provider statement.',
              )}
      </p>
      {r.trace?.map((s, i) => <p key={i}>{s}</p>)}
      <p>
        {tr('공식 기준 · ', 'Official terms · ')}
        {r.official}
      </p>
      <p>
        {tr('문의 · ', 'Questions · ')}
        {r.notes}
      </p>
      {r.logIds.length > 0 && (
        <details>
          <summary>
            {tr('지급 근거 ID · ', 'Payout evidence IDs · ')}
            {r.logIds.length}
            {tr('건', '')}
          </summary>
          {r.logIds.map((v, i) => {
            const link = r.allocations?.find(([, n]) => n === i)
            return (
              <p key={i}>
                event.{i}{' '}
                {link
                  ? '· ' +
                    (link[0] === 0 ? tr('명단 밖', 'Off roster') : idFor(link[0] - 1)) +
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
        {tr('실행 기록 JSON', 'Run record JSON')}
      </button>
    </details>
  )
}
