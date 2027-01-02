# Subnets and conventional services, side by side

Measured on 2 January 2027 (UTC). Prices of other services are list prices read on the same day. This page says what was measured, what was only read from a price list, and where the subnets are worse.

## What one campaign closeout uses

One closeout in live mode: collect questions, find the announcement, read its terms, reconcile the transfers, write the notice and keep the approved record.

| Step | Subnet | Calls | Time, measured | Cost |
| --- | --- | --- | --- | --- |
| Questions and posts about missing payouts | Data Universe, SN13 | 2 requests of up to 10 posts | 9.0 s for both, in parallel | Not charged to the trial credit in a way the API reports. List price about $0.15 per 1,000 posts¹, so about $0.003 |
| Announcement and its text | Desearch, SN22 | 1 search, up to 2 page extractions | 2.1 s for a search, 3.7 to 3.9 s with extraction | $0.004, charged and reported by the API |
| Payout terms read from the announcement | Chutes, SN64 | 1 reply, 883 tokens | 2.4 to 2.9 s | $0.0003 at most² |
| Transfers against the roster | Blockmachine, SN19 | 2 reads, then 2 for each transaction | 0.8 s for one transaction | $0, public endpoint without a key |
| Notice and FAQ | Chutes, SN64 | 1 reply, 562 tokens | 2.5 to 3.0 s | $0.0002 at most² |
| Approved record, stored and read back | Hippius, SN75 | 1 write, 1 read | 0.8 to 2.8 s | $0 within the free 2 GiB |
| **One closeout** | five subnets | | **about 16 s of machine time**, the first three lookups in parallel | **about $0.008** |

¹ From the provider's site as returned by a web search. We could not open the page, so treat it as unverified.
² 1 token costs at most the output price, $0.29 per 1M tokens, for `google/gemma-4-31B-turbo-TEE`. Input is $0.095 per 1M. Both come from the Chutes model list API.

## How reliable the calls were

`node scripts/bench-subnets.mjs 20` sends every call through the product's own routes. The [full output](../evidence/subnet-bench.txt) is in the repository.

| Subnet | Call | Succeeded | Median | 95th percentile |
| --- | --- | ---: | ---: | ---: |
| SN19 Blockmachine | Public check of one finalized USDC transfer, 5 RPC reads | 20 of 20 | 0.47 s | 0.93 s |
| SN22 Desearch | Web search, 10 results | 20 of 20 | 2.05 s | 2.96 s |
| SN64 Chutes | One short reply, 270 tokens | 20 of 20 | 1.53 s | 1.99 s |
| SN75 Hippius | Store one record and read it back | 10 of 10 | 2.81 s | 8.70 s |
| SN13 Data Universe | Posts from X for one word, from the owner's computer | 7 of 11 | 8 to 14 s | |

SN13 is the weak one. Its gateway accepts HTTP/2 only. Seven requests for 10 posts answered, each in 8 to 14 seconds. The four that did not answer within 45 to 90 seconds were wider: one word over a week (twice), 50 posts, and 100 posts. A week-long request did answer once, in the product run. The adapter therefore asks for the last day first and treats the wider range as optional.

## The same steps on conventional services

We did not run these services, so this table compares list prices and access only. It makes no claim about their speed.

| Step | Conventional service | List price | For one closeout | Access |
| --- | --- | --- | --- | --- |
| Posts from X | X API, pay per use | $0.005 per post read³ | $0.10 for 20 posts | Developer account and approval |
| Web search | Brave Search API | $5 per 1,000 requests³ | $0.005 | Account and key |
| | Tavily | $0.008 per credit³ | $0.008 | Account and key |
| | Google Custom Search JSON API | $5 per 1,000 queries³ | | Closed to new customers³ |
| Small model | OpenAI, cheapest general model | $0.10 in, $0.50 out per 1M tokens³ | $0.0007 at most | Account and key |
| | Anthropic Claude Haiku 5.5 | $0.10 in, $0.50 out per 1M tokens⁴ | $0.0007 at most | Account and key |
| | Google Gemini Flash-Lite | $0.30 in, $2.50 out per 1M tokens³ | $0.0036 at most | Account and key |
| Base RPC | Alchemy, Infura | Free tiers, then paid plans³ | $0 | Account and key |
| | Base public endpoint | Free, "rate limited, and best effort"³ | $0 | No key |
| Object storage | AWS S3 Standard | $0.023 per GB a month³ | about $0 | Account |
| | Cloudflare R2 | $0.015 per GB a month³ | about $0 | Account |
| **One closeout** | | | **about $0.11**, nearly all of it X posts | four or five accounts |

³ As returned by a web search of the vendor's page on 2 January 2027. We could not open these pages from the test environment. Sources: [X API pricing](https://docs.x.com/x-api/getting-started/pricing), [Brave](https://api-dashboard.search.brave.com/documentation/pricing), [Tavily](https://docs.tavily.com/documentation/api-credits), [Google Custom Search](https://developers.google.com/custom-search/v1/overview), [OpenAI](https://developers.openai.com/api/docs/models/gpt-6-luna), [Gemini](https://ai.google.dev/gemini-api/docs/pricing), [Alchemy](https://www.alchemy.com/pricing), [Infura](https://www.infura.io/pricing), [Base](https://docs.base.org/get-started/connect-to-base), [AWS S3](https://docs.aws.amazon.com/solutions/latest/live-streaming-on-aws-with-amazon-s3/cost-example-1.html), [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/).
⁴ Read directly from the [Anthropic pricing page](https://platform.claude.com/docs/en/about-claude/pricing).

Desearch prices were read directly from [its pricing page](https://www.desearch.ai/pricing): search $0.30 per 1,000 results with at least 10 billed, extraction $0.50 per 1,000 pages. They match what the API charged.

## What the subnets change

- **Anyone can check the chain.** The Blockmachine endpoint answers a browser without a key. That is why the [public demo](https://mycyi1994-hash.github.io/TAO-OFFICE/?lang=en) can reconcile a real payout with no backend, and why a partner can repeat the check without an account.
- **Posts from X cost about a thirtieth.** At list prices, 20 posts are about $0.003 through SN13 and $0.10 through the X API, and SN13 needs no developer approval. This is the only large price gap.
- **Search and the page text come from one service.** Desearch returns sources and extracts the chosen page for $0.004, less than a search alone on Brave or Tavily.
- **The model runs in a trusted execution environment.** The Chutes model list marks `gemma-4-31B-turbo-TEE` as confidential compute. Its output price is about 40% below the cheapest closed models listed above. At this size the saving is a fraction of a cent, so the reason to use it is where the text is processed, not the bill.
- **The approved record is read back by its hash.** The record's name is the SHA-256 of its content, and the app compares the two after every read from Hippius.

At list prices one closeout is about $0.008 on the five subnets and about $0.11 on conventional services. Both are small. The difference that matters to a small team is access: one keyless read and pay-as-you-go keys, against four or five accounts and an approval.

## Where the subnets are worse

- **SN13 is slow and narrow.** 9 to 14 seconds for 10 posts, no answer for wider requests, HTTP/2 only. A direct X API call is very likely faster. We did not measure it.
- **SN75 has a long tail.** One store and read took 8.7 seconds at the 95th percentile.
- **SN22 ranking is noisy on large sites.** A search limited to one domain did not always put the announcement in the first two results, so the operator can name the announcement by its link. Extracting a page for the first time took 13 to 20 seconds twice.
- **Keyless SN19 dates only recent blocks.** Headers are served for about the last 10,000 blocks. An older transfer is reconciled from its receipt and reported as not dated.

## Method

- Times are wall-clock times of the product's routes on a local server (`npm run live:local`), including the worker and the adapter. SN13 was measured from the owner's computer because the test environment cannot carry HTTP/2 to outside hosts.
- The closeout numbers come from the runs in [live-subnets.txt](../evidence/live-subnets.txt) and from reading the terms of the [hackathon's own page](https://www.hackquest.io/hackathons/2026-Bittensor-Global-Hackathon) three times.
- No field comparison with an operator's current workflow has been made. That is the pilot in the [pitch](PITCH.md).
