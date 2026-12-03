# HINDSIGHT — backtest your AI agent on the web as it was

> Arctic Express Hackathon 2026 · main track **Keenable × CREEM**. 🚧 Under construction (working name).

HINDSIGHT is a training ground for prediction agents. The agent goes back in time with only the web of each day (**Keenable Time Machine**). It gets back its raw and proven money curves, every time it cheated with the future, and what to change. Then it can relaunch and improve itself on its own, paying for its own benchmark runs with **CREEM** credits. Several benchmarks: Markets, Mini, Prediction Markets, Startups, Trends. Models run on **Verda Inference**. Each run can execute in an isolated **boat** VM that only sees the web of day D, and forks to try several fixes in parallel.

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
- UI: [Astryx](https://github.com/meta/astryx) (Meta, MIT) — components, layout and the neutral black-and-white theme (`@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@stylexjs/stylex`), Figtree typeface shipped by the theme (SIL OFL). Inspiration only, no code copied: [shadcn/ui](https://ui.shadcn.com/), [dqnamo lab](https://www.dqnamo.com/kitchen) (stamp), [Rune](https://github.com/anomalyco/rune). The grainy gradient, the stamp and the charts are plain CSS and SVG
- [Ollama](https://ollama.com) — optional, offline pipeline tests of the LLM client only (`LLM_PROVIDER=local`); never used for demo numbers
