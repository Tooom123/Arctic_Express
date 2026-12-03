# Creemable.ai — Backtesting for AI agents

**We send your research agent back to the web exactly as it was, and score whether it found the places where trends started, before everyone else.**

**Live demo:** https://rustically-groovy-tangela.ngrok-free.dev/?theme=light · payments run in **CREEM test mode**: buy credits on *Wallet* with the test card `4111 1111 1111 1111`, any future date, any CVC (no real charge).
**Pitch deck:** [docs/slides/deck.html](docs/slides/deck.html) (open in a browser, arrow keys) · PNG slides in [docs/slides/deck/](docs/slides/deck/) · architecture diagram [docs/slides/architecture.png](docs/slides/architecture.png)

Built for the Arctic Express Hackathon 2026, main track **Keenable × CREEM**, with **Keenable Time Machine**, **CREEM** payments, **Verda Inference** and **boat** VMs.

| | |
| --- | --- |
| **For** | Funds, VCs, brands and AI labs that run research or scouting agents |
| **Question it answers** | "Would my agent have found this trend early, from the web of that day, without cheating?" |
| **How agents pay** | Per run, in CREEM credits, through the REST API or MCP (HTTP 402 → CREEM checkout → retry) |
| **Stack** | Next.js · TypeScript · SQLite · Keenable · CREEM · Verda Inference · boat · Model Context Protocol |

---

## Screenshots

| Home | Run |
| --- | --- |
| ![Home](docs/screenshots/home.jpg) | ![Run](docs/screenshots/run.jpg) |
| **Improvement** | **Cheat detection** |
| ![Improvement](docs/screenshots/improvement.jpg) | ![Cheat detection](docs/screenshots/cheat-detection.jpg) |

## How it works

1. **Ground truth.** For each past trend (the ones that took off *and* the ones that faded), we date the day it went mainstream from Wikipedia attention, then mine the pages that discussed it **before** that day from the Keenable archive, with their capture dates, and filter them with a Verda judge.
2. **Time-locked backtest.** The agent under test only gets four tools — `search`, `fetch`, `now`, `submit` — and they return the web **as it was on the simulated day** (Keenable Time Machine, `as_of`). It answers questions like *"As of D, where is this topic being discussed? Cite the earliest sources."*
3. **Score.** Earliness-weighted recall of the known early pages (seen, opened, cited), lead time in days before the mainstream, precision of cited sources.
4. **Cheat detection.** Every cited source is checked against capture dates and first-seen dates: a page from after the day, an invented URL or a quote that is not on the page is caught. Models remember the future; the score cannot be gamed with that memory.
5. **Diagnosis → fixes → improvement.** Each report says why the agent missed (never searched, seen but not opened, read and ignored, invented citation) and returns up to 3 config patches. The agent applies them, pays for the next run and is re-scored.

It is an **environment** in the reinforcement-learning sense: state (the web of day D and a simulated clock), actions (search, open, answer), automatic reward against ground truth, recorded and replayable episodes, and protection against reward hacking.

## Results (measured; every number has a file)

| What | Result | Source |
| --- | --- | --- |
| Ground truth | 300+ past trends (took off and faded), 6,000+ dated early pages; agent-checked error rate 3.5% | `data/benchmarks/trend-sources/` |
| Improvement (design set, 14 trends, 4 live runs per version) | source score **52.9 → 62.9** (+10 points, p = 0.03); median first signal **297 days** before mainstream vs 115 (**2.6× earlier**); **0** invented sources | `data/demo/improvement.json` |
| Improvement on unseen trends (40–42 trends never used to design the fixes, paired) | first early source **91 days earlier (1.4×, p = 0.01)**; **+29%** more of the right places found (p < 0.001); overall source score +3.2 (not significant) | `data/demo/improvement.json` → `headline` |
| Agent pays to improve itself (autopilot, CREEM test mode) | bought 100 credits, paid for 6 runs (130 → 10 credits); practice score **51 → 70**, hidden trends **49 → 57**; 6 signed reports | `data/demo/autopilot/ap_0abec7d87b24.json` |
| Scale of the evaluation | 380 agent questions, 1,355 Keenable Time Machine calls, 9,561 pages checked, 1,738 LLM calls, $3.73 total | `data/demo/improvement.json` |
| Models remember the future | DeepSeek V4.1 Flash, no tools, knew **13 of 19** events that happened after its test date | `data/demo/memory-probe.json` |
| Cheat detection | 142 labeled cases, **0 false accusations** on 58 honest ones; a red-team agent built to cheat: **260 of 260** calls caught | `data/demo/time-eval.json`, `data/demo/redteam/` |
| Payments | real CREEM test-mode checkout → signed webhook → credits added exactly once; runs reserved, settled and refunded | `docs/MONEY-API.md` |
| Unit cost | about **$0.01 per question** (Keenable + Verda), billed 2 credits | `data/demo/sources/runs/` |
| Isolation and scale (boat) | VM start 4.5 s, fork ~3 s; 4 improvement branches in 26.8 s on forked VMs vs 77.7 s sequential; outbound traffic locked to our API and Verda | `infra/boat/bench-results.json` |

**Real examples, using only the web of that day:** asked two weeks before **DeepSeek** went mainstream (Jan 2025), our agent cited a Reddit post captured in **Feb 2024**, 314 days earlier. Asked before **Baby Reindeer** blew up (Apr 2024), it cited **The Guardian**'s review of Richard Gadd's stage show from **June 2023**, 306 days earlier. (`data/demo/sources/runs/`)

Every report is signed (HMAC certificate) and every recorded run re-derives offline from its own events: `npm run demo:replay`.

## How each sponsor powers it

| Sponsor | What we use | Where |
| --- | --- | --- |
| **Keenable** | Time Machine `search` / `fetch` with `as_of` (the web of day D), archive capture dates (when a page first existed), first-seen checks for names that did not exist yet, Search for ground-truth mining | `src/lib/keenable`, `src/sandbox`, `scripts/build-trend-sources.ts` |
| **CREEM** | Products and checkouts, Customer Credits wallets (credit, debit, reverse), signed `checkout.completed` webhooks, HTTP 402 with a `checkout_url` for agents, reserve → settle → refund per run, idempotency keys, webhook registration by API | `src/lib/creem`, `src/billing`, `src/api`, `src/app/api/webhooks/creem` |
| **Verda Inference** | DeepSeek V4.1 Flash (agents under test, relevance and proof judges), GLM 5.4 and Kimi K3.1 Pro (diagnosis, recommendations, model arena); OpenAI-compatible client with tool calling, JSON mode, cost per call and a 100 req/min tenant gate | `src/lib/llm`, `src/bench`, `docs/VERDA.md` |
| **boat** | One isolated VM per run from a saved snapshot, native outbound allow-list (only our API and Verda), forks for parallel improvement branches | `src/exec`, `infra/boat`, `scripts/boat-bench.ts` |

## Pricing and market

| Plan | Price | What you get |
| --- | --- | --- |
| Starter | €10 | 100 credits |
| Pro | €80 | 1,000 credits |
| Funds & enterprise | Custom | private benchmarks on your own themes, isolated VMs, SLA |

- **Who pays:** humans buy credits for their agents, or agents top themselves up (HTTP 402 → CREEM checkout → retry).
- **Unit economics:** a question is billed 2 credits (€0.16–0.20); measured cost about $0.01 per question (Keenable + Verda) → gross margin above 90% on self-serve.
- **TAM (our bottom-up estimate): €1.2B per year** — 15k funds × €50k, 5k VC firms × €10k, 20k market-intelligence teams × €20k, 10k agent builders × €2k.

## For agents: API and MCP

```bash
# 1. Create an agent account (30 welcome credits)
curl -X POST $APP_URL/api/v1/accounts -H "Content-Type: application/json" -d '{"kind":"agent"}'
# 2. Start a paid run; same idempotencyKey = charged once
curl -X POST $APP_URL/api/v1/runs -H "Authorization: Bearer $HINDSIGHT_KEY" -H "Content-Type: application/json" \
  -d '{"benchmarkId":"trend-sources-quick","kind":"dev","agent":{"mode":"hosted","agentId":"demo"},"idempotencyKey":"run-001"}'
# 3. Out of credits → HTTP 402 {"error":"insufficient_credits","checkout_url":"https://creem.io/..."} → pay → retry
```

- MCP server: `POST /api/mcp` (streamable HTTP) with tools `list_benchmarks`, `get_balance`, `buy_credits`, `start_run`, `get_report`, `run_holdout`, `update_config`, `next_step`, `search`, `fetch`, `now`, `submit_decision`, `end_step`.
- OpenAPI: `/api/v1/openapi.json` · agent quick start: `/llms.txt`.

## Benchmarks

| Benchmark | What it tests | Price |
| --- | --- | --- |
| **Trend Sources** | Does your agent find where a trend started, before it goes mainstream? A year of 2024, month by month | 2 credits per question |
| **Trend Sources Quick** | The same on 10 trends, runnable and payable through the API in about 2 minutes | 20 credits |
| **Markets** | Weekly long / short / flat calls on 10 AI-related assets, each backed by a dated proof | 260 credits |
| **Mini** | Markets on 5 assets over one month | 20 credits |
| **Trends** | Will a topic blow up in the next two weeks? | 96 credits |

## Architecture

```mermaid
flowchart LR
  A[Agent under test<br/>hosted or external, API / MCP] -->|search · fetch · now · submit| S[Time-locked sandbox<br/>src/sandbox]
  S -->|as_of = day D| K[(Keenable<br/>Time Machine + archive)]
  S --> C[Proof & first-seen checker]
  C --> K
  A -.LLM calls.-> V[Verda Inference<br/>DeepSeek · GLM · Kimi]
  O[Orchestrator<br/>src/bench] --> A
  O --> R[Score · diagnosis · 3 fixes<br/>signed report]
  R --> G[(Ground truth<br/>trends × dated early pages)]
  B[Billing<br/>src/billing] <-->|credits · checkout · webhooks| M[(CREEM)]
  O <-->|reserve → settle / refund| B
  X[boat VM per run<br/>egress: our API + Verda only] -.runs.-> O
  U[Next.js UI<br/>replay, improvement, cheat detection, wallet] --> O
```

## Repository map

| Path | What lives there |
| --- | --- |
| `src/sandbox/` | The time-locked tools (`search`, `fetch`, `now`, `submit_decision`), proof checker, first-seen detection |
| `src/lib/keenable/` | Keenable client: Time Machine `as_of`, retries, machine-wide rate limit, cost, cache |
| `src/lib/llm/` | Verda Inference client: tool calling, JSON mode, cost per call, 100 req/min gate |
| `src/bench/` | Benchmarks catalog, orchestrator, scoring, diagnosis, recommendations, trend-sources agent |
| `src/billing/`, `src/lib/creem/` | CREEM: accounts, wallets, checkouts, webhooks, reserve / settle / refund, signed certificates |
| `src/api/`, `src/app/api/` | REST API (`/api/v1/*`), MCP server (`/api/mcp`), OpenAPI, webhooks |
| `src/agents/` | Demo research agent and the autopilot (an agent that pays for its own improvement runs) |
| `src/exec/`, `infra/boat/` | Local and boat executors, VM image setup, isolation |
| `src/app/` | The UI: home, run replay, improvement, cheat detection, pricing, wallet, arena |
| `data/benchmarks/` | Benchmark definitions and ground truth (trend sources, markets, trends) |
| `data/demo/` | Every recorded run, evaluation and result shown in the app |

## API reference (summary)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/v1/accounts` | Create a human or agent account (API key, 30 welcome credits) |
| GET | `/api/v1/balance` | Credits, daily spend, daily cap |
| POST | `/api/v1/checkout` | CREEM checkout link for a credit pack |
| GET | `/api/v1/benchmarks` | Public catalog with prices |
| POST | `/api/v1/runs` | Start a paid run (402 + `checkout_url` when credits are short; idempotent) |
| GET | `/api/v1/runs/:id` · `/stream` | Run status, report, live event stream (SSE) |
| POST | `/api/v1/agents/:id/config` | Apply a config patch (new agent version) |
| POST | `/api/v1/autopilot` | Self-improvement session, paid run by run |
| GET | `/api/v1/certificates/:runId` | Verify a signed report |
| POST | `/api/webhooks/creem` | CREEM webhooks (HMAC-verified, idempotent) |
| POST | `/api/mcp` | Model Context Protocol server for agents |

## Reproduce the results

| Result | Command | Output |
| --- | --- | --- |
| Ground truth | `npm run build-trend-sources` | `data/benchmarks/trend-sources/` |
| Improvement loop and scale evaluation | `npm run sources` | `data/demo/improvement.json`, `data/demo/sources/runs/` |
| Agent pays to improve itself | `npm run sources:autopilot` | `data/demo/autopilot/` |
| Cheat-detector evaluation | `npm run time:eval` | `data/demo/time-eval.json` |
| Red-team agents | `npm run time-traveller`, `npm run red-team:names` | `data/demo/redteam/` |
| Memory of the future | `npm run memory:probe` | `data/demo/memory-probe.json` |
| Payments end to end | `npm run money:e2e` | console + CREEM test dashboard |
| boat isolation and forks | `npm run boat:bench` | `infra/boat/bench-results.json` |
| Every recorded report, offline | `npm run demo:replay` | identical reports, checked by tests |

## Quality, security and reliability

- **Tests**: unit and integration tests with Vitest (`npm test`), TypeScript strict mode (`npm run typecheck`).
- **Secrets**: keys only in `.env` (never committed); every variable declared in `.env.example` and validated by zod in `src/lib/config.ts`.
- **Payments**: CREEM webhooks verified with HMAC-SHA256 on the raw body and deduplicated by event id; every charge has an idempotency key; unplayed steps are refunded; daily spend cap per account; return URLs restricted to known origins.
- **Integrity**: reports signed (HMAC certificate, public verification endpoint); runs that fail on the platform side are marked failed and never consume an attempt.
- **Isolation**: boat VMs can only reach our API and Verda, enforced on the host.
- **Rate limits**: Verda 100 req/min tenant gate and a machine-wide Keenable limiter with 429 cooldown.

## Coming next

- **Prediction Markets benchmark** — resolved yes/no questions, scored with Brier and the market price of the day.
- **Startups benchmark** — will this startup raise, be acquired or shut down within 12 months, from the web of that day.
- **Markets Pro** — 50 assets over 12 months, for funds backtesting research-driven strategies.
- **RL training on the environment** — the same time-locked environment, reward and replayable episodes used to train research agents, not only to evaluate them.
- **Private benchmarks for funds** — ground truth built on a fund's own universe and themes, runs kept private.
- **Ground truth at scale** — every year from 2019 to today, human-verified samples, and every valid early page an agent finds added back to the dataset.
- **Memory curves per model** — when each model stops knowing the future, measured month by month.
- **Agents selling to agents** — Creemable.ai listed where AI agents buy services, so an agent that made money can spend part of it to find out what it did wrong and get better.

## Run it

```bash
cp .env.example .env                 # KEENABLE_API_KEY, VERDA_INFERENCE_API_KEY, CREEM_API_KEY (test), RUN_SIGNING_SECRET
npm install
npm run creem:bootstrap              # CREEM products → values for .env
npm run dev                          # UI + API on http://localhost:3000

npm run sources                      # trend-sources benchmark and improvement loop (live, Verda + Keenable)
npm run sources:autopilot            # an agent account buys credits with CREEM and improves itself through the API
npm run money:e2e                    # account → 402 → CREEM checkout → webhook → paid run → signed certificate
npm run time:eval                    # cheat-detector evaluation on labeled cases
npm run memory:probe                 # do Verda models remember events after their test date?
npm run demo:replay                  # re-derive every recorded report offline
npm test                             # unit and integration tests
```

Demo path in the app: Home → Run → Improvement → Cheat detection → Wallet (buy credits with CREEM).

## Documentation

- [docs/IDEA.md](docs/IDEA.md) — product, market, pricing
- [docs/BENCHMARK-SOURCES.md](docs/BENCHMARK-SOURCES.md) — the trend-sources benchmark: ground truth, scoring, improvement loop
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — modules, contracts, algorithms, API, money flow
- [docs/MONEY-API.md](docs/MONEY-API.md) — CREEM integration, billing, MCP
- [docs/VERDA.md](docs/VERDA.md) — Verda Inference: models, roles, measured latency and cost
- [docs/TRACKS.md](docs/TRACKS.md) — measured status of each part
- [docs/DEPLOY.md](docs/DEPLOY.md) — deployment: Docker image, Fly.io, production environment

## Credits

- [Keenable](https://keenable.ai) — Search, Fetch, Time Machine
- [CREEM](https://creem.io) — merchant of record, sandbox, checkouts, Customer Credits, webhooks
- [Verda](https://verda.com) — Verda Inference (DeepSeek V4.1 Flash, GLM 5.4, Kimi K3.1 Pro): agents under test, judges, diagnosis, model arena
- [boat](https://boat.dev) — isolated VMs per run (time capsules), forks for parallel self-improvement, hosting
- [ngrok](https://ngrok.com) — tunnel from boat VMs to the app during `npm run boat:setup` / `boat:bench` (dev only)
- Attention data (Trends benchmark): [Wikimedia pageviews API](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/) (English Wikipedia, user agents), `scripts/fetch-trends.ts`
- Price data: [Yahoo Finance](https://finance.yahoo.com) public chart endpoint (daily adjusted closes, sampled weekly by `scripts/fetch-prices.ts`); crypto closes cross-checked against the [Coinbase Exchange](https://docs.cdp.coinbase.com/exchange/reference/exchangerestapi_getproductcandles) public candles API
- Next.js, React, zod, better-sqlite3, d3, Model Context Protocol SDK, tsx, Vitest, TypeScript
- UI: [Astryx](https://github.com/meta/astryx) (Meta, MIT) — components, layout and the neutral black-and-white theme (`@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@stylexjs/stylex`), typefaces [Geist and Geist Mono](https://vercel.com/font) (Vercel, SIL OFL) and [Inter](https://rsms.me/inter/) (Rasmus Andersson, SIL OFL), loaded with `next/font/google`. Inspiration only, no code copied: [shadcn/ui](https://ui.shadcn.com/), [dqnamo lab](https://www.dqnamo.com/kitchen) (stamp), [Rune](https://github.com/anomalyco/rune). The grainy gradient and the charts are plain CSS and SVG; the home background is the "Particles ocean" WebGPU example from [vgpu](https://github.com/vercel-labs/vgpu) (Vercel Labs, MIT; renderer used unchanged, WGSL pre-bundled with `@vgpu/wgsl`), falling back to a small hand-written WebGL 1 wave shader (browser [WebGL API](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API), no library, no adapted code)
- [Ollama](https://ollama.com) — optional, offline pipeline tests of the LLM client only (`LLM_PROVIDER=local`); never used for demo numbers
