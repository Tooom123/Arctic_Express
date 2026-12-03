# HINDSIGHT — Backtesting for AI agents

> Arctic Express Hackathon 2026 · main track **Keenable × CREEM**.

**We send your research agent back to the web as it was, and score whether it found the places where trends started, before everyone else.**

- **The backtest**: the agent only sees the web as it was on day D (**Keenable Time Machine**), on a simulated clock.
- **The ground truth**: dated early places (forums, Reddit, Hacker News, GitHub, blogs, papers) of past trends that exploded *and* trends that faded, mined from the Keenable archive and judged ([docs/BENCHMARK-SOURCES.md](docs/BENCHMARK-SOURCES.md)).
- **The score**: which early places the agent reached (seen, opened, cited), how many days ahead of the mainstream, how precise its sources were, and what to fix.
- **The guardrail**: models remember the future, so every cited source is checked against capture dates; an agent cannot score by remembering what happened next.
- **An environment, RL-ready**: state (the web of day D), actions (search, open, answer), automatic reward, replayable episodes. Today funds use it to evaluate and tune their agents; AI labs can use it to train them.
- **Agents pay per run** with **CREEM** credits (402 → checkout → retry), through the API or MCP. Models run on **Verda Inference**; runs can execute in isolated **boat** VMs that only reach the web of day D.

Other benchmarks on the same engine: Markets, Mini, Trends (and Prediction Markets, Startups coming next).

## Results (measured, every number traceable to a file)

| What | Result | Source |
| --- | --- | --- |
| Ground truth | 300+ past trends (took off and faded), 6,000+ dated early pages, agent-checked error 3.5% | `data/benchmarks/trend-sources/` |
| Improvement, design set (14 trends, 4 live runs each) | v1 52.9 → v4 62.9 source score, p = 0.029; first signal ~300 days before mainstream vs ~130; 0 invented sources | `data/demo/improvement.json` |
| Improvement on trends never used to design the fix | see `scale` in `data/demo/improvement.json` | `data/demo/improvement.json` |
| Models remember the future | DeepSeek V4.1 Flash, no tools, knew 13 of 19 events that happened after its test date | `data/demo/memory-probe.json` |
| Cheat detection | 142 labeled cases, 0 false accusations on 58 honest ones; a red-team agent built to cheat: 260 of 260 calls caught | `data/demo/time-eval.json`, `data/demo/redteam/` |
| Payments | real CREEM test-mode checkout → signed webhook → credits added exactly once; runs reserved, settled, refunded | `docs/MONEY-API.md` |
| Cost | about $0.01 per question (Keenable + Verda), billed 2 credits | run files in `data/demo/sources/runs/` |

Demo path: Home → Run (`/sources/demo`) → Improvement → Cheat detection → Wallet (buy credits with CREEM). Stage script: [docs/DEMO.md](docs/DEMO.md).

## Getting started

```bash
cp .env.example .env              # fill in the keys (see comments)
npm install
set -a; source .env; set +a; bash scripts/go-no-go.sh
npm run creem:bootstrap           # CREEM sandbox + products → values to paste into .env
npm run dev
```

Every machine (teammates, the demo laptop) needs `RUN_SIGNING_SECRET` in `.env` (`openssl rand -hex 32`). Without it runs still finish, but their reports are explicitly unsigned (`certificate.unsigned`) and `GET /api/v1/certificates/:runId` answers `valid: false`.

## Run a benchmark (harness)

```bash
npm run bench -- --benchmark mini --config v1                 # demo agent on Verda: curves, counters, score, cost, wall time
npm run bench -- --benchmark markets --config baseline        # keyword baseline, no LLM (real Keenable Time Machine)
npm run bench -- --benchmark markets --config v2 --kind holdout   # hidden period (needs a finished dev run of v2)
npm run arena -- --benchmark markets --config v2              # same config on the 3 Verda models, ranked table
npm run demo:record                                           # the recorded demo protocol → data/demo/RESULTS.md
```

Recorded runs (every number we show) live in `data/demo/runs/`. Measured: a full `markets` run (10 assets × 13 weeks, 390 sandbox calls) takes 40 s with the keyword baseline ([ARCHITECTURE §6.4](docs/ARCHITECTURE.md)).

## Documentation

- [docs/IDEA.md](docs/IDEA.md) — the product, the demo, the risks
- [docs/BENCHMARK-SOURCES.md](docs/BENCHMARK-SOURCES.md) — the core benchmark: ground truth, scoring, improvement loop
- [docs/DEMO.md](docs/DEMO.md) — stage script, Q&A, what not to say
- [docs/TRACKS.md](docs/TRACKS.md) — who built what, and each track's measured status
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — technical spec: modules, contracts, algorithms, API, money flow, schedule
- [docs/QUESTIONS.md](docs/QUESTIONS.md) — open questions for the sponsors
- [docs/context/](docs/context/) — earlier research (in French)

## Credits

- [Keenable](https://keenable.ai) — Search, Fetch, Time Machine
- [CREEM](https://creem.io) — merchant of record, sandbox, checkouts, Customer Credits, webhooks
- [Verda](https://verda.com) — Verda Inference (DeepSeek V4.1 Flash, GLM 5.4, Kimi K3.1 Pro): agents under test, judges, diagnosis, model arena
- [boat](https://boat.dev) — isolated VMs per run (time capsules), forks for parallel self-improvement, hosting
- [ngrok](https://ngrok.com) — tunnel from boat VMs to the app during `npm run boat:setup` / `boat:bench` (dev only)
- Attention data (Trends benchmark): [Wikimedia pageviews API](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/) (English Wikipedia, user agents), `scripts/fetch-trends.ts`
- Price data: [Yahoo Finance](https://finance.yahoo.com) public chart endpoint (daily adjusted closes, sampled weekly by `scripts/fetch-prices.ts`); crypto closes cross-checked against the [Coinbase Exchange](https://docs.cdp.coinbase.com/exchange/reference/exchangerestapi_getproductcandles) public candles API
- Next.js, React, zod, better-sqlite3, d3, Model Context Protocol SDK, tsx, Vitest, TypeScript
- UI: [Astryx](https://github.com/meta/astryx) (Meta, MIT) — components, layout and the neutral black-and-white theme (`@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@stylexjs/stylex`), typefaces [Geist and Geist Mono](https://vercel.com/font) (Vercel, SIL OFL) and [Inter](https://rsms.me/inter/) (Rasmus Andersson, SIL OFL), loaded with `next/font/google`. Inspiration only, no code copied: [shadcn/ui](https://ui.shadcn.com/), [dqnamo lab](https://www.dqnamo.com/kitchen) (stamp), [Rune](https://github.com/anomalyco/rune). The grainy gradient, the stamp and the charts are plain CSS and SVG
- [Ollama](https://ollama.com) — optional, offline pipeline tests of the LLM client only (`LLM_PROVIDER=local`); never used for demo numbers
