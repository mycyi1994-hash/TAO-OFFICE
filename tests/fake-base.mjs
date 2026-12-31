// A small stand-in for the public Base RPC, shared by the unit tests and the browser test.
// It answers the five methods the app uses and refuses old block headers the way the keyless RPC does.
export const usdc = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913'
const transfer = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const hex = (n) => '0x' + n.toString(16)
const pad = (address) => '0x' + '0'.repeat(24) + address.slice(2)
export const wallet = (n) => '0x' + 'c' + n.toString(16).padStart(39, '0')
export const txHash = (n) => '0x' + n.toString(16).padStart(64, 'e')

export function fakeBase({ tip = 500000, keyless = 10000, chain = '0x2105' } = {}) {
  const receipts = new Map()
  const calls = []
  const block = (n) => ({
    number: hex(n),
    hash: '0x' + n.toString(16).padStart(64, 'b'),
    timestamp: hex(1_790_000_000 + n * 2),
  })
  // transfers: [{ from, to, amount, token }] in micro USDC. Each becomes one log of the transaction.
  function add({ hash, at, transfers, status = '0x1' }) {
    receipts.set(hash, {
      status,
      blockHash: block(at).hash,
      blockNumber: hex(at),
      transactionHash: hash,
      logs: transfers.map((t, i) => ({
        address: t.token || usdc,
        topics: [transfer, pad(t.from), pad(t.to)],
        data: '0x' + BigInt(t.amount).toString(16).padStart(64, '0'),
        logIndex: hex(i + 3),
        transactionHash: hash,
        blockNumber: hex(at),
      })),
    })
  }
  function result(method, params) {
    if (method === 'eth_chainId') return chain
    if (method === 'eth_getBlockByNumber') {
      if (params[0] === 'finalized') return block(tip)
      const n = Number(params[0])
      if (n <= tip - keyless)
        throw {
          code: -32002,
          message: 'keyless requests are served for the most recent 10000 blocks only',
        }
      return block(n)
    }
    if (method === 'eth_getTransactionReceipt') return receipts.get(params[0].toLowerCase()) ?? null
    if (method === 'eth_getLogs') {
      const { fromBlock, toBlock, address, topics } = params[0]
      return [...receipts.values()]
        .filter((r) => Number(r.blockNumber) >= Number(fromBlock) && Number(r.blockNumber) <= Number(toBlock))
        .flatMap((r) => r.logs)
        .filter((l) => l.address === address && l.topics[0] === topics[0])
    }
    throw { code: -32601, message: 'method not found' }
  }
  // The shape the app's own sender returns: { result } or { error }.
  async function answer(body) {
    calls.push(body.method)
    try {
      return { jsonrpc: '2.0', id: body.id, result: result(body.method, body.params) }
    } catch (error) {
      return { jsonrpc: '2.0', id: body.id, error }
    }
  }
  return { add, answer, calls, tip, block, time: (n) => 1_790_000_000 + n * 2 }
}
