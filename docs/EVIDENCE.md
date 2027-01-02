# Verification guide

Snapshot dated 31 December 2026 in Seoul, with the real runs of 1 January 2027 added. Every value from Orbit Days is an example. The public transaction below belongs to a separate read-only integration test.

## SN19 public reads

The [CLI recheck](../evidence/blockmachine-recheck.json) matched 310 USDC in block 77,449,923, log 1. The [browser recheck](../evidence/blockmachine-ui.json) matched 52.236296 USDC in [block 77,453,862, log 11](https://basescan.org/tx/0x25e30f6418c7554306f76b0fc2eb684e2406b19a4f78cbde8b0efaf60d42a407#eventlog). The latter used the restricted preview, which proxies only four fixed, read-only RPC methods to Blockmachine. The 2,194 ms observation is one request. The default development Worker timed out behind the development network proxy.

The [final recheck](../evidence/blockmachine-final.json) matched [Base block 77,461,527, log 0](https://basescan.org/tx/0xaeec53e596a15c6fcd3f1038a1d11a30dec669b025a4fe17d9703114ce35c527#eventlog). This block also appears in the demo video. An isolated preview launcher without the environment proxy failed to reach the provider. Run the preview in the normal shell with the appropriate outbound network. Only the read-only Blockmachine transport retries transient HTTP errors (up to two retries). No chargeable model request gets retried by that transport.

### Original observation

[Blockmachine Base RPC](https://blockmachine.io/docs/base-rpc) returned an event for the [native USDC contract](https://developers.circle.com/stablecoins/usdc-contract-addresses) on chain 8453, block 77,346,285, log index 1. The [public transaction](https://basescan.org/tx/0xdba1d36d06c4e174eb452e0c50fb9c4b5f22780f93ebabf7d3b88a41a726377c#eventlog) had a matching receipt and block. The observed event carried 2,451,986,840 base units of USDC. One duplicate input hash was discarded.

The check ran from a development environment at 2026-12-30 20:02:28 UTC. The saved result is in [the original record](../evidence/blockmachine-original.json). The app now bundles the CLI recheck. The proof checker uses a public transfer and a test roster, never real user identities. This observation does not establish who controls the wallet, whether there was a campaign or how the host will credit the integration. It does not establish that a particular miner served the request.

```sh
npm run check:base
```

This explicitly makes new read-only RPC requests. It looks up the latest finalized block, selects one valid positive transfer, compares it with the receipt, and runs an amount check against two fictional rosters. A different block is expected. A block can contain no suitable events. Retry later in that case. Requests may also be rate limited. No signature, wallet key or transaction is involved. The English tour shows a saved observation until the operator explicitly requests another check.

## Dependencies and removal tests

| NetUID | Worker path | Evidence for a real run | Remove or fail it |
| --- | --- | --- | --- |
| [SN13](https://datauniverse.macrocosmos.ai/docs/api/getting-started) | `/api/tools` to the Macrocosmos on-demand X service | Redacted examples, dates, deduplicated count, FAQ topic, allowed source links, the count of posts about a missing payout and the roster rows they name | FAQ omitted. Social commentary has no effect on the payment ledger |
| [SN22](https://www.desearch.ai/docs/guide/apis/search-api) | `/api/tools` to Desearch search and [text extraction](https://www.desearch.ai/docs/api-reference/get-web-extract) | Official URL or the link the operator gave, excerpt, human confirmation, reason for choosing among multiple full texts | No verified web terms. A manual declaration must be labeled and cannot count as SN22 |
| [SN19](https://blockmachine.io/whitepaper) | `/api/tools` to Blockmachine | Chain, finalized block, receipt IDs, indexed transfer amounts and processing time | Completion is blocked without a ledger. A disputed ledger can only support a progress update |
| [SN64](https://chutes.ai/docs/getting-started/first-api-request/) | `/api/ai` to Chutes chat completions | Model, request ID when available, duration, generated language, usage when returned, and the payout terms read from the announcement, where a figure is kept only when the text shows it | Ledger survives. Campaign approval waits for a valid structured draft |
| [SN75](https://docs.hippius.com/storage/s3/advanced) | `/api/archive` to a private Hippius bucket | PUT, content readback, a second GET across sessions, approved rule and subsequent usage | Current office remains usable. Remote recovery and partner URL are unavailable |

The automated tests use doubles for 13, 22, 64 and 75. On 1 January 2027 all five services answered for real through the product, and those runs are in [live-subnets.txt](../evidence/live-subnets.txt). They were integration runs on public data with the owner's accounts. No live accuracy, single run with all five together, production deployment or bonus points are asserted. The app counts observed contributions to an output separately from configuration. Example toggles demonstrate causal dependencies only. Multiple Chutes models and multiple Desearch operations each count as one provider.

## Full real-run protocol

Use a campaign that the operator has permission to inspect. Never import a private key or seed phrase. Confirm the provider terms, costs and domain ownership first. Choose the default marketing team and enable live mode. A custom team needs a staff member assigned to each tool.

1. In **캠페인 점검**, select **실제 자료 대조**, review the disclosure and grant consent. Enter an event keyword and the official hostname without scheme or path. Check the permitted observation period for X posts.
2. Enter inclusive start and end minutes in KST, the address in the Transfer event's sender topic, a default amount, up to 100 unique recipients, and 1 to 12 submitted transaction hashes. Each row takes an address or `address,amount`. A single transaction may contain multiple events. The maximum is 256 relevant logs per run.
3. **자료 병렬 조회** starts the configured source and ledger tasks. You can run an individual service again. Confirm the actual primary text, then check the period, amounts, recipient criteria and head count against the roster. Reconcile conflicting versions manually and record the reason. A search snippet alone cannot activate the confirmation. A manual statement remains operator-provided.
4. Review **수령 주소별 대조표**. CSV uses anonymous row numbers. Check the run record for unexpected transfers, unknown receipts, repeated evidence, rejected blocks or a conflict with a previously approved run.
5. Ask SN64 for the bilingual draft. A response with unsafe structure or disallowed claims is rejected. Review the source and request a fresh draft explicitly if needed. This avoids silent repeat billing. The checker cannot understand every possible false statement. A responsible reviewer must still read the full output.
6. Submit to the review queue and review each output with its evidence. A held case may be approved as a **progress update**. The completion claim and original numbers are frozen. Record a rule, for example “Always show UTC and KST”, then approve. No message will be sent.
7. Open the approved job, explicitly save to Hippius and check readback. Start a fresh authenticated session, enable live mode and retrieve the archived rule in another campaign. Check the time format before and after. Review the redacted summary before generating a time-limited read link. Verify that link in a separate authorized environment, and verify expiry after 15 minutes. The stored object may persist beyond the link lifetime.
8. Export the private run JSON **after** archive verification. Check `team`, `trace`, `claims` and `evidence`. Each row refers to event IDs. The optional `allocations` tuple stores a one-based recipient number (zero means outside the roster), a zero-based event index and integer USDC units. A reference points to evidence for a section. It does not prove every natural-language sentence. Keep this file private because transaction IDs can be linked to public wallets.

## Accounting and isolation

The [ERC-20 Transfer](https://eips.ethereum.org/EIPS/eip-20) filter requires Base 8453, a successful finalized receipt, matching block hash and time window, native USDC contract `0x833589fcd6edb6e08f4c7c32d4f71b54bda02913`, the selected sender and a positive safe integer. The app normalizes addresses and keys each event by chain, transaction and log index. Different logs in a single transaction count separately.

For each recipient, credited amount is the smaller of paid and promised. Completion requires exact per-row amounts, confirmed terms and zero unresolved exceptions. No overage can compensate for a shortfall. It checks supplied proofs against prior final approvals retained in this office. It does not inspect all wallet history, attribute ownership or identify people. Reconciliation takes place in the browser. A user-controlled export or imported backup is not an independent attestation. The archive verifies content consistency and owner scoping, not an independent signature.

The authenticated Worker stores one document per trusted user ID with revision-checked writes. A stale client receives 409. Export its local state before reloading. There is no automatic merge. Limit the document to 1.5 MB, the latest 120 jobs, 100 messages per chat and 30 rules. Backups include private conversations. The raw campaign roster remains in the form. Chat messages or notes can still contain sensitive information if entered there. Provider redaction is heuristic. Account-scoped quotas reset on the KST calendar date and count attempts, including failures. Daily caps are 250 generation requests, 100 tool calls per data service and 120 archive requests. Each call may generate multiple lower-level requests. Staff preferences are operator-controlled, not a boundary between untrusted users.

## Reproducible local tests

```sh
npm test
node scripts/compare.mjs
node tests/workload.mjs 60
node tests/endurance.mjs 60
node tests/contention.mjs 60
```

The numerical argument is a minimum duration in seconds. The last three commands use local SQLite, local identities and synthetic fixtures. The worker harness imports the actual route handlers under test-only bindings. No network is needed after dependency installation. See the release archive's `evidence` directory for recorded runs. Counts can vary with the machine.

[Comparison data](comparison.json) deliberately distributes 1,200 fixtures across 12 edge-case families, including missing official terms and prior approvals. The two baseline methods see only money totals, so they cannot evaluate these additional business conditions. The per-address method has access to the exceptions. This is a regression check on labeled examples, not real-world accuracy or a benchmark against another provider.

| Decision method | Correct approvals | Correct holds | Incorrect approvals | Unnecessary holds |
| --- | ---: | ---: | ---: | ---: |
| Raw transaction sum | 200 | 200 | 700 | 100 |
| Sum after deduplicating proof IDs | 300 | 200 | 700 | 0 |
| Per-address ledger plus approval checks | 300 | 900 | 0 | 0 |

For a fair field study, compare the same operator's current workflow, a centralized implementation with the same rules and this product on the same cases. Record time to an approved draft, number of corrections, held cases, measured provider cost and failures. No speed, accuracy or cost advantage in the field is claimed yet.
