# TAO Office

**A closeout team for reward campaigns, with each teammate working on one Bittensor subnet**  
2026 Bittensor Global Hackathon · Track 3

## Short submission text

A community team promises ten rewards of 10 USDC. The sender spends exactly 100 USDC. Can the team announce that everyone was paid?

TAO Office catches the case where one address received 20 and one received zero. A campaign owner puts together a virtual team, delegates the review and gets a decision tied to the original terms, public transfers and participant questions. The app calculates the amounts. The editor prepares a bilingual update and an FAQ. The owner reviews the evidence, approves the wording and carries a correction into the next campaign.

The owner can also hand a whole request to the team. A lead splits it into steps, each teammate does a part with the earlier results, and the lead reviews the outcome before it reaches the owner's approval inbox. In live mode the plan and the review run on Chutes and research steps search through Desearch. The interface is available in English and Korean.

The payout check also runs on real chain data with no key. The browser reads the public Blockmachine (SN19) RPC directly, so the public demo can load a batch USDC payout that just happened on Base, reconcile it address by address and hold the notice when a listed winner was not paid.

The product connects five distinct service roles. Data Universe supplies questions and the posts that say a payout has not arrived, Desearch supplies the announcement, Blockmachine supplies the ledger evidence, Chutes reads the payout terms and drafts the text, and Hippius can restore an approved rule in a later session. Every service changes a visible result, and they check each other: the terms Chutes reads from the Desearch page are compared with the roster, and a wallet named in a Data Universe post is shown with its Blockmachine record. All five have answered for real through the product, in integration runs recorded in the [evidence file](../evidence/live-subnets.txt).

## Who buys it

Start with one-to-five-person Web3 teams and small agencies that run recurring community giveaways with a partner. They already have the terms, a roster and payment evidence, but the person writing the final notice may never see the transfer logs. A useful first outcome is a partner-accepted report with a precise explanation of the unresolved rows.

## Where it starts: the Bittensor ecosystem

The first users are close at hand. Subnet teams and hackathon organizers in this ecosystem pay rewards and prizes in stablecoins, and they announce the terms in public.

- This hackathon is an example. Its page promises prizes "via on-chain USDC transfer within 30 days of winner confirmation". Track 1 alone lists 13 payouts: 7,000, 2,000 and 1,000 USD for the first three places and 100 USD for each of 10 community winners. TAO Office read those terms from the page with SN22 and SN64 ([screen](screens/live-terms.png)).
- On 15 December 2026 a participant asked on the organizer's forum which chain the USDC prize is paid on, and wrote that no page states it ([post](https://www.hackquest.io/forum/f60f3802-f1b2-4300-b4a8-ecd090e39e3c)). The product's own SN22 search found that post. A closeout that names the chain, the payer and the transactions answers this kind of question before it is asked.
- The check reads native USDC on Base today. Another chain or asset is named as a gap, not silently accepted.

Figures from a web search on 2 January 2027, which we could not open from the test environment, so re-read them before quoting: Galxe reported about 73,000 campaigns and 31 million addresses by January 2025 ([Cryptonomist](https://en.cryptonomist.ch/2025/01/17/excellent-growth-of-the-super-app-galxe-users-increasing-and-new-web3-products/)). Payout mistakes are reported in public, for example an airdrop reversed after wrong distributions ([BeInCrypto, April 2025](https://beincrypto.com/bybit-reverses-paws-airdrop/)) and one delayed after allocation errors ([CryptoRank, October 2025](https://cryptorank.io/news/feed/0a0bb-aster-dex-pushes-back-aster-airdrop-after-allocation-mistakes)).

## Unit cost and a price to test

One closeout on the five subnets cost about $0.008 in provider charges and took about 16 seconds of machine time ([measurements and sources](COMPARISON.md)). The same steps at the list prices of conventional services come to about $0.11, nearly all of it posts from X.

| | Per closeout |
| --- | --- |
| Provider charges, measured | about $0.008 |
| Price to test in the pilot | $5, or $29 a month for a team with up to 20 closeouts |
| What the price has to cover | Hosting, support and the reviewer's time. Provider charges are under 1% of it |

The price is a hypothesis. Nobody has paid it. The pilot below tests it.

## First 30 days after a pilot is authorized

1. Recruit five campaign operators through hackathon and community partners. Ask each for one historical event they have permission to replay. Start with anonymous labels. Record the existing workflow and time spent on the last report.
2. Compare the existing workflow with TAO Office on the same examples. Have a separate reviewer check each payment conclusion. Capture missing evidence, corrections, time to approval and actual service charges.
3. Ask operators to return for a second campaign and bring back an approved rule. Test whether at least three of the five use it twice. Reject any workflow that produces an incorrect final announcement.
4. Test willingness to pay for a team subscription or a per-campaign closeout fee. The free sample supports discovery. The proposed paid feature is repeatable closeout history, including permissioned reports and rule recovery. Set prices only after measuring provider costs and interviewing pilot users.

This is a proposed experiment. No customer count, revenue, signed partnership, live cost savings or conversion rate has been measured.

## Narrated walkthrough · 166 seconds

[TAO-Office-EN.mp4](TAO-Office-EN.mp4) with [captions](TAO-Office-EN.srt). Recorded live on 2 January 2027, with waiting times shortened. The ten-winner case is sample data. The SN13 scene was recorded a day earlier on a second computer, before the terms-reading step existed. The narration is synthesized on the recording machine.

| Time | On screen | Narration |
| --- | --- | --- |
| 1–11 s | Home in live mode | TAO Office is an AI operations team for Web3 campaigns. You give the team a brief, they do the work on Bittensor subnets, and you approve the result. |
| 11–33 s | A research task runs on real replies | This run is live. Only the waiting is shortened. I ask why airdrop payouts get missed. The lead plans the work on Chutes (SN64). The researcher searches the web through Desearch (SN22). Every finding keeps its source, and the lead reviews the result. |
| 33–40 s | Review and approval | Nothing leaves the office without approval. You can edit the result, send it back, or approve it. |
| 40–51 s | Campaign check, sample data, exact match | Now the case this office was built for, shown with sample data. A campaign promised ten people 10 USDC each, and the sender spent exactly 100. |
| 51–67 s | Sample data, double payment, notice held, the post that names A10 | But one address was paid twice and one received nothing. A check of the total would approve this. TAO Office checks every address and holds the notice. A post from that winner, saying the reward never arrived, lands on the same row. |
| 67–79 s | SN13 lookup, recorded on a second computer | Back to live data, starting with what people say. Data Universe (SN13) collects recent posts from X. This part was recorded on a second computer. |
| 79–96 s | SN22 extracts the hackathon page and SN64 reads its prize terms | Next, the terms. I give the link of this hackathon's own page. Desearch (SN22) extracts it, and Chutes (SN64) reads the prize terms from that text: 7,000, 2,000, 1,000 and ten prizes of 100 dollars. |
| 96–113 s | SN19 transfers, the roster differs from the announcement, reason and confirmation | Blockmachine (SN19) matches every transfer on Base with the roster. This roster is a public payout, used here as a test, so it differs from the announcement. The office holds the notice until I write why and confirm it. |
| 113–127 s | SN64 notice, approval and a rule | Chutes (SN64) writes the notice from the checked facts only. The owner approves it, and adds a rule for next time. |
| 127–135 s | SN75 saves the record and returns the rule | Hippius (SN75) keeps the approved record and the rule. In the next campaign, the team fetches that rule. |
| 135–144 s | The next notice follows the rule and is held | The new notice follows it. And because these transfers were already used once, the office holds the all-paid notice. |
| 144–150 s | Pixel office | The team sits in a pixel office, where you can see who is working and hand out the next task. |
| 150–166 s | Home with the approved records | Five subnets, each with its own job, and every one of them answered for real. The next step is a pilot with five campaign operators. TAO Office, built for the Bittensor Global Hackathon, Track 3. |

To record again, see `scripts/demo-video/live-scenes.mjs`.

The earlier [75-second captioned demo](TAO-Office.mp4) shows the previous interface, from the time when only SN19 ran for real and the other four providers were simulated. It has no audio. The steps for a full run on a campaign you are allowed to inspect are in [EVIDENCE.md](EVIDENCE.md).
