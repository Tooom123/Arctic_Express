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

- [x] **Project choice**: Creemable.ai, a training ground for prediction agents (decision of all 3, see [IDEA.md](IDEA.md)). ZERO × PROSPECTOR dropped.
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

## 6. HARNESS — decisions and findings (2026-12-03)

- [x] ~~BLOCKER: `VERDA_INFERENCE_API_KEY` empty~~ resolved 13:40 (key in the gitignored `.env` only).
- [ ] **Verda: can the hackathon tenant get more than 100 requests / minute?** Measured from the `x-ratelimit-*` headers: 100 requests and 3M tokens per minute per tenant. A markets dev run made 392–579 LLM calls (v1, v2, v3), so the quota alone sets a floor of about 4–6.5 minutes per run (our 3-minute target holds only without an LLM). Two parallel runs at step parallelism 13 got 429 "tenant rpm" on every call before the client-side gate (`data/demo/rate-limited/`).
- [x] **API differs from what we assumed: `glm-5-4` and `kimi-k3-1-pro` are reasoning models on Verda.** They return `reasoning_content` and count it against `max_tokens`: with `max_tokens: 20` both return `content: ""` and `finish_reason: "length"` (`completion_tokens_details.reasoning_tokens` = 20). Fix in `src/lib/llm/client.ts`: `REASONING_MODELS` get +4096 tokens of headroom on any `max_tokens`. After the fix all three models pass chat, tool calling and JSON mode (`data/demo/llm-check.json`).
- [x] **Price source**: Yahoo Finance public chart endpoint (daily adjusted closes, sampled weekly, close on or before each step date). Crypto cross-checked against Coinbase Exchange candles: max gap 0.10% (BTC), 0.06% (ETH). CoinGecko's range endpoint now answers 401 without a key, so it was dropped. Reproducible: `npm run fetch-prices`.
- [x] **Step calendar**: a step D is played if D + stepDays ≤ period end (its outcome is known inside the period). markets: 13 dev steps, 8 holdout steps; mini: 4 + 4 (dev 2025-09-02 → 09-30, holdout 2025-10-01 → 10-29). MONEY bills on the same calendar (`src/bench/dates.ts`).
- [x] **Research budget** `maxToolCallsPerStep` applies **per item and per step** (the demo agent runs one conversation per item so the 10 items of a step run in parallel). `submit_decision` does not consume it. External (pull-mode) agents get a pooled budget of 6 × items per step.
- [x] **Attempt penalty** counts every finished dev run of the lineage (agentId × benchmark), whatever the config version: v1 and v2 of `demo` share a lineage.
- [x] **Report certificate**: the orchestrator emits an unsigned report (summaryHash only); MONEY settles and signs (docs/MONEY-API.md). The CLI signs locally when `RUN_SIGNING_SECRET` is set.
- [x] **Recommendations fallback**: when TIME's `recommend()` fails or is unavailable, the harness emits up to 3 rule-based recommendations (labeled "(rule-based)" in `why`), always inside `AgentConfigPatch` bounds.
- [x] **Local LLM** (`LLM_PROVIDER=local`, Ollama) is wired for offline pipeline tests only. qwen3:4b on a laptop is far too slow for parallel runs (one call ≈ 1-2 min with 20 parallel requests) and its results are never used as demo numbers.

### boat — decisions and findings (track SHOW, 2026-12-03)

- [x] **API vs docs** (trust the API): a fork of a just-created sandbox answers `409 fork_failed` "Fork needs a completed snapshot"; wait for `snapshotAvailable: true` on `GET /sandboxes/:id` (automatic snapshots about every minute, a stop also makes one). `src/exec/boat.ts` waits for it before forking.
- [x] Right after `PUT /sandboxes/:id/network` the policy reads `status: pending, pendingReason: host`, yet DNS already refuses blocked names (`curl: (6) Could not resolve host: www.google.com`). Policies passed at create / fork time read `enforced`. We always pass the policy at create / fork time.
- [x] Blocked hosts fail at DNS (curl exit 6); allowed hosts (the tunnel host, `inference.verda.com`) resolve and answer.
- [x] The GitHub repo answers 404 to anonymous clones (private for now): `infra/boat/setup.ts` falls back to uploading `git archive <pinned commit>` (`PUT /sandboxes/:id/files`, base64, ≤ 5 MiB; ours is 418 KiB).
- [x] Node: the boat image ships Node 24.22 (nvm also has 22); our `engines` is `>= 22`, so we keep 24 and install nothing.
- [x] **APP_URL from a VM**: ngrok tunnel to the laptop's `npm run dev` (cloudflared not installed). The tunnel host is the only app entry in the allow list; the worker sends `ngrok-skip-browser-warning`.
- [x] **Which runs go to a VM**: pull mode needs the run account's `hs_` key and the API only stores its hash. `EXECUTOR=boat` sends an external run to a VM when its key was registered (`registerWorkerKey`); hosted runs keep executing in-process (the orchestrator owns their state). Proposal for later (MONEY's files): accept a short-lived run token signed with `WORKER_TOKEN_SECRET` on the pull routes, so any run can go to a VM.
- [x] Secrets never reach a VM's disk: VMs are created with `noEnv: true`; the `hs_` key goes on the worker's stdin and the Verda key in the command `env` (neither is saved in boat's command history).
- [ ] **For MONEY** (seen while testing): (1) `POST /api/v1/runs` without enough credits answers **500** `CREEM_PRODUCT_ID_CREDITS_100 is not set` instead of 402 when the CREEM products are not bootstrapped; (2) with `RUN_SIGNING_SECRET` empty, `finalize` throws and runs stay in `scoring` forever; (3) an older `data/hindsight.sqlite` has an `agent_configs` table without `agent_id`, so `POST /api/v1/accounts` answers 500 (a fresh DB works).
- [x] **Keenable rate limit (measured)**: markets baseline dev run with the client cap at 16 req/s → 36 tool calls failed with HTTP 429 (26.9 s); at 8 req/s (`KEENABLE_MAX_RPS=8`) → 0 errors (40.2 s). Keep 8 req/s on our org key; the harness reports every 429 as a step_error and the agent continues.
