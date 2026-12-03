# HINDSIGHT — Backtesting for AI agents

**We send your research agent back to the web exactly as it was, and score whether it found the places where trends started, before everyone else.**

Built for the Arctic Express Hackathon 2026, main track **Keenable × CREEM**, with **Keenable Time Machine**, **CREEM** payments, **Verda Inference** and **boat** VMs.

| | |
| --- | --- |
| **For** | Funds, VCs, brands and AI labs that run research or scouting agents |
| **Question it answers** | "Would my agent have found this trend early, from the web of that day, without cheating?" |
| **How agents pay** | Per run, in CREEM credits, through the REST API or MCP (HTTP 402 → CREEM checkout → retry) |
| **Stack** | Next.js · TypeScript · SQLite · Keenable · CREEM · Verda Inference · boat · Model Context Protocol |

---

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
| Improvement (design set, 14 trends, 4 live runs per version) | source score **52.9 → 62.9** (p = 0.029) after one fix (only cite pages actually opened); first signal **~300 days** before mainstream vs ~130; **0** invented sources | `data/demo/improvement.json` |
| Models remember the future | DeepSeek V4.1 Flash, no tools, knew **13 of 19** events that happened after its test date | `data/demo/memory-probe.json` |
| Cheat detection | 142 labeled cases, **0 false accusations** on 58 honest ones; a red-team agent built to cheat: **260 of 260** calls caught | `data/demo/time-eval.json`, `data/demo/redteam/` |
| Payments | real CREEM test-mode checkout → signed webhook → credits added exactly once; runs reserved, settled and refunded | `docs/MONEY-API.md` |
| Unit cost | about **$0.01 per question** (Keenable + Verda), billed 2 credits | `data/demo/sources/runs/` |
| Isolation and scale (boat) | VM start 4.5 s, fork ~3 s; 4 improvement branches in 26.8 s on forked VMs vs 77.7 s sequential; outbound traffic locked to our API and Verda | `infra/boat/bench-results.json` |

Every report is signed (HMAC certificate) and every recorded run re-derives offline from its own events: `npm run demo:replay`.

## How each sponsor powers it

| Sponsor | What we use | Where |
| --- | --- | --- |
| **Keenable** | Time Machine `search` / `fetch` with `as_of` (the web of day D), archive capture dates (when a page first existed), first-seen checks for names that did not exist yet, Search for ground-truth mining | `src/lib/keenable`, `src/sandbox`, `scripts/build-trend-sources.ts` |
| **CREEM** | Products and checkouts, Customer Credits wallets (credit, debit, reverse), signed `checkout.completed` webhooks, HTTP 402 with a `checkout_url` for agents, reserve → settle → refund per run, idempotency keys, webhook registration by API | `src/lib/creem`, `src/billing`, `src/api`, `src/app/api/webhooks/creem` |
| **Verda Inference** | DeepSeek V4.1 Flash (agents under test, relevance and proof judges), GLM 5.4 and Kimi K3.1 Pro (diagnosis, recommendations, model arena); OpenAI-compatible client with tool calling, JSON mode, cost per call and a 100 req/min tenant gate | `src/lib/llm`, `src/bench`, `docs/VERDA.md` |
| **boat** | One isolated VM per run from a saved snapshot, native outbound allow-list (only our API and Verda), forks for parallel improvement branches | `src/exec`, `infra/boat`, `scripts/boat-bench.ts` |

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

## Coming next

- **Prediction Markets benchmark** — resolved yes/no questions, scored with Brier and the market price of the day.
- **Startups benchmark** — will this startup raise, be acquired or shut down within 12 months, from the web of that day.
- **Markets Pro** — 50 assets over 12 months, for funds backtesting research-driven strategies.
- **RL training on the environment** — the same time-locked environment, reward and replayable episodes used to train research agents, not only to evaluate them.
- **Private benchmarks for funds** — ground truth built on a fund's own universe and themes, runs kept private.
- **Ground truth at scale** — every year from 2019 to today, human-verified samples, and every valid early page an agent finds added back to the dataset.
- **Memory curves per model** — when each model stops knowing the future, measured month by month.
- **Agents selling to agents** — HINDSIGHT listed where AI agents buy services, so an agent that made money can spend part of it to find out what it did wrong and get better.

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

## Credits

- [Keenable](https://keenable.ai) — Search, Fetch, Time Machine
- [CREEM](https://creem.io) — merchant of record, sandbox, checkouts, Customer Credits, webhooks
- [Verda](https://verda.com) — Verda Inference (DeepSeek V4.1 Flash, GLM 5.4, Kimi K3.1 Pro): agents under test, judges, diagnosis, model arena
- [boat](https://boat.dev) — isolated VMs per run (time capsules), forks for parallel self-improvement, hosting
- [ngrok](https://ngrok.com) — tunnel from boat VMs to the app during `npm run boat:setup` / `boat:bench` (dev only)
- Attention data (Trends benchmark): [Wikimedia pageviews API](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/) (English Wikipedia, user agents), `scripts/fetch-trends.ts`
- Price data: [Yahoo Finance](https://finance.yahoo.com) public chart endpoint (daily adjusted closes, sampled weekly by `scripts/fetch-prices.ts`); crypto closes cross-checked against the [Coinbase Exchange](https://docs.cdp.coinbase.com/exchange/reference/exchangerestapi_getproductcandles) public candles API
- Next.js, React, zod, better-sqlite3, d3, Model Context Protocol SDK, tsx, Vitest, TypeScript
- UI: [Astryx](https://github.com/meta/astryx) (Meta, MIT) — components, layout and the neutral black-and-white theme (`@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@stylexjs/stylex`), typefaces [Geist and Geist Mono](https://vercel.com/font) (Vercel, SIL OFL) and [Inter](https://rsms.me/inter/) (Rasmus Andersson, SIL OFL), loaded with `next/font/google`. Inspiration only, no code copied: [shadcn/ui](https://ui.shadcn.com/), [dqnamo lab](https://www.dqnamo.com/kitchen) (stamp), [Rune](https://github.com/anomalyco/rune). The grainy gradient and the charts are plain CSS and SVG; the home background is a small hand-written WebGL 1 shader (browser [WebGL API](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API), no library, no adapted code)
- [Ollama](https://ollama.com) — optional, offline pipeline tests of the LLM client only (`LLM_PROVIDER=local`); never used for demo numbers
