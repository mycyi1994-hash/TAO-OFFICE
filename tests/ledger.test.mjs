import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readTransfers, pickPayout, findPayout, publicCheck, describe as look } from '../app/ledger.ts'
import { reconcile } from '../app/studio.ts'
import { fakeBase, wallet, txHash, usdc } from './fake-base.mjs'

const payer = wallet(900)
const usd = (n) => n * 1e6
const payout = (count, amount = 10, from = payer) =>
  Array.from({ length: count }, (_, i) => ({ from, to: wallet(i + 1), amount: usd(amount) }))

describe('reading transfers through the public RPC', () => {
  test('keeps the USDC transfers of the payer and dates them', async () => {
    const base = fakeBase()
    base.add({
      hash: txHash(1),
      at: base.tip - 5,
      transfers: [
        ...payout(3),
        { from: wallet(700), to: wallet(1), amount: usd(99) },
        { from: payer, to: wallet(2), amount: usd(50), token: '0x' + '1'.repeat(40) },
      ],
    })
    const r = await readTransfers([txHash(1)], payer, undefined, base.answer)
    assert.equal(r.logs.length, 3)
    assert.deepEqual(r.issues, [])
    assert.equal(r.logs.reduce((sum, l) => sum + l.amount, 0), usd(30))
    assert.deepEqual(r.blocks, [base.tip - 5])
    assert.deepEqual(r.times, [base.time(base.tip - 5), base.time(base.tip - 5)])
    assert.equal(r.finalized, base.tip)
    assert.equal(r.untimed, 0)
    assert.match(r.logs[0].key, /^8453:0xe+1:\d+$/)
  })

  test('a hash entered twice is read once and counted as a duplicate', async () => {
    const base = fakeBase()
    base.add({ hash: txHash(1), at: base.tip - 5, transfers: payout(2) })
    const r = await readTransfers([txHash(1), txHash(1).toUpperCase().replace('0X', '0x')], payer, undefined, base.answer)
    assert.equal(r.logs.length, 2)
    assert.equal(r.duplicates, 1)
    assert.equal(base.calls.filter((m) => m === 'eth_getTransactionReceipt').length, 1)
  })

  test('reports each transaction that cannot count, by its position', async () => {
    const base = fakeBase()
    base.add({ hash: txHash(1), at: base.tip + 3, transfers: payout(2) })
    base.add({ hash: txHash(2), at: base.tip - 3, transfers: payout(2), status: '0x0' })
    base.add({ hash: txHash(3), at: base.tip - 3, transfers: payout(2, 10, wallet(701)) })
    base.add({ hash: txHash(5), at: base.tip - 3, transfers: payout(2) })
    const r = await readTransfers(
      [txHash(1), txHash(2), txHash(3), txHash(4), txHash(5)],
      payer,
      undefined,
      base.answer,
    )
    assert.deepEqual(r.issues, [
      { at: 1, code: 'pending' },
      { at: 2, code: 'failed' },
      { at: 3, code: 'empty' },
      { at: 4, code: 'pending' },
    ])
    assert.equal(r.logs.length, 2)
  })

  test('a payout period leaves out transactions outside it', async () => {
    const base = fakeBase()
    base.add({ hash: txHash(1), at: base.tip - 50, transfers: payout(2) })
    base.add({ hash: txHash(2), at: base.tip - 5, transfers: payout(2) })
    const period = { from: base.time(base.tip - 10), until: base.time(base.tip) }
    const r = await readTransfers([txHash(1), txHash(2)], payer, period, base.answer)
    assert.deepEqual(r.issues, [{ at: 1, code: 'period' }])
    assert.equal(r.logs.length, 2)
  })

  test('an older transaction is still read without a key, but is marked as undated', async () => {
    const base = fakeBase()
    base.add({ hash: txHash(1), at: base.tip - 200000, transfers: payout(4) })
    const open = await readTransfers([txHash(1)], payer, undefined, base.answer)
    assert.equal(open.logs.length, 4)
    assert.equal(open.untimed, 1)
    assert.deepEqual(open.times, [])
    assert.deepEqual(open.issues, [])
    // With a period the time matters, so the same transaction cannot be accepted.
    const strict = await readTransfers([txHash(1)], payer, { from: 0, until: 9e9 }, base.answer)
    assert.deepEqual(strict.issues, [{ at: 1, code: 'period' }])
    assert.equal(strict.logs.length, 0)
  })

  test('refuses another network and an unreachable RPC', async () => {
    await assert.rejects(readTransfers([txHash(1)], payer, undefined, fakeBase({ chain: '0x1' }).answer))
    await assert.rejects(
      readTransfers([txHash(1)], payer, undefined, async () => {
        throw new Error('offline')
      }),
    )
  })

  test('the result feeds the same reconciliation the sample cases use', async () => {
    const base = fakeBase()
    // One winner is paid twice and one is left out. The total still equals the promise.
    base.add({
      hash: txHash(1),
      at: base.tip - 5,
      transfers: [...payout(4), { from: payer, to: wallet(1), amount: usd(10) }],
    })
    const r = await readTransfers([txHash(1)], payer, undefined, base.answer)
    const roster = [1, 2, 3, 4, 5].map(wallet)
    const math = reconcile(roster, roster.map(() => usd(10)), r.logs)
    assert.equal(math.total, usd(50))
    assert.equal(math.exact, 3)
    assert.deepEqual(math.paid, [usd(20), usd(10), usd(10), usd(10), 0])
    assert.equal(math.eligible, false)
  })
})

describe('finding a real batch payout to practise on', () => {
  const log = (hash, from, to, amount, at = 100) => ({
    address: usdc,
    topics: [
      '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
      '0x' + '0'.repeat(24) + from.slice(2),
      '0x' + '0'.repeat(24) + to.slice(2),
    ],
    data: '0x' + BigInt(amount).toString(16).padStart(64, '0'),
    logIndex: '0x1',
    transactionHash: hash,
    blockNumber: '0x' + at.toString(16),
  })
  const batch = (hash, count, amount, at, from = payer) =>
    Array.from({ length: count }, (_, i) => log(hash, from, wallet(i + 1), typeof amount === 'function' ? amount(i) : amount, at))

  test('needs one payer, several different recipients and no dust', () => {
    assert.equal(pickPayout(batch(txHash(1), 4, usd(10), 100)), null, 'too few recipients')
    assert.equal(pickPayout(batch(txHash(1), 60, usd(10), 100)), null, 'too many recipients')
    assert.equal(
      pickPayout([...batch(txHash(1), 5, usd(10), 100), log(txHash(1), payer, wallet(1), usd(10))]),
      null,
      'a recipient paid twice is not a clean example',
    )
    assert.equal(pickPayout(batch(txHash(1), 5, usd(10), 100, '0x' + '0'.repeat(40))), null, 'a mint')
    assert.equal(pickPayout([...batch(txHash(1), 5, usd(10), 100), log(txHash(1), payer, payer, usd(1))]), null)
    assert.equal(pickPayout(batch(txHash(1), 6, 60, 100), 10000), null, 'dust')
    assert.equal(pickPayout(batch(txHash(1), 6, 60, 100))?.recipients.length, 6, 'dust allowed as a last resort')
  })

  test('prefers equal amounts, then the newest block', () => {
    const found = pickPayout([
      ...batch(txHash(1), 6, (i) => usd(5 + i), 300),
      ...batch(txHash(2), 5, usd(25), 100),
      ...batch(txHash(3), 5, usd(25), 200),
    ])
    assert.equal(found.hash, txHash(3))
    assert.equal(found.sender, payer)
    assert.equal(found.block, 200)
    assert.deepEqual(found.recipients[0], { to: wallet(1), amount: usd(25) })
  })

  test('looks back window by window and stays inside the keyless range', async () => {
    const base = fakeBase()
    base.add({ hash: txHash(1), at: base.tip - 700, transfers: payout(6, 20) })
    const found = await findPayout(base.answer)
    assert.equal(found.hash, txHash(1))
    assert.equal(found.recipients.length, 6)
    assert.equal(base.calls.filter((m) => m === 'eth_getLogs').length, 3)
    const none = fakeBase()
    assert.equal(await findPayout(none.answer), null)
    assert(none.calls.filter((m) => m === 'eth_getLogs').length * 300 <= 10000)
  })

  test('falls back to a dust payout only when nothing better exists', async () => {
    const base = fakeBase()
    base.add({ hash: txHash(1), at: base.tip - 10, transfers: payout(6, 0.00005) })
    assert.equal((await findPayout(base.answer)).hash, txHash(1))
    base.add({ hash: txHash(2), at: base.tip - 900, transfers: payout(5, 3) })
    assert.equal((await findPayout(base.answer)).hash, txHash(2))
  })
})

describe('the public connection check', () => {
  test('reads one transfer of the finalized block as a log and through its receipt', async () => {
    const base = fakeBase()
    base.add({ hash: txHash(9), at: base.tip, transfers: [{ from: payer, to: wallet(1), amount: usd(52.5) }] })
    const r = await publicCheck(base.answer)
    assert.equal(r.matched, true)
    assert.equal(r.block, base.tip)
    assert.equal(r.observedMicro, usd(52.5))
    assert.equal(r.duplicateInputs, 1)
    assert.equal(r.hash, txHash(9))
    assert.equal(r.chain, 8453)
  })
  test('fails when the finalized block has no transfer to check', async () => {
    await assert.rejects(publicCheck(fakeBase().answer))
  })
})

describe('describing a transaction named in a request', () => {
  test('lists its USDC transfers whoever sent them, and says when one cannot be used', async () => {
    const base = fakeBase()
    base.add({
      hash: txHash(1),
      at: base.tip - 9,
      transfers: [
        { from: payer, to: wallet(1), amount: usd(10) },
        { from: wallet(700), to: wallet(2), amount: usd(4) },
        { from: payer, to: wallet(3), amount: usd(1), token: '0x' + '1'.repeat(40) },
      ],
    })
    base.add({ hash: txHash(2), at: base.tip + 2, transfers: payout(1) })
    base.add({ hash: txHash(3), at: base.tip - 2, transfers: payout(1), status: '0x0' })
    const r = await look([txHash(1), txHash(2), txHash(3), txHash(4)], base.answer)
    assert.equal(r.finalized, base.tip)
    assert.equal(r.list.length, 3, 'at most three transactions per request')
    assert.deepEqual(r.list[0], {
      hash: txHash(1),
      state: 'final',
      block: base.tip - 9,
      transfers: [
        { from: payer, to: wallet(1), amount: usd(10) },
        { from: wallet(700), to: wallet(2), amount: usd(4) },
      ],
    })
    assert.equal(r.list[1].state, 'pending')
    assert.equal(r.list[2].state, 'failed')
    const unknown = await look([txHash(8)], base.answer)
    assert.equal(unknown.list[0].state, 'missing')
  })
})
