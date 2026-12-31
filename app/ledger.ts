// Read-only Base USDC lookups through the public SN19 (Blockmachine) RPC, made by the browser itself.
// No key, wallet or server is involved. Transaction hashes and block numbers are all that leave the device.
import { contract, decode } from '../lib/providers.ts'

export const rpcHost = 'https://rpc-base.blockmachine.io'
const transferTopic = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'

type Answer = { result?: unknown; error?: { code?: number; message?: string } }
export type Send = (body: unknown) => Promise<Answer>
export type Found = { key: string; to: string; amount: number }
// at is the position of the hash in the list the person entered, starting at 1.
export type Issue = { at: number; code: 'pending' | 'failed' | 'empty' | 'period' | 'block' }
type Log = {
  address: string
  topics: string[]
  data: string
  logIndex: string
  removed?: boolean
  transactionHash: string
  blockNumber: string
}
type Receipt = {
  status: string
  blockHash: string
  transactionHash: string
  blockNumber: string
  logs: Log[]
}

class RpcError extends Error {
  code?: number
}
const direct: Send = async (body) => {
  const res = await fetch(rpcHost, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12500),
  })
  if (!res.ok) throw new RpcError('HTTP ' + res.status)
  return (await res.json()) as Answer
}
async function call<T>(via: Send, method: string, params: unknown[] = []) {
  const answer = await via({ jsonrpc: '2.0', id: 1, method, params })
  if (answer.error || answer.result === undefined) {
    const failure = new RpcError(answer.error?.message || method)
    failure.code = answer.error?.code
    throw failure
  }
  return answer.result as T
}
const whole = (v: unknown) =>
  typeof v === 'string' && /^0x[0-9a-f]+$/i.test(v) && Number.isSafeInteger(Number(v)) ? Number(v) : NaN
const quantity = (n: number) => '0x' + n.toString(16)
// Without a key the RPC serves block headers for the most recent blocks only. Receipts are still served.
const outsideWindow = (e: unknown) =>
  e instanceof RpcError && (e.code === -32002 || /keyless|recent \d+ blocks/i.test(e.message))

async function finalizedBlock(via: Send) {
  if (whole(await call<string>(via, 'eth_chainId')) !== 8453) throw new Error('Not Base mainnet')
  const tip = await call<{ number: string; hash: string; timestamp: string }>(via, 'eth_getBlockByNumber', [
    'finalized',
    false,
  ])
  const number = whole(tip?.number)
  if (!Number.isFinite(number)) throw new Error('No finalized block')
  return { number, time: whole(tip.timestamp) }
}

// Reads the receipts of the given transactions and keeps the USDC transfers sent by the payer.
// With a period, a transaction outside it, or one whose block time cannot be read, is reported.
export async function readTransfers(
  hashes: string[],
  sender: string,
  period?: { from: number; until: number },
  via: Send = direct,
) {
  const started = Date.now()
  const tip = await finalizedBlock(via)
  const unique = [...new Set(hashes.map((h) => h.toLowerCase()))]
  const logs: Found[] = [],
    issues: Issue[] = [],
    blocks: number[] = [],
    times: number[] = []
  let untimed = 0
  for (let i = 0; i < unique.length; i += 3)
    await Promise.all(
      unique.slice(i, i + 3).map(async (hash, k) => {
        const at = i + k + 1
        try {
          const receipt = await call<Receipt | null>(via, 'eth_getTransactionReceipt', [hash])
          const block = whole(receipt?.blockNumber)
          if (!receipt || !Number.isFinite(block) || block > tip.number) {
            issues.push({ at, code: 'pending' })
            return
          }
          let time: number | undefined
          try {
            const header = await call<{ hash: string; timestamp: string }>(via, 'eth_getBlockByNumber', [
              receipt.blockNumber,
              false,
            ])
            time = whole(header?.timestamp)
            if (header?.hash?.toLowerCase() !== receipt.blockHash.toLowerCase() || !Number.isFinite(time)) {
              issues.push({ at, code: 'block' })
              return
            }
          } catch (e) {
            if (!outsideWindow(e)) throw e
            untimed++
          }
          if (period && (time === undefined || time < period.from || time > period.until)) {
            issues.push({ at, code: 'period' })
            return
          }
          const found = decode(receipt, hash, sender)
          if (!found.length) {
            issues.push({ at, code: 'empty' })
            return
          }
          logs.push(...found)
          blocks.push(block)
          if (time !== undefined) times.push(time)
        } catch {
          issues.push({ at, code: 'failed' })
        }
      }),
    )
  if (logs.length > 256) throw new Error('Too many transfer events')
  return {
    logs: logs.sort((a, b) => a.key.localeCompare(b.key)),
    issues: issues.sort((a, b) => a.at - b.at),
    blocks: blocks.sort((a, b) => a - b),
    duplicates: hashes.length - unique.length,
    finalized: tip.number,
    // Block times of the transactions that could be dated, oldest and newest.
    times: times.length ? [Math.min(...times), Math.max(...times)] : [],
    untimed,
    ms: Date.now() - started,
  }
}

const address = (topic: string) => '0x' + topic.slice(-40).toLowerCase()
export type Seen = {
  hash: string
  state: 'final' | 'pending' | 'failed' | 'missing'
  block?: number
  transfers: { from: string; to: string; amount: number }[]
}
const usdcTransfer = (log: Log) =>
  !log.removed &&
  log.address?.toLowerCase() === contract &&
  log.topics?.length === 3 &&
  log.topics[0].toLowerCase() === transferTopic &&
  /^0x0{24}[a-f0-9]{40}$/i.test(log.topics[1]) &&
  /^0x0{24}[a-f0-9]{40}$/i.test(log.topics[2]) &&
  /^0x[a-f0-9]{64}$/i.test(log.data)
// What a few transactions did, whoever sent them. A teammate uses it to answer a question about a
// transaction named in a request. Nothing here decides a campaign result.
export async function describe(hashes: string[], via: Send = direct) {
  const started = Date.now()
  const tip = await finalizedBlock(via)
  const unique = [...new Set(hashes.map((h) => h.toLowerCase()))].slice(0, 3)
  const list: Seen[] = []
  for (const hash of unique) {
    try {
      const receipt = await call<Receipt | null>(via, 'eth_getTransactionReceipt', [hash])
      const block = whole(receipt?.blockNumber)
      if (!receipt) list.push({ hash, state: 'missing', transfers: [] })
      else if (!Number.isFinite(block) || block > tip.number)
        list.push({ hash, state: 'pending', transfers: [] })
      else if (receipt.status !== '0x1') list.push({ hash, state: 'failed', block, transfers: [] })
      else
        list.push({
          hash,
          state: 'final',
          block,
          transfers: (receipt.logs || []).filter(usdcTransfer).flatMap((log) => {
            const amount = Number(BigInt(log.data))
            return Number.isSafeInteger(amount) && amount > 0
              ? [{ from: address(log.topics[1]), to: address(log.topics[2]), amount }]
              : []
          }),
        })
    } catch {
      list.push({ hash, state: 'missing', transfers: [] })
    }
  }
  return { finalized: tip.number, list, ms: Date.now() - started }
}

export type Payout = {
  hash: string
  sender: string
  block: number
  recipients: { to: string; amount: number }[]
}
// Picks, from one window of logs, a transaction in which one payer sent USDC to several different
// addresses. Equal amounts are preferred because they read like a campaign payout.
// floor leaves out dust transfers, which are common on Base and make a poor example.
export function pickPayout(raw: Log[], floor = 0, min = 5, max = 40): Payout | null {
  const groups = new Map<string, Log[]>()
  for (const log of raw) {
    if (
      log.removed ||
      log.address?.toLowerCase() !== contract ||
      log.topics?.length !== 3 ||
      log.topics[0].toLowerCase() !== transferTopic ||
      !/^0x0{24}[a-f0-9]{40}$/i.test(log.topics[1]) ||
      !/^0x0{24}[a-f0-9]{40}$/i.test(log.topics[2]) ||
      !/^0x[a-f0-9]{64}$/i.test(log.data) ||
      !/^0x[a-f0-9]{64}$/i.test(log.transactionHash)
    )
      continue
    const key = log.transactionHash.toLowerCase() + '|' + log.topics[1].toLowerCase()
    groups.set(key, [...(groups.get(key) || []), log])
  }
  const candidates: (Payout & { same: boolean })[] = []
  for (const [key, list] of groups) {
    if (list.length < min || list.length > max) continue
    const sender = address(list[0].topics[1])
    const recipients = list.map((log) => ({ to: address(log.topics[2]), amount: Number(BigInt(log.data)) }))
    const names = new Set(recipients.map((r) => r.to))
    if (
      /^0x0+$/.test(sender) ||
      names.size !== recipients.length ||
      names.has(sender) ||
      recipients.some(
        (r) => !Number.isSafeInteger(r.amount) || r.amount <= 0 || r.amount < floor || /^0x0+$/.test(r.to),
      )
    )
      continue
    candidates.push({
      hash: key.split('|')[0],
      sender,
      block: whole(list[0].blockNumber),
      recipients,
      same: new Set(recipients.map((r) => r.amount)).size === 1,
    })
  }
  candidates.sort((a, b) => Number(b.same) - Number(a.same) || b.block - a.block)
  const best = candidates[0]
  return best
    ? { hash: best.hash, sender: best.sender, block: best.block, recipients: best.recipients }
    : null
}

// Looks back from the finalized block for a real batch payout to practise the check on.
// It stays inside the range the RPC serves without a key.
export async function findPayout(via: Send = direct, span = 300, windows = 8): Promise<Payout | null> {
  const tip = await finalizedBlock(via)
  let spare: Payout | null = null
  for (let back = 0; back < windows; back++) {
    const to = tip.number - back * span
    const raw = await call<Log[]>(via, 'eth_getLogs', [
      {
        address: contract,
        fromBlock: quantity(to - span + 1),
        toBlock: quantity(to),
        topics: [transferTopic],
      },
    ])
    const found = pickPayout(raw, 10000)
    if (found) return found
    spare = spare || pickPayout(raw)
  }
  return spare
}

// One public transfer from the finalized block, read as a log and again through its receipt.
// It proves the connection works. It never counts toward a campaign result.
export async function publicCheck(via: Send = direct) {
  const started = Date.now()
  const tip = await finalizedBlock(via)
  const raw = await call<Log[]>(via, 'eth_getLogs', [
    {
      address: contract,
      fromBlock: quantity(tip.number),
      toBlock: quantity(tip.number),
      topics: [transferTopic],
    },
  ])
  const one = raw.find(
    (l) =>
      !l.removed &&
      l.topics?.length === 3 &&
      /^0x0{24}[a-f\d]{40}$/i.test(l.topics[1]) &&
      BigInt(l.topics[1]) > 0 &&
      BigInt(l.topics[2]) > 0 &&
      l.topics[2] !== l.topics[1] &&
      BigInt(l.data) > 0 &&
      BigInt(l.data) <= BigInt(Number.MAX_SAFE_INTEGER),
  )
  if (!one) throw new Error('No transfer in the finalized block')
  const result = await readTransfers(
    [one.transactionHash, one.transactionHash],
    address(one.topics[1]),
    { from: tip.time, until: tip.time },
    via,
  )
  const found = result.logs.find(
    (x) =>
      x.key === '8453:' + one.transactionHash.toLowerCase() + ':' + Number(one.logIndex) &&
      x.amount === Number(BigInt(one.data)) &&
      x.to === address(one.topics[2]),
  )
  if (!found || result.issues.length) throw new Error('The receipt and the event do not match')
  return {
    chain: 8453,
    provider: 'Blockmachine',
    block: tip.number,
    finalized: result.finalized,
    time: new Date(tip.time * 1000).toISOString(),
    hash: one.transactionHash,
    logIndex: Number(one.logIndex),
    observedMicro: found.amount,
    duplicateInputs: result.duplicates,
    matched: true,
    elapsedMs: Date.now() - started,
    observedAt: new Date().toISOString(),
  }
}
