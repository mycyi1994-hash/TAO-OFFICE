# Test record

Original review build, 31 December 2026 KST. The full application uses a server. The downloadable demo was then a separate build with network calls disabled.

Added on 1 and 2 January 2027: [real responses from all five subnets](live-subnets.txt), called through the product, a [benchmark of those calls](subnet-bench.txt), the [call log of 2 January](live-calls-2027-01-02.jsonl) with host, status and time only, and the [current test results](tests-2027-01-02.txt). The standalone demo now reads the public SN19 RPC when a visitor starts a transfer check, and makes no other network call. The sections below describe the earlier local tests, which use simulated provider responses unless they say otherwise.

## Original portable copy

- Linux, Node 24.24.0, npm 11.21.3, clean dependency installation from package-lock.json.
- Local database creation, lint, type checking, 109 tests, deterministic comparison, offline build and production build succeeded. The portable offline build matched the delivered standalone HTML byte for byte.
- [Test names and result](automated-tests.txt) and [fixture comparison](../docs/comparison.json).
- Browser QA on the development preview included desktop and narrow phone layouts, a full ten-seat team, direct chat, task delegation, campaign review and the English tour. This was exploratory review, not a hardware compatibility certification. Hosted deployment status was verified separately.

## Original sustained local tests

| Test | Duration, seconds | Result |
| --- | ---: | --- |
| [Ledger and owner records](ledger-soak.jsonl) | 6261 | 500,280 synthetic ledger checks, 4,169 state changes and 4,169 blocked stale updates |
| [Integrated workflow](worker-workload.jsonl) | 4842 | 1,614 campaigns across 36 test identities, 323 matched, 1,291 held, 578 simulated archive writes with readback |
| [Concurrent writes](concurrent-writes.jsonl) | 3601 | 1,799 rounds with 8 requests at the same revision, 1,799 writes accepted and 12,593 conflicts rejected |

Reproduce from the project root with Node 24.

```sh
node tests/endurance.mjs 6260
node tests/workload.mjs 4840
node tests/contention.mjs 3600
```

Use a shorter duration to check the setup. The tests ran concurrently. Do not sum their times as elapsed development time. They exercised the implementation during development. The longer runs began before the last copy, formatting and provider filtering changes. The 109-test log belongs to that original build. Timing values are observations on a development machine. They include local code and test doubles and do not measure a real Bittensor provider or a cloud service.

A preliminary workload stopped after 360 successful rounds when a concentrated pattern reached the archive quota. The next call returned HTTP 429 as designed. The sustained run distributes operations across simulated offices. The targeted quota test verifies the 120-request cutoff separately. The limit was kept in the product.

In the tests above, only the saved public Blockmachine observation is an external service result. The other four paths, including storage, use simulated responses there. Their real responses are in [live-subnets.txt](live-subnets.txt). See [technical evidence](../docs/EVIDENCE.md) for limits, provider documentation and the procedure for collecting the remaining evidence.

## Workspace revision · 31 Dec 2026 KST

Node 24.22.3, Linux. Typecheck, lint, [118 tests](workspace-tests.txt), offline and production builds passed. The 1,200-case comparison reproduced the committed JSON. [Playwright](browser.txt) exercised the production build in device mode. Chromium policy blocks file navigation here. The test serves the exact standalone HTML from memory with other requests aborted. See [screens](../docs/screens).

Local simulations ran concurrently for 60 seconds each. [Ledger](endurance-60s.txt) checked 4,920 cases, [workflow](workload-60s.txt) held 17 of 21 runs, and [contention](contention-60s.txt) rejected 217 stale writes. Provider evidence is separate. See the [CLI](blockmachine-recheck.json) and [browser](blockmachine-ui.json) public reads. No paid API was used. The [final live recheck](blockmachine-final.json) and [demo](../docs/TAO-Office.mp4) show a subsequent observation. The checksums file covers the tracked snapshot excluding itself.

## Pixel office verification

Two additional tests check all team sizes from zero through ten, label clearance and seat swaps without changing the staff order or appearance. Run `npm test` with Node 24. Run `npm run offline`, start the production preview and run `APP_URL=http://127.0.0.1:3000/ npm run test:browser` in a second terminal.

The [browser run](browser.txt) covers direct entry via `?office=1`, task routing, the profile and conversation flows, selecting a meeting lead, lighting persistence and mobile zoom. The scene uses three local WebP backgrounds and canvas workstations. Its monitor graphics are decorative. This UI check makes no new live subnet claims.

## Workspace release

The current [browser log](browser.txt) combines the standalone home checks and the production regression run. Run `npm run offline && node tests/team-home.mjs` for layout and keyboard coverage. Build and start the read-only preview, then use `APP_URL=http://127.0.0.1:3000/ npm run test:browser` in a separate terminal. The checks cover anonymous example workspaces. They do not contact any paid provider. The [screen review](../docs/UX-REVIEW.ko.md) links to the updated captures. The earlier campaign read in this folder is separate from this interface validation.
