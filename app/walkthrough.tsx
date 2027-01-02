'use client'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, FlaskConical, TriangleAlert } from 'lucide-react'
import { type Job, team, uid, remember, nets, reconcile, date } from './studio'
import { actionSet, sample, sampleAddrs, units, summaryLine, publicTime, gate } from './audit'
import { Verification } from './verification'
import { Sheet, Desk } from './common'
import { Portrait } from './room'

const roles = [
  [
    'Mint',
    'Community',
    'Group repeated questions into a FAQ.',
    'People are asking where to check their reward.',
  ],
  [
    'Leo',
    'Research',
    'Read the terms on the official site.',
    'Ten addresses should each receive 10 USDC.',
  ],
  [
    'Noah',
    'Payments',
    'Match finalized USDC transfers by recipient.',
    'The sum alone cannot establish a match.',
  ],
  [
    'Luna',
    'Editor',
    'Prepare an announcement and partner report.',
    'The code sets the figures and the decision.',
  ],
  [
    'Rosie',
    'Records',
    'Bring the last approved rule into the next run.',
    'Time zones can carry over to future notices.',
  ],
]
const knobs = [
  'FAQ unavailable.',
  'Terms unconfirmed.',
  'Payments unverified.',
  'Notice unavailable.',
  'No rule handoff.',
]
const fixtures = ['Double payment', 'Exact match', 'Repeated receipt', 'Pending', 'Unknown address']
const calendar = 'Include both UTC and KST in every notice.'
export function Walkthrough({ d, close }: { d: Desk; close: () => void }) {
  const [step, go] = useState(0),
    [idx, choose] = useState(0),
    [active, select] = useState<number[]>([...nets]),
    [learn, check] = useState(true)
  const [at, setAt] = useState(() => new Date().toISOString()),
    [rule, setRule] = useState('')
  const [source, show] = useState(0)
  const [saved, ack] = useState(false)
  const crew = team().people
  const result = reconcile(sampleAddrs, 10_000_000, sample(idx))
  const use = actionSet(active)
  const match = gate({
    math: result.eligible,
    exceptions: idx === 3 ? 1 : 0,
    chain: use.pay,
    official: use.conditions,
    conflict: false,
  })
  const allowed = use.pay && use.conditions
  const notice = summaryLine(match, 10, result.covered, allowed).en
  const headline = !allowed
    ? 'Missing evidence'
    : match
      ? 'All ten amounts match'
      : 'Hold the all-paid announcement'
  const note = allowed
    ? [
        'A01 received twice the expected amount. A10 has no matching transfer.',
        'Each address received precisely 10 USDC.',
        'Two receipts point to the same event. Only nine unique transfers remain.',
        'A10 has no finalized transfer yet.',
        'A11 received funds outside the roster. A10 has no matching transfer.',
      ][idx]
    : 'Restore the terms and on-chain checks to continue.'
  const info = use.faq
    ? 'Where do I check? Look for USDC transfers on Base in the wallet you entered with.'
    : ''
  const available = use.memory && learn
  const title = [
    'Meet your campaign team',
    'Can we announce that everyone was paid?',
    'Review the draft',
    'Next campaign',
  ][step]
  const stage = use.notice && match ? 'Matched' : 'Hold'
  const jump = (n: number) => {
    go(n)
    show(0)
  }
  function approve() {
    if (saved || !use.notice) return
    const j: Job = {
      id: uid(),
      title: 'Orbit Days · ' + stage,
      date: date(),
      by: 'TAO Office',
      stage: '승인 완료',
      mode: '합성 시연',
      body: ['Synthetic data · Orbit Days', headline, notice, info, note].filter(Boolean).join('\n\n'),
      locked: !match,
      proof: active.map((n) => 'SN' + n + ' · simulated'),
      rule: available ? calendar : '',
      revision: ['Approved in the English walkthrough · ' + at],
    }
    d.update((s) => ({
      ...remember(s,false,j.rule||''),
      jobs: [j, ...s.jobs].slice(0, 120),
    }))
    ack(true)
    setRule(j.rule || '')
    setAt(new Date().toISOString())
    jump(3)
  }
  return (
    <Sheet
      title="TAO Office"
      subtitle={
        d.offline
          ? 'English walkthrough · Synthetic data · Offline'
          : 'English walkthrough · Synthetic campaign · Optional live RPC check'
      }
      wide
      onClose={close}
      icon={
        <span className="symbol">
          <FlaskConical />
        </span>
      }
    >
      <div className="sheetBody tour" key={step} lang="en">
        <div className="tourProgress">
          {['Team', 'Evidence', 'Approval', 'Memory'].map((s, i) => (
            <div className={i <= step ? 'visited' : ''} key={s}>
              <span />
              {s}
            </div>
          ))}
        </div>
        <h2>{title}</h2>
        {step === 0 && (
          <>
            <p>
              You run a community giveaway. You promised ten people 10 USDC each. Your partner sees 100
              USDC in transfers and wants a final announcement.
            </p>
            <p>How would you catch a missing payment?</p>
            {roles.map(([person, dept, task], i) => (
              <div className="tourPerson" key={dept}>
                <Portrait p={crew[[2, 1, 3, 0, 4][i]]} size={46} />
                <div className="grow">
                  <b>
                    {person} <small> / {dept}</small>
                  </b>
                  <p>{task}</p>
                </div>
                <small>SN{nets[i]}</small>
              </div>
            ))}
          </>
        )}
        {step === 1 && (
          <>
            <div className="segments flex">
              {fixtures.map((s, i) => (
                <button
                  key={s}
                  className={idx === i ? 'selected slim' : 'soft slim'}
                  onClick={() => choose(i)}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="metrics">
              {[
                ['Total received', use.pay ? units(result.total) + ' USDC' : '—'],
                ['Credited', allowed ? units(result.recognized) + ' USDC' : '—'],
                ['Exact match', allowed ? result.exact + ' / 10' : '—'],
              ].map(([s, v]) => (
                <div key={s}>
                  <small>{s}</small>
                  <b>{v}</b>
                </div>
              ))}
            </div>
            <div className="tenProof">
              {sampleAddrs.map((a, i) => (
                <div key={a} className={allowed && result.paid[i] !== 10_000_000 ? 'wrongRow' : ''}>
                  <small>{a}</small>
                  <b>{use.pay ? units(result.paid[i]) : '—'}</b>
                </div>
              ))}
            </div>
            <div className={match ? 'success' : 'warning'}>
              {match ? <CheckCircle2 /> : <TriangleAlert />}
              <div>
                <b>{headline}</b>
                <p>{note}</p>
              </div>
            </div>
            <h4 aria-level={3}>Remove any service</h4>
            <p>Switch a subnet off to see which work depends on it.</p>
            <div className="flex segments">
              {nets.map((n) => (
                <button
                  key={n}
                  aria-pressed={active.includes(n)}
                  className={active.includes(n) ? 'selected slim' : 'soft slim'}
                  onClick={() =>
                    select(active.includes(n) ? active.filter((a) => a !== n) : [...active, n])
                  }
                >
                  {active.includes(n) && <Check />}SN{n}
                </button>
              ))}
            </div>
            {active.length !== 5 && (
              <p>{nets.map((n, i) => (active.includes(n) ? '' : knobs[i])).join(' ')}</p>
            )}
            <Verification d={d} english />
          </>
        )}
        {step === 2 && (
          <>
            <p>This is an internal approval. No money moves and nothing is posted.</p>
            {[
              [
                match ? 'Announcement' : 'Progress update',
                notice,
                'SN22 · The event terms set the amounts. SN19 · Only the supplied transfers count. SN64 · The editor adds context.',
              ],
              ['FAQ', info, 'SN13 · Five of eight sample questions ask how to check a payment.'],
              [
                'Partner report',
                note,
                'SN19 · ' +
                  result.count +
                  ' distinct logs, ' +
                  units(result.recognized) +
                  ' USDC credited against the roster.',
              ],
            ].map(([s, body, why], i) =>
              body ? (
                <button key={s} className="tourBlock" onClick={() => show(i)}>
                  <b>{s}</b>
                  <p>{body}</p>
                  {source === i && <small>{why}</small>}
                </button>
              ) : null,
            )}
            {use.memory ? (
              <label className="toggle">
                <input type="checkbox" checked={learn} onChange={(e) => check(e.target.checked)} />
                Save this rule in the office. {calendar}
              </label>
            ) : (
              <p>SN75 is off. No handoff will be simulated.</p>
            )}
          </>
        )}
        {step === 3 && (
          <>
            <div className="success">
              <CheckCircle2 />
              <div>
                <b>Saved to your office.</b>
                <p>{match ? 'Matching payout summary' : 'Progress update only'} · No external actions</p>
              </div>
            </div>
            <p>{rule || 'No rule was saved for the next event.'}</p>
            <div className="tourBlock">
              <b>Before</b>
              <p>Review time　{at.slice(0, 16).replace('T', ' ')} UTC</p>
            </div>
            <div className="tourBlock">
              <b>After</b>
              <p>Review time　{publicTime(at, rule) || at.slice(0, 16).replace('T', ' ') + ' UTC'}</p>
            </div>
            <p>
              Live handoff needs a verified private Hippius write and readback. This walkthrough used
              sample records in your office.
            </p>
          </>
        )}
      </div>
      <div className="foot" lang="en">
        {step !== 3 && (
          <button className="soft" onClick={() => (step ? jump(step - 1) : close())}>
            {step ? <ArrowLeft /> : null}
            {step ? 'Back' : 'Close'}
          </button>
        )}
        {step === 0 && (
          <button className="primary" onClick={() => jump(1)}>
            Check transfers <ArrowRight />
          </button>
        )}
        {step === 1 && (
          <button className="primary" disabled={!use.notice} onClick={() => jump(2)}>
            Review draft <ArrowRight />
          </button>
        )}
        {step === 2 && (
          <button className="primary" onClick={approve}>
            <Check />
            Approve {match ? 'draft' : 'update'}
          </button>
        )}
        {step === 3 && (
          <button className="primary" onClick={close}>
            Return to office <ArrowRight />
          </button>
        )}
      </div>
    </Sheet>
  )
}
