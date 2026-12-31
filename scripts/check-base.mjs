import { publicProof } from '../lib/providers.ts'
import { reconcile } from '../app/studio.ts'
import { strict as assert } from 'node:assert'
const begin = Date.now()
const r = await publicProof()
const entry = { to: 'A01', key: '8453:' + r.hash + ':' + r.logIndex, amount: r.observedMicro }
const check = reconcile(['A01'], r.observedMicro, [entry, entry])
const mismatch = reconcile(['A01', 'A02'], r.observedMicro, [entry, entry])
assert(check.eligible && !mismatch.eligible && check.duplicates === 1)
console.log(
  JSON.stringify(
    {
      purpose: 'Read-only integration check. Test rosters, no campaign or ownership claim.',
      rpc: 'https://rpc-base.blockmachine.io',
      methods: ['eth_getLogs', 'eth_chainId', 'eth_getBlockByNumber', 'eth_getTransactionReceipt'],
      ...r,
      exampleRoster: { oneAddress: check.eligible, secondMissing: mismatch.eligible },
      elapsedMs: Date.now() - begin,
      observedAt: new Date().toISOString(),
    },
    null,
    2,
  ),
)
