'use client'
import { useState } from 'react'
import { SquareArrowOutUpRight, RotateCw } from 'lucide-react'
import proof from './base-proof.json'
import { Desk, err, Busy, Notice } from './common'
import { units } from './audit'
import type { publicProof } from '../lib/providers'
import { publicCheck } from './ledger'

type Snapshot = Awaited<ReturnType<typeof publicProof>> & { observedAt: string; elapsedMs: number }
export function Verification({ d, english = false }: { d: Desk; english?: boolean }) {
  const [data, update] = useState<Snapshot>(proof),
    [busy, wait] = useState(false),
    [error, warn] = useState('')
  async function check() {
    wait(true)
    warn('')
    try {
      // The standalone demo has no server, so the browser asks the public RPC itself.
      if (d.offline) update(await publicCheck())
      else {
        const r = d.probe
          ? await d.request('probe', { publicCheck: true })
          : await d.request('tools', { net: 19, publicCheck: true })
        update({ ...(r.result as Snapshot), elapsedMs: r.time, observedAt: r.at })
      }
    } catch (e) {
      warn(
        english
          ? 'Live verification did not finish. The result above is unchanged. Please retry with another block.'
          : err(e),
      )
    } finally {
      wait(false)
    }
  }
  const replay = data === proof
  return (
    <details className="verify">
      <summary>{english ? 'SN19 · Public RPC verification' : 'SN19 · 공개 거래 검증 기록'}</summary>
      <p>
        <b>
          {replay
            ? english
              ? 'Saved response'
              : '이전 실호출 기록'
            : english
              ? 'New response'
              : '방금 받은 응답'}
        </b>{' '}
        · Blockmachine · Base {data.chain}
      </p>
      <p>
        {english
          ? 'Independent connectivity check using one public USDC transfer. It is separate from all sample campaigns.'
          : '공개 USDC 전송 한 건의 로그와 영수증을 대조한 결과예요. 행사 지급 판정에는 사용하지 않습니다.'}
      </p>
      <dl>
        {[
          [english ? 'Finalized block' : '확정 블록', data.block.toLocaleString('en-US')],
          [english ? 'Event' : '이벤트', data.logIndex + ' · ' + units(data.observedMicro) + ' USDC'],
          [english ? 'Receipt' : '영수증', data.matched ? (english ? 'Matched' : '대조 일치') : '—'],
          [english ? 'Duplicate input' : '중복 해시 제외', String(data.duplicateInputs)],
          [english ? 'Checked' : '조회 시각', data.observedAt.slice(0, 19).replace('T', ' ') + ' UTC'],
          [english ? 'Elapsed' : '소요 시간', (data.elapsedMs / 1000).toFixed(2) + ' s'],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <a
        className="textBtn signIn"
        href={'https://basescan.org/tx/' + data.hash + '#eventlog'}
        target="_blank"
        rel="noopener noreferrer"
      >
        {data.hash.slice(0, 12) + '…' + data.hash.slice(-10)}　BaseScan{' '}
        <SquareArrowOutUpRight size={14} />
      </a>
      <p>{proof.methods.join(' · ')}</p>
      {(d.offline || d.probe || (d.configs[19] && (d.live || english))) && (
        <>
          {english && (
            <p>Run one live check against the public RPC. No wallet or campaign data is sent.</p>
          )}
          <button disabled={busy} className="soft" onClick={check}>
            {busy ? (
              <Busy text={english ? 'Checking a finalized block' : '확정 블록 조회 중'} />
            ) : (
              <>
                <RotateCw />
                {english ? 'Run live RPC check' : '공개 전송 1건 다시 대조'}
              </>
            )}
          </button>
        </>
      )}
      {english && !d.probe && !d.offline && !d.configs[19] && (
        <a className="textBtn signIn" href="/signin-with-chatgpt?return_to=%2F%3Ftour%3Den">
          Sign in for a live RPC check
        </a>
      )}
      {(d.probe || d.offline) && !english && <p>이 버튼만 실제 공개 RPC를 호출합니다. 개인 자료나 지갑 정보는 보내지 않습니다.</p>}
      <Notice message={error} />
    </details>
  )
}
