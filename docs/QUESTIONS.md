# Questions — open and settled

> Consolidated from [context.md §12](context/context.md), [sponsor_feasibility.md §7](context/research/sponsor_feasibility.md) and the official Hackiterate page ([hackathon-official.md](hackathon-official.md)).
> **Rule**: when an answer comes in (workshop, Discord, test), tick the box, write the answer and its source, and update `.env.example` if it changes a variable.

## 1. Settled by the official page

| # | Question | Answer | Impact |
| --- | --- | --- | --- |
| 1 | Round 1 time | **18:15**. 6 rooms of 8 teams: **1:30 demo + 1:30 pitch (3 min), then 1:30 of Q&A**. Top 2 per room → 12 finalists on stage at **20:00** (**2:30 sharp**). Top 40 announced at 21:00. | Prepare **two** formats: round 1 and final (2:30 all in) |
| 2 | What to submit | 2-min video **on YouTube** (mandatory), short description, **public** GitHub repo, before **18:00**. Judged on the live presentation, not the video. | Video = simple screen recording |
| 3 | Rubric | 5 × 20: technical execution, CREEM + Keenable integration, business logic, creativity, demo. Sales / traction: 0 points at the Ground Hack. | No real sales needed |
| 4 | Verda | €10,000 in credits for the top 3 (10k / 5k / 2.5k). Verda must run part of the product; document the process; post a summary on their Discord. Code **ARCTIC-EXPRESS-2026**. Ground Hack only. | Our LLM layer runs on Verda Inference |
| 5 | Workshop times | CREEM **10:30**, Keenable **11:30**, AWS 13:00 (Design Factory), boat 14:00, Verda 15:00 | — |
| 6 | Anthropic credits | $100 / participant, active Thursday 08:00 to Sunday 23:59 (Helsinki time) | Emergency fallback only |
| 7 | boat challenge | Judged by Kirill **before 18:15** on Thursday; 50% technical depth / 50% demo; numbers + baseline + replayable script | Optional |
| 8 | Discord link | Official: **https://discord.gg/yFFDfuJAf** | Use this one |

## 2. Open — CREEM

- [x] **Customer Credits work with our test key** (tested 2026-12-03, `scripts/creem-smoke.ts`): customer → account (`cca_…`) → credit → debit → `insufficient_balance` (422, balance unchanged) → reverse → entries. Same `idempotency_key` returns the same transaction (no double credit). Meters / usage-based billing not tested (not needed: we debit explicitly).
- [ ] Is the **Sell to AI Agents** marketplace (`seller_access`) open to hackathon teams? Which autonomous purchase flow is actually enabled?
- [ ] Partial refunds: `reverse` cancels a whole transaction; is `credit` the right way to refund a difference? Behavior of `credits.reversed` in test mode?
- [ ] Exact names of the credits webhooks (`credits.granted`, `credits.consumed`, `customer_credits.exhausted`?)
- [ ] Auto-refill of a credits account: available by API?
- [ ] Rate limits in test mode?
- [ ] **How do the judges check the CREEM integration?** (dashboard, transactions, ledger?)

## 3. Open — Keenable

- [x] **Time Machine** enabled on our key: search, fetch and versions answer 200. Parameters: `{ query, as_of, max_results }` and `{ urls, as_of }`. 0 of 600 test results captured after `as_of`.
- [x] **Index coverage** of 2024-2025 for financial news: 50 results per query at 2024-04, 2025-01, 2025-07 and 2025-10 (Time Machine search). Most recent capture 1-4 weeks before `as_of`.
- [ ] **Terms of use**: the terms limit the API to personal / internal use and forbid repackaging outputs as an API for third parties. Can an external agent bring **its own Keenable key** (BYOK) to our sandbox? Otherwise, is an agreement possible (we bring them fund customers)? Can we show the Keenable logo? (see [ui/keenable-ui.md](ui/keenable-ui.md))
- [ ] Are **tweets / X posts** in the index? Reddit, HN, Substack?
- [ ] **Rate limits** of our keys during the hack (10 req/s per org?) and credits offered?

## 4. Open — team

- [x] **Project choice**: HINDSIGHT, a training ground for prediction agents (decision of all 3, see [IDEA.md](IDEA.md)). ZERO × PROSPECTOR dropped.
- [ ] Who takes TIME and MONEY? Emile takes HARNESS + SHOW (see [TRACKS.md](TRACKS.md)).
- [ ] **Price data source** for the asset universe (free, credited).
- [x] Benchmark periods: default dev 2025-07-01 → 2025-09-30, holdout 2025-10-01 → 2025-11-30 (M2 may adjust).
- [ ] **14:30 milestone**: does the autopilot's final version beat v1 on the hidden period?
- [ ] Real knowledge cutoffs of the Verda models (bonus: memory premium).
- [ ] Demo hosting: boat VM with a public address (§16.1) — public URL for CREEM webhooks.
- [x] boat + Verda arena are part of track SHOW (Emile), running in parallel from now.
- [x] **boat ARCTIC code redeemed**: standard tier, 300 active sandboxes, ~2,777 VM hours included.

## 5. Open — boat

- [x] REST base URL `https://boat.dev/api/v1`, bearer auth, TypeScript and Python SDKs, CLI (docs: https://docs.boat.dev/llms.txt).
- [x] **Outbound restriction is native**: network policy `open` / `deny` / `allow` list of domains and IP ranges, enforced on the host, even against root.
- [ ] Fork and snapshot speed in seconds (to measure in `boat-bench.ts`). Max parallel: 300 active, 30 creations / minute.
- [ ] Each sandbox has a public IPv4 and `boat host` publishes a port: check HTTPS for the CREEM webhook URL.
