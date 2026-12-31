# TAO Office

**A virtual operations team for Web3 campaign closeout**  
2026 Bittensor Global Hackathon · Track 3

## Short submission text

A community team promises ten rewards of 10 USDC. The sender spends exactly 100 USDC. Can the team announce that everyone was paid?

TAO Office catches the case where one address received 20 and one received zero. A campaign owner puts together a virtual team, delegates the review and gets a decision tied to the original terms, public transfers and participant questions. The app calculates the amounts. The editor prepares a bilingual update and an FAQ. The owner reviews the evidence, approves the wording and carries a correction into the next campaign.

The owner can also hand a whole request to the team. A lead splits it into steps, each teammate does a part with the earlier results, and the lead reviews the outcome before it reaches the owner's approval inbox. In live mode the plan and the review run on Chutes and research steps search through Desearch. The interface is available in English and Korean.

The payout check also runs on real chain data with no key. The browser reads the public Blockmachine (SN19) RPC directly, so the public demo can load a batch USDC payout that just happened on Base, reconcile it address by address and hold the notice when a listed winner was not paid.

The product connects five distinct service roles. Data Universe supplies questions, Desearch supplies first-party terms, Blockmachine supplies the ledger evidence, Chutes drafts the text and Hippius can restore an approved rule in a later session. Every service changes a visible result. The prototype includes a public RPC observation and a deterministic interactive demo. Four credentialed integrations still require live acceptance testing.

## Who buys it

Start with one-to-five-person Web3 teams and small agencies that run recurring community giveaways with a partner. They already have the terms, a roster and payment evidence, but the person writing the final notice may never see the transfer logs. A useful first outcome is a partner-accepted report with a precise explanation of the unresolved rows.

## First 30 days after a pilot is authorized

1. Recruit five campaign operators through hackathon and community partners. Ask each for one historical event they have permission to replay. Start with anonymous labels. Record the existing workflow and time spent on the last report.
2. Compare the existing workflow with TAO Office on the same examples. Have a separate reviewer check each payment conclusion. Capture missing evidence, corrections, time to approval and actual service charges.
3. Ask operators to return for a second campaign and bring back an approved rule. Test whether at least three of the five use it twice. Reject any workflow that produces an incorrect final announcement.
4. Test willingness to pay for a team subscription or a per-campaign closeout fee. The free sample supports discovery. The proposed paid feature is repeatable closeout history, including permissioned reports and rule recovery. Set prices only after measuring provider costs and interviewing pilot users.

This is a proposed experiment. No customer count, revenue, signed partnership, live cost savings or conversion rate has been measured.

## Narrated walkthrough · 109 seconds

[TAO-Office-EN.mp4](TAO-Office-EN.mp4) with [captions](TAO-Office-EN.srt). Recorded from the production preview in demo mode. The real-transfer scene reads Base through the public SN19 RPC while recording, so its transaction differs on every take. The narration is synthesized on the recording machine.

| Time | On screen | Narration |
| --- | --- | --- |
| 0–11 s | English home with the team, the starters and sample tasks | TAO Office is an AI operations team for Web3 campaigns. You give the team a brief, they do the work on Bittensor subnets, and you approve the result. |
| 11–23 s | A request is handed to the team and runs step by step | Hand a request to the team. The lead splits it into steps. The researcher and the community manager each do their part, and the lead reviews the result before it reaches you. |
| 23–37 s | Step drafts built from the request, and the reviewed result | This recording runs in demo mode with scripted replies. In live mode, planning and review run on Chutes (SN64), and research steps search the web through Desearch (SN22). |
| 37–46 s | Review, a company rule, approval | Nothing leaves the office without approval. You can edit the result, request changes, or approve it and add a rule the team follows next time. |
| 46–56 s | Campaign check, exact match | Now the case this office was built for. A campaign promised ten people 10 USDC each, and the sender spent exactly 100. |
| 56–69 s | Double payment: A01 overpaid, A10 missing, notice held | But one address was paid twice and one received nothing. A check of the total would approve this. TAO Office checks every address and holds the notice that everyone was paid. |
| 69–84 s | Check real records: a live payout from Base, then a winner who was not paid | Now the same check on real chain data. One click loads a batch payout that just happened on Base, read through Blockmachine (SN19), with no key. Add a winner who was never paid, and the notice is held. |
| 84–90 s | Pixel office | The team sits in a pixel office, where you can see who is working and hand out the next task. |
| 90–109 s | Back to the home list | Today one subnet runs for real, even in the public demo, and four more are integrated and tested with simulated responses. The next step is a pilot with five campaign operators. |

The rule approved at 37–46 s is applied to the notices in the later scenes. To record again after a change, follow `scripts/demo-video/assemble.py`.

Before recording a live five-provider submission, run the full protocol in [EVIDENCE.md](EVIDENCE.md). Replace the status statement only with evidence from that run. The earlier [75-second captioned demo](TAO-Office.mp4) shows the previous interface. It distinguishes a live SN19 read from the synthetic campaign and four simulated providers. It has no audio.
