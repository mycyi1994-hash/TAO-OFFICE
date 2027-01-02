# TAO Office

**2026 Bittensor Global Hackathon · Track 3 · Build with Bittensor Subnets**

A campaign operator owes ten people 10 USDC each. The sender spent 100 USDC. One address received 20 and another received nothing. What should the operator tell the community?

TAO Office is a closeout team for reward campaigns. Five teammates each work on one Bittensor subnet, and nothing leaves the office without the owner's approval.

| Teammate | Subnet | What it does in a closeout |
| --- | --- | --- |
| Mint, community | Data Universe, SN13 | Collects recent posts, counts the ones that say a payout has not arrived and links a named wallet to its roster row |
| Leo, research | Desearch, SN22 | Finds the announcement on the official site, or reads the link you give, and extracts its text |
| Noah, on-chain | Blockmachine, SN19 | Reconciles every USDC transfer on Base with the roster, address by address |
| Luna, lead | Chutes, SN64 | Reads the payout terms from the announcement, writes the notice and FAQ, plans and reviews team tasks |
| Rosie, records | Hippius, SN75 | Keeps the approved record and returns its rule to the next campaign, also in an office that holds no copy of it |

The "everyone was paid" notice is held when an address was not paid, when the roster differs from the announcement, or when the same transfers were already used for an earlier campaign. A human decides what to approve and what the next team should remember. The product never controls a wallet or sends public posts. The same team also takes general requests: a lead splits the work, teammates do their parts and the lead reviews the result.

![TAO Office team workspace](docs/screens/home.png)

[Narrated demo · 170 s](docs/TAO-Office-EN.mp4) ([captions](docs/TAO-Office-EN.srt)) · [75-second demo · prior interface](docs/TAO-Office.mp4) · [Pixel office](docs/screens/pixel-office.png) · [Phone](docs/screens/phone.png) · [Profile](docs/screens/profile.png) · [Meeting](docs/screens/meeting.png) · [Ten seats](docs/screens/ten-seats.png) · [Review](docs/screens/campaign.png) · [Track 3 assessment](docs/JUDGING.md)

[Screen review in Korean](docs/UX-REVIEW.ko.md) · [Assignment from chat](docs/screens/mobile-chat.png) · [Meeting notes](docs/screens/pixel-meeting.png)

Type a request in **업무 공간** and choose the recipient in the composer. **대화** opens a conversation. **업무 지시** assigns a task. In demo mode the task starts on submission. A live assignment requires a separate review. Choose **팀 회의** to take the draft into a meeting. Click a name to talk, or the arrow beside it for the profile. The office map is optional.

[Full conversation](docs/screens/conversation.png) · [Assign work](docs/screens/assign.png) · [Review the result](docs/screens/task-result.png)

Choose **팀 업무** to hand a request to a lead. The lead splits it into two to four steps, each owner works in turn with the earlier results, and the lead reviews the outcome before it reaches 결재함. In demo mode the plan and the review follow fixed role rules, and each output is a draft built from the request, with unknown facts left as visible placeholders. No outside source is read, with one exception: when the request names a transaction hash, the on-chain teammate reads it on Base through the public SN19 RPC, which needs no key. In live mode the lead plans and reviews through SN64, an owner who holds SN22 or SN13 receives search results first, and the lead can send one step back once. The run continues after its panel closes, saves after every step and resumes after a failure or a reload. It runs in the browser, so it stops when the tab closes.

[Team request](docs/screens/team-request.png) · [Run in progress](docs/screens/team-run.png) · [Reviewed result](docs/screens/team-result.png)

**Check real transfers without a key.** In Campaign check, **Check real records** (실제 자료 대조) works in every mode, including the standalone demo. The browser reads the public SN19 (Blockmachine) RPC itself. Enter a payer, a roster and up to 12 transaction hashes, or press **Load a live payout from Base** to fetch a batch USDC transfer that just happened and reconcile it address by address. **Add a winner who was not paid** then shows the check holding the all-paid notice on real chain data. Only transaction hashes leave the device. The notice uses fixed wording because no model is involved. Without a key the RPC returns receipts of any age but block headers only for about the last 10,000 blocks, so an older transaction is reconciled without a block time. Question analysis (SN13), official terms (SN22), AI-written copy (SN64) and stored rules (SN75) still need live mode and keys.

[Real payout loaded](docs/screens/chain-confirmed.png) · [Missed winner caught](docs/screens/chain-held.png) · [Start here](docs/screens/english-home.png)

**The announcement, the roster and the community are checked against each other.** In live mode, give the official domain or the link of the announcement. SN22 extracts the page and SN64 reads its payout terms: prize levels, headcount, amounts and the total. A figure is kept only when the page itself shows it, so a number the model made up never reaches the comparison. The roster is then compared with those terms amount by amount, and a difference holds the all-paid notice until you write why. SN13 posts that say a payout has not arrived are counted next to the result. When such a post names a wallet on the roster, that row shows what the chain says: paid, partly paid or no receipt. The roster never leaves the browser. The server sends a short mark for each wallet named in a post, and the browser matches it. The sample case shows the same view with a post that names A10.

[Terms of this hackathon, read live from its page](docs/screens/live-terms.png) · [Subnets and conventional services, side by side](docs/COMPARISON.md)

Focus a task and press Space to preview it. Use the arrow keys to read the next item or Esc to close it. Open a team member to read a document beside their queue and prepare a follow-up. In the pixel office, select a desk to filter pending reviews or resume an unsent brief. Drafts last until reload. In chat, you can delegate selected checklist items to a teammate. Approval covers the entire reply. In meetings, save a quote and record an owner and a due date in the minutes. Assigning the task is a separate action.

**Prototype validation.** All five subnets have answered for real through the product ([real runs](evidence/live-subnets.txt), [film](docs/TAO-Office-EN.mp4)). In live mode Data Universe (SN13) collects posts from X, Desearch (SN22) finds official terms and sources, Blockmachine (SN19) reconciles real Base USDC transfers, Chutes (SN64) plans, writes and reviews, and Hippius (SN75) keeps the approved record and returns its rule to the next campaign. SN19 needs no key and also works in the standalone demo. To repeat the others, put your keys in `.dev.vars` and run `npm run build && npm run live:local`, which listens on this machine only. SN13 accepts HTTP/2 only, so it needs a network that carries it. Twenty calls to each of SN19, SN22 and SN64 and ten to SN75 all succeeded through the product's routes ([numbers](docs/COMPARISON.md)). These were integration runs on public transactions. The terms-reading step was run on the hackathon's own page. The example event, Orbit Days, is synthetic. No hackathon submission, traction or prize is claimed.

[Technical evidence and live test plan](docs/EVIDENCE.md) · [Cost, speed and reliability against conventional services](docs/COMPARISON.md) · [Pitch and pilot plan](docs/PITCH.md) · [Submission checklist](docs/RELEASE.md) · [한국어 가이드](docs/KOREAN.md)

## Shape system

Every border, frame and button follows one set of rules in `app/craft.css`. The older stylesheets sit in a CSS layer (`app/legacy.css`), so these rules apply everywhere without a specificity contest.

- Corners are square. A filled control loses its corner pixel, the way the office sprites are drawn.
- A container has no outline. Three neutral tones say what sits on what.
- Only a place you type in has a border.
- Buttons carry no hue: paper for the one main action, a tone for the rest, underlined text below that. Colour is kept for state: mint is done or live, amber needs attention, red is destructive.

[Before and after](docs/screens/design-before-after.png)

## English interface

A browser that is not set to Korean opens the office in English. Add `?lang=en` or `?lang=ko` to force a language, or switch under **More** in the sidebar and in **Settings**. Korean remains the source language and the default for Korean browsers.

The anonymous office is kept separately for each language, so English starts with English teammates, sample tasks and scripted demo replies. Stage, mode and date values are stored in one form and translated for display. Team tasks, meetings and reviews write their records in the language of the office. In live mode staff are asked to answer in English.

Messages returned by the server are translated when they arrive. An office created in Korean keeps its Korean names and records when viewed in English, and text written by a model or quoted from a source stays in its own language.

[English home](docs/screens/english-home.png) · [Chat](docs/screens/english-chat.png) · [Team task](docs/screens/english-team-run.png) · [Review](docs/screens/english-review.png)

## Try the product

The [public demo](https://mycyi1994-hash.github.io/TAO-OFFICE/?lang=en) is the standalone build published from `main` by the Pages workflow. It has no backend and no keys. Everything in it is demo data except the on-chain checks, which read public Base data through the SN19 RPC when you start one. Use [`?lang=ko`](https://mycyi1994-hash.github.io/TAO-OFFICE/?lang=ko) for Korean.

1. Open **More** next to Settings in the left sidebar and choose **English tour**, or add `?tour=en` to its URL. The standalone demo also runs in an ordinary browser with JavaScript enabled. No keys are needed for the synthetic tour.
2. Select **Check transfers**, then compare **Exact match**, **Double payment** and **Repeated receipt**. Look at the differences between 100 USDC total, 90 USDC credited and 8 exact amounts. The total for a repeated receipt drops to 90.
3. Switch off SN19. The evidence disappears and review is blocked. Restore SN19 and expand **Public RPC verification** for a separate, saved observation. In a signed-in server session or the restricted preview, open the mode button at the top right (Subnet settings, 서브넷 설정) and run a new public read.
4. Review the draft and approve the progress update. Observe the UTC and KST rule on the next notice. The exercise adds a sample record to this office. It sends no campaign data to third parties.
5. Return to the office. Open a profile to chat, edit instructions or delegate. Search with Ctrl/⌘ K, use the arrow keys to select a result and press Enter. Click 픽셀 오피스 for seating. New anonymous offices include removable examples. The office opens in English or Korean by browser language. Use **Campaign check** (캠페인 점검) under Tools for the full review flow, including CSV, per-event evidence, source links, run JSON and approval history.

## Quick preview

Use Node 24. After `npm ci && npm run build`, run `npm run preview` on a trusted machine. The preview binds port 3000 on all interfaces, uses local browser storage and allows a fixed, rate-limited public Base read. It has no D1 binding, login or paid provider keys. Stop it when finished. To run the UI suite, use another terminal with Chromium installed and run `npm run offline && APP_URL=http://127.0.0.1:3000/ npm run test:browser`. Set `CHROME` to the browser executable if it differs from /usr/bin/chromium. `npm run test:live` drives live mode on the same preview with every provider replaced by a local double. It checks mode switching, a reply cut off at the length limit, recovery after a failed speaker or summary and a live team run with search, failure and rework. `npm run test:team` runs team work in demo mode, including a revision request and a reload halfway. `npm run test:english` opens the app with an English browser, walks the main screens and the campaign check, and fails on any leftover Korean. `npm run test:chain` runs the real-transfer check in the preview and in the standalone file against a stand-in for the public RPC, and fails if the page contacts any other host. The narrated video is rebuilt with the scripts in `scripts/demo-video`.

## Local development

Use Node.js 24 and npm 11. This revision was tested on Linux with Node 24.22.3. Modern Chromium is recommended. Run the following from the extracted project directory.

```sh
npm ci
npm run db:local
npm run dev
```

Open [the local app](http://127.0.0.1:5173/) and then [sign in locally](http://127.0.0.1:5173/signin-with-chatgpt?return_to=%2F). Keep the same hostname. Portable development simulates one identity on loopback and uses local D1-compatible storage. It does not provision remote resources. The first visit without login uses browser storage. Anonymous and signed-in offices are separate. Export a backup before changing storage.

```sh
npm run lint
npm run typecheck
npm test
node scripts/compare.mjs
npm run offline
npm run build
```

The offline build writes `outputs/TAO_Office_Demo.html`. Open it directly from disk. Its content security policy allows one outside host, the public SN19 RPC, which is contacted only when you start an on-chain check. The UI, drawing code and fixed data are embedded. Do not use real campaign data in a demo. A browser may restrict clipboard or storage on local files.

`npm start` launches the built worker through local Wrangler. It does not reproduce hosted sign-in. Use `npm run dev` to try the loopback identity. The hosting manifest in the portable release declares a local DB binding and omits the original project identifier. Production authentication requires the trusted Sites proxy, or a replacement authentication integration. Never expose the worker directly to untrusted identity headers.

## Optional service configuration

For local development, copy `docs/dev.vars.sample` to `.dev.vars` in the project root and fill only the values you control. Restart the dev server. Leave optional fields empty when unused. These values belong on the server. Keep them out of chat, client code, localStorage, source control, screenshots and the release archive. A service may charge per request. The public proof checker uses the unkeyed route.

| NetUID | Provider | Configuration | Product effect |
| --- | --- | --- | --- |
| 13 | Data Universe | `MACROCOSMOS_API_KEY` | Groups X questions by topic for the FAQ, counts posts about a missing payout and marks the roster row a post names |
| 22 | Desearch | `DESEARCH_API_KEY` | Retrieves documents from a chosen hostname, or the announcement you link, for owner review |
| 19 | Blockmachine | Public Base RPC, optional `BLOCKMACHINE_API_KEY` for receipt checks | Supplies finalized native USDC transfer evidence |
| 64 | Chutes | `CHUTES_API_KEY`, `CHUTES_MODEL`, optional `CHUTES_ALT_MODELS` | Runs staff conversations, reads the payout terms from the announcement and drafts the notice |
| 75 | Hippius | `HIPPIUS_ACCESS_KEY`, `HIPPIUS_SECRET_KEY`, `HIPPIUS_BUCKET` | Writes and rereads an approved record, restores the rule, creates an optional expiring report link |

Choose **서브넷 연결 → 실시간 모드**. Configuration badges show available settings. They cannot certify a completed call. Requests that fail do not fall back to generated examples. Allow only suitable models, use a private S3 bucket and apply your own spending limits. An agent is a configurable software role within one owner's workspace.

## Code map

| Path | Purpose |
| --- | --- |
| `app/floor/`, `app/room.tsx` | Pixel desks, seated portraits, three Seoul views, seating, motion and meeting controls |
| `app/people.tsx`, `teamForms.tsx` | Hiring, direct messages, meetings and delegated work |
| `app/lang.ts`, `english.ts` | Interface language, display labels for stored values, English templates, sample tasks and demo replies |
| `app/flow.ts`, `flowRunner.ts`, `teamRun.tsx` | Team run: plan, steps, review, one rework round, resume. `flow.ts` has no browser or provider access |
| `app/campaign.tsx`, `audit.ts`, `studio.ts` | Research, integer accounting, approval conditions and evidence index |
| `app/records.tsx`, `reviewData.tsx`, `admin.tsx` | Human review, exports, archive handoff and backup |
| `app/api`, `lib/access.ts` | Worker routes, scoped state, conflict handling and daily limits |
| `lib/providers.ts`, `lib/vault.ts` | Provider requests, receipt filtering and archive readback |
| `drizzle`, `db` | Office state and accounting for requests |
| `tests`, `scripts` | Offline tests, stress workloads, comparison, proof checker and build tooling |

## Pixel office

Use **픽셀 오피스** in the sidebar or open the web app with `?office=1`. Select a desk to see the person, role and current assignment. Unsent briefs stay with each selected person until you start the work or reload. Choose **새 업무** in the sidebar for a team brief. Open **공간 설정** and pick two people under **자리 배치** to exchange seats. A phone can pan across the floor or fit the whole scene. Morning, dusk, night and motion preferences are local to the browser.

[Five-person office](docs/screens/pixel-office.png) · [Mobile roster](docs/screens/pixel-phone.png) · [Meeting participants](docs/screens/pixel-meeting.png) · [All ten seats](docs/screens/ten-seats.png)

## Scope and attribution

This is a new application built for the hackathon concept, with AI-assisted development. [Moat AI](https://www.moatai.io/) informed the idea of treating staff roles, delegation, review and organizational memory as product interactions. The application code, campaign workflow and pixel scene were developed independently. No affiliation, endorsement or reused Moat artwork is implied.

The project uses the Sites Vinext starter for framework wiring, identity, local tools, bindings and build configuration. It includes React, Vinext, Vite, Cloudflare Workers, D1, Drizzle, Zod, Lucide icons and starter dependencies. Consult the lockfile, vendor notices and upstream licenses before redistribution. The Seoul scene and staff portraits were generated for this workspace. Pretendard ships with its [font license](public/Pretendard-LICENSE.txt). The application source is released under the [MIT License](LICENSE). Third-party packages, the vendored stylesheet and the font keep their own licenses.
