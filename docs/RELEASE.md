# Release checklist

Internal planning file · updated 1 January 2027 UTC. Verify [HackQuest's official event page](https://www.hackquest.io/hackathons/2026-Bittensor-Global-Hackathon), the logged-in submission form and [platform terms](https://www.hackquest.io/terms-of-service) before publication. Only the organizer can confirm eligibility and scoring.

## Urgent eligibility question

The proposal and working prototype checkpoints ended on December 9 and December 25 in the displayed schedule. Prior participation has not been confirmed. Checkpoint 3, Build in Public, runs into January 15. Aim for January 14 and check the form's exact time zone. The organizers state that rosters lock on January 19, 2027 at 23:59 UTC+8, which is January 20 at 00:59 KST. Use January 18 KST as an internal target and observe any earlier form deadline.

Draft for the organizer via the official event page. It has not been sent.

> Hi Federation team, we are preparing a new Track 3 entry. If our team missed the first two checkpoints, are we still eligible for judged prizes and community awards? Are late checkpoint submissions possible? What are the required post, tags, proof and exact deadline for Build in Public? We plan to show how SN13, SN22, SN19, SN64 and SN75 affect the product through their provider APIs. Would the Base RPC verification and the stored approval, readback and subsequent rule reuse count toward the multi-subnet bonus if demonstrated live? Thank you.

## Organizer-facing tasks

- [ ] Confirm registration, checkpoint status and written organizer guidance.
- [ ] Confirm all human members are 18 or older and meet the location, sanctions and affiliation rules. The entry has 1 to 5 humans. Each person joins only one team and project. Virtual employees have no bearing on team size.
- [ ] Confirm the project name, description and Track 3 selection. Disclose reused framework tooling, any earlier work and AI-assisted development accurately in the README and form. Do not reuse an award entry without the required substantial new work.
- [ ] Confirm the application license with the owner. The repository now carries the MIT License, the same choice as the owner's PROJECT-BANNS repository. It was added on 31 December 2026 as the default and has not been confirmed separately, so change it before submission if another license is wanted. Also confirm publication rights and provider terms. Preserve third-party notices.
- [ ] Review the public GitHub repository against the open-source requirement. Include source, setup instructions, technical documentation, reviewed license and reproducible sample. Remove secrets, account identifiers, private reports, deployment identifiers, personal details and unpublished materials.
- [ ] Complete the live five-service protocol using authorized data and accounts. All five services have answered for real through the product on public integration data ([real runs](../evidence/live-subnets.txt)). Still open: one run with all five together on a campaign the operator may inspect, and a record of how removing each provider changes the result. Confirm actual model, budget, storage permissions and source rights. The maximum published bonus for five meaningful integrations is 10. A configured endpoint or multiple models alone do not establish eligibility.
- [x] Public demo is on since 1 January 2027. The Pages workflow publishes the standalone demo from `main` at https://mycyi1994-hash.github.io/TAO-OFFICE/ (no backend, no keys; demo data except the on-chain checks, which read public Base data through the SN19 RPC when a visitor starts one). This address can serve as the Project URL until a server deployment exists.
- [ ] Review the public demo, the [narrated video](TAO-Office-EN.mp4) and the [pitch](PITCH.md) in a clean session. The owner-only prototype URL is not a public judging link. Verify the actual load, state isolation, spending limits and failure messages before widening access.
- [ ] Check the social showcase instructions and submit its evidence only after authorization. Do the same for final submission. Save confirmation in the private project. Track 1's testnet NetUID requirement is outside this Track 3 proposal.
- [ ] Keep payout addresses and KYC materials private. Confirm any payout process through the organizer.

## Checkpoint 3 · Build in Public

The official page asks for a post on X with the project name and track, the problem and current milestone, at least one visual, the tags @OTFederation @opentensor @HackQuest_ and the hashtags #Bittensor #2026BittensorGlobalHackathon #BittensorFederation. Paste the post URL into https://xsxo494365r.typeform.com/to/EJg4wU9k before 16 January 2027 (the schedule shows 15 January 23:59 UTC+8). Nothing has been posted.

Draft post (277 characters):

> Building TAO Office for the #2026BittensorGlobalHackathon, Track 3: Build with Subnets.
>
> AI ops team for Web3 payouts. Catches a winner paid twice and one left unpaid even when the total matches. PoC works.
>
> @OTFederation @opentensor @HackQuest_ #Bittensor #BittensorFederation

Suggested visual: a 15 to 30 second cut of the campaign check from the [narrated video](TAO-Office-EN.mp4), or the [four-subnet run record](screens/live-four-subnets.png).

Optional reply with the milestone and the repository link:

> Milestone: five subnets now answer for real inside the product. SN13 posts, SN22 sources, SN19 Base transfers, SN64 writing and review, SN75 stored rules. Nothing ships without approval.
>
> https://github.com/mycyi1994-hash/TAO-OFFICE

## Current release boundary

The prototype, offline exercise, evidence files, pitch and [narrated demo video](TAO-Office-EN.mp4) are ready for review. The source is available at [TAO-OFFICE](https://github.com/mycyi1994-hash/TAO-OFFICE). The standalone demo is published from `main` by the Pages workflow. No server deployment, external outreach, social post, vote, entry submission, purchase, prize claim or fund transfer is included. No user interviews or production load test have been conducted. The archive readback ran for real against a private Hippius bucket on 1 January 2027. The automated tests still use a local double.
