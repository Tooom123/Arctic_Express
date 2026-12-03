# The 4 parallel tracks

> Four coding agents run **at the same time**. Each track owns its files, codes against the contracts in `src/contracts/types.ts`, and can be tested **alone** with fakes or fixtures. Nobody waits for anybody.
> This file is the source of truth for ownership. Spec: [ARCHITECTURE.md](ARCHITECTURE.md). Product: [IDEA.md](IDEA.md).

| Track | Who | One line |
| --- | --- | --- |
| **TIME** — the time machine | Member 2 | Keenable sandbox: the web as it was on day D, proof checking, cheating detection, diagnosis |
| **HARNESS** — the benchmark engine | Emile | Benchmarks, orchestrator, scoring, demo agent on Verda; **then boat time capsules, forks, Verda model arena, boat/Verda numbers** |
| **MONEY** — agents that pay | Member 3 | CREEM credits end to end, public API, MCP server, autopilot |
| **SHOW** — what the jury sees | Member 3 (with MONEY) | The UI: live run, curves, "FROM THE FUTURE" stamps, autopilot, report, catalog, wallet. **boat and the arena moved to HARNESS.** |

## Rules for every agent

1. Read `CLAUDE.md`, `docs/IDEA.md`, then the sections of `docs/ARCHITECTURE.md` listed in your brief.
2. **Only edit the files of your track.** Shared files (`src/contracts/types.ts`, `src/lib/config.ts`, `.env.example`, `package.json`) are **additive only**: add, never rename or delete.
3. **Never block on another track.** If you need something from another track that doesn't exist yet, code against the type and use a local fake or a fixture in `data/demo/fixtures/`. Swap in the real call when it lands.
4. Commit small and often on `main`: `git pull --rebase` before every `git push`. Tracks touch different files, so conflicts should be rare; resolve them on shared files by keeping both sides.
5. `npx tsc --noEmit` must pass before every push. Add a few `vitest` tests for your pure functions.
6. No secrets in the repo, no made-up numbers in the UI, CREEM in test mode only.
7. **Be ambitious**: finish the minimal version first, then push the quality bar (robustness, speed, visuals, numbers) until 15:00.

---

## Track TIME — the time machine (Keenable)

**Files**: `src/lib/keenable/*`, `src/lib/cache/*`, `src/sandbox/*`, `src/bench/diagnose.ts`, `src/bench/recommend.ts`.
**Spec**: ARCHITECTURE §4 (sandbox), §8 (diagnosis, recommendations), §13.

```
You own track TIME of HINDSIGHT. Read CLAUDE.md, docs/IDEA.md, docs/TRACKS.md, docs/ARCHITECTURE.md §4, §8, §13.
Build, in this order:
1. src/lib/cache: SQLite (better-sqlite3) with DEMO_MODE live/record/cached, tables listed in the file header.
2. src/lib/keenable: search, Time Machine search/fetch/versions (POST, as_of RFC 3339 with timezone; tested
   params are in the file), retries on 429/5xx, KEENABLE_MAX_RPS limiter, cost from `usage`, cache, optional
   per-call apiKey (BYOK, never stored or logged).
3. src/sandbox/tools.ts: now / search / fetch / submit_decision bound to a RunContext; ToolCall log for every call;
   step budget; drop anything captured after simDate and count it in blockedFuture; fallback mode when
   KEENABLE_TIME_MACHINE_ENABLED=false.
4. src/sandbox/proofs.ts + first-seen.ts: the 4-step proof check (§4.4) with a Flash judge via src/lib/llm
   (if lib/llm is not ready yet, write a tiny local fake and swap later).
5. src/bench/diagnose.ts + recommend.ts: §8 — hindsight search, the 4 categories, bySource, calibration,
   up to 3 zod-validated recommendations from Kimi.
Done when: a script (scripts/time-smoke.ts) runs search + fetch at 2025-03-01 for "Nvidia earnings",
checks 3 hand-written proofs (one ok, one captured_after_d, one invented) and prints the statuses.
Ambition after that: speed (parallel, cached), first-seen accuracy, clear `detail` strings for the UI stamps.
```

## Track HARNESS — the benchmark engine (Emile)

**Files**: `data/benchmarks/*`, `src/bench/catalog.ts`, `src/bench/orchestrator.ts`, `src/bench/score.ts`, `src/lib/llm/*`, `src/agents/demo/*`, `scripts/bench-cli.ts`.
**Spec**: ARCHITECTURE §3 (benchmarks), §5 (demo agent), §6 (orchestrator), §7 (score).

```
You own track HARNESS of HINDSIGHT. Read CLAUDE.md, docs/IDEA.md, docs/TRACKS.md, docs/ARCHITECTURE.md §3, §5, §6, §7.
Build, in this order:
1. data/benchmarks/mini and data/benchmarks/markets: benchmark.json (Benchmark type), 5 and 10 listed assets
   tied to trends, weekly closes in prices.csv from a free public source (credit it in README Credits).
   Default periods: dev 2025-07-01 → 2025-09-30, holdout 2025-10-01 → 2025-11-30. Also benchmark.json files
   with status "catalog" for markets-pro, prediction-markets, startups (no data needed).
2. src/bench/catalog.ts: load all folders; the public listing hides holdout dates and outcomes.
3. src/lib/llm: Verda Inference client (OpenAI-compatible, tool calling, JSON mode, cost per call).
4. src/agents/demo: the tool-calling loop over the sandbox tools; configs/v1.json naive. Until track TIME lands,
   use a fake sandbox that returns canned pages.
5. src/bench/orchestrator.ts: run lifecycle, steps, hosted and external (pull mode) agents, 120 s step timeout,
   holdout rules (§6.3), events emitted for the SSE stream (ToolCall, Decision, ProofCheck, EquityPoint, status).
6. src/bench/score.ts: raw and proven curves, counters, score formula, attempt penalty. Unit tests.
7. scripts/bench-cli.ts: `npm run bench -- --benchmark mini --config v1` runs end to end and prints the report.
Also write data/demo/fixtures/report.sample.json and run-events.sample.json early (first 30 min) from the
types: track SHOW builds the UI on them.
Done when: a mini run with the v1 agent on Verda produces a full Report with two curves.
Ambition after that: markets run under 3 minutes (parallel items, cache), a v2 config that clearly beats v1.
```

## Track MONEY — agents that pay (CREEM, API, MCP, autopilot)

**Files**: `src/lib/creem/*`, `src/billing/*`, `src/app/api/**` (except `arena`), `src/mcp/*`, `src/agents/autopilot/*`, `scripts/creem-bootstrap.ts`, `scripts/autopilot-cli.ts`.
**Spec**: ARCHITECTURE §9 (money), §10 (autopilot), §11 (API and MCP).

```
You own track MONEY of HINDSIGHT. Read CLAUDE.md, docs/IDEA.md, docs/TRACKS.md, docs/ARCHITECTURE.md §9, §10, §11.
CREEM test key is in .env (test-api.creem.io). Build, in this order:
1. src/lib/creem + scripts/creem-bootstrap.ts: products (100 credits, 1,000 credits, Fund monthly), checkouts,
   customers, Customer Credits (credit, debit, reverse, balance). FIRST check that Customer Credits work with
   our test key and write the answer in docs/QUESTIONS.md.
2. src/billing: accounts (hs_ keys, sha256, welcome credits), credits (estimate, reserve, 402 PaymentRequired
   with checkout_url, settle, refund, reverse), certificate (HMAC), daily cap.
3. Webhook handler: checkout.completed → credit the pack, dedup by event id.
4. All /api/v1 routes of §11 (except arena) with auth, idempotency and 402. Until track HARNESS lands, back
   /runs with a fake orchestrator that emits the sample events from data/demo/fixtures.
5. src/mcp/server.ts: streamable HTTP MCP server with every tool of §11; out of credits → structured error
   with checkout_url.
6. src/agents/autopilot: the self-improvement loop of §10 THROUGH the public API (it pays, it gets 402s),
   with parallelBranches support.
Done when: a script creates an agent account, gets a 402, completes a test checkout (card 4111 1111 1111 1111),
receives the webhook, starts a run, and sees credits reserved then settled in CREEM.
Ambition after that: auto-refill if CREEM supports it, idempotency tests, a clean OpenAPI file and llms.txt
so any agent can discover the API.
```

## Track SHOW — what the jury sees (Member 3)

> **Update**: SHOW is the UI only (Part 1 below). Part 2 (boat, executors, worker, arena, boat-bench, docs/VERDA.md) now belongs to **HARNESS** (Emile), after its phases 1–2. SHOW does not touch `src/exec/*`, `scripts/worker.ts`, `scripts/boat-bench.ts`, `infra/boat/*`, `api/v1/arena`, `docs/VERDA.md`.

**Files**: `src/app/` pages and components (not `src/app/api/**` except `api/v1/arena` and `api/health`), `src/exec/*`, `scripts/worker.ts`, `scripts/boat-bench.ts`, `infra/boat/*`, `docs/VERDA.md`.
**Spec**: ARCHITECTURE §12 (UI), §16 (boat, arena), IDEA §9 (demo script).

```
You own track SHOW of HINDSIGHT. Read CLAUDE.md, docs/IDEA.md (§9 demo), docs/TRACKS.md, docs/ARCHITECTURE.md §12, §16.
Part 1 — UI (build on data/demo/fixtures, switch to the live SSE stream when the API lands):
1. Live run screen (priority 1): simulated clock, scrolling tool-call log, raw vs proven equity curves (d3 or
   SVG), red "FROM THE FUTURE" stamps on cheated decisions with the first-capture date.
2. Autopilot screen: branches/iterations, applied patch, dev score, credits draining, final holdout v1 vs best.
3. Report screen, catalog (home), wallet. Our own visual identity, light and dark, no sponsor logos.
Part 2 — boat (BOAT_API_KEY in .env, account on standard tier, docs https://docs.boat.dev/llms.txt):
4. infra/boat: base sandbox + saved snapshot; network policy allow list = APP_URL + VERDA_BASE_URL hosts only.
5. src/exec: local and boat executors (start from snapshot, fork N, stop), scripts/worker.ts running a run
   in pull mode inside the VM.
6. Verda model arena: api/v1/arena runs the same config on the three Verda models; table on screen.
7. scripts/boat-bench.ts: sequential vs parallel wall time, isolation proof (google.com blocked, APP_URL ok).
   docs/VERDA.md: products used, why, process, arena results (for the Verda Discord post).
Done when: the live run screen replays the fixture like the real demo, and one run executes in a boat VM
that cannot reach google.com.
Ambition after that: make the demo screens beautiful and smooth; they are 20 points on their own.
```

---

## Timeline

| When | What |
| --- | --- |
| Now | The 4 agents start in parallel |
| +30 min | HARNESS pushes the fixtures; MONEY answers "do Customer Credits work in test mode?" |
| 13:30 | Integration: a real `mini` run through the API, shown on the live screen |
| 14:30 | Autopilot with branches; boat run; arena |
| 15:00 | **Freeze**. Record demo runs (`DEMO_MODE=record`), video, README, Verda Discord post |
| 18:00 | Submission |

---

## HARNESS status

_Updated 2026-12-03 13:30 EET by HARNESS. Every number below comes from a recorded run in `data/demo/runs/`._

**Blocker**: `VERDA_INFERENCE_API_KEY` is empty in Emile's `.env`, so no Verda (LLM) run has been recorded yet. As soon as it is set: `npm run llm:check`, then `npm run demo:record` (mini v1 → replaces the sample fixtures, markets v1/v2 dev + holdout, Verda arena → `data/demo/RESULTS.md`).

**Works (tested, pushed)**
- Benchmarks `mini` (5 assets) and `markets` (10 assets): weekly closes from Yahoo Finance, crypto cross-checked against Coinbase (max gap 0.10%), `npm run fetch-prices`. Catalog entries: markets-pro, prediction-markets, startups, trends. zod-validated catalog; `listPublicBenchmarks()` hides the holdout.
- Score engine (`src/bench/score.ts`): raw/proven curves, counters, §7.2 score, attempt penalty, bySource, calibration. Exhaustive tests.
- LLM client (`src/lib/llm`): Verda, tool calling, JSON mode, retries/backoff, timeouts, limiter, exact cost per call.
- Demo agent v1 (naive) / v2 (proof-first) + a **keyword baseline agent without LLM** (`agentId: baseline`).
- Orchestrator: full lifecycle, hosted + external pull mode (tested through the real API: next-step → search → submit → end-step), 120 s step timeout, holdout rules, idempotency, all steps and items in parallel, events on `src/bench/events.ts` (bridged by MONEY), persistence + `resumeRuns()`, recording to `data/demo/runs/`.
- Real API integration: `POST /api/v1/runs` (mini, hosted demo) → orchestrator → SSE `billing/status/decision/equity/step_error/report/end`, credits reserved 20 then settled.
- Robustness tests: Verda timeout, Keenable 429, malformed tool calls, whole-step timeout (`src/bench/orchestrator.test.ts`).
- Arena: `POST/GET /api/v1/arena`, `npm run arena`; `docs/VERDA.md` (no numbers until real runs).

**Real numbers (baseline agent, no LLM, Keenable Time Machine)**
| Run | Wall | Tool calls | Keenable cost | Return (raw = proven) | Score |
| --- | --- | --- | --- | --- | --- |
| mini dev `run_20261203_07d7f05e` | 5.7 s | 60 | $0.16 | +3.87% | 80 |
| markets dev `run_20261203_825904e5` | 40.2 s | 390 | $1.10 | +7.09% | 75 |
| markets holdout `run_20261203_15dc4123` | 21.6 s | 240 | $0.68 | −8.17% | 48 |

Finding: an end-of-day `as_of` let the baseline read Oracle's after-hours earnings story on the decision day (+8.66% instead of +3.87% on mini dev). The boundary is D 00:00 UTC everywhere.

**For the other tracks**
- SHOW: recorded runs `data/demo/runs/<runId>.json` = `{ run, config, stats, stepErrors, report, events }` (same `events` shape as `run-events.sample.json`). The sample fixtures stay until the Verda mini v1 run replaces them.
- MONEY: to let the API run the no-LLM baseline (useful for a demo without Verda), `getConfig("baseline")` could return `src/agents/demo/configs/baseline.json`; the orchestrator already routes `agentId: baseline` to the keyword runner. Call `resumeRuns()` from the orchestrator at server start to resume runs after a crash.

**Left**: Verda runs (key), v2 vs v1 on the holdout, arena table, boat numbers (boat agent in progress: executor + worker + boat-bench pushed).

---

## MONEY status

_Updated 2026-12-03 13:50 EET by MONEY (Tom). Details, limits and the full to-do list: [MONEY-API.md](MONEY-API.md)._

**Works, tested live** (real CREEM test API, HARNESS's real orchestrator, Keenable Time Machine):
- **Accounts and wallet**: account → CREEM customer + Customer Credits wallet → 30 welcome credits.
- **Billing**:
  - credits reserved, then settled with a refund of the unplayed part;
  - a 402 with a real CREEM `checkout_url` when the balance is short;
  - a signed webhook credits once (deduplicated);
  - every report gets a signed certificate.
- **Money end to end** (`npm run money:e2e -- --simulate`), on markets with the no-LLM baseline agent:
  - 402: 260 credits needed, 30 available;
  - pack credited once (+1000);
  - run reserved and settled at 260 credits (388 tool calls);
  - certificate valid.
- **Runs through the API**: baseline mini dev scored 80 with +3.87% (HARNESS's recorded numbers).
- **External agent**: an external agent drove a full mini run over MCP (search on the Time Machine at 2025-09-02) and was settled with a signed report.
- **Autopilot**: paid 2 dev iterations, applied a recommendation, then ran the signed holdout.
- **Discovery**: `/api/mcp` (13 tools), `/llms.txt`, `/api/v1/openapi.json`.
- **Restart recovery** (`src/instrumentation.ts`): runs resumed, billing re-attached or settled.
- **Shared agents**: `demo` (all `vN.json`) and `baseline` (no LLM).

**For the other tracks**
- **HARNESS**:
  - The keyword runner is picked by `agentId === "baseline"`, so a fork of baseline runs as an LLM agent. A config field would survive forks.
  - Your holdout lineage is per agentId, not per account. It matters for the shared agents `demo` and `baseline`.
  - The Verda key exists in Tom's `.env`: ask Tom to share it privately (never in the repo).
- **SHOW**:
  - `done` arrives once, after the `billing` settle event.
  - CREEM returns to `/wallet?checkout=success`.
  - `GET /api/v1/agents/baseline/config` works, so a "Run without LLM" button is possible.
- **All**: do not edit `src/api/*`, `src/billing/*` or `src/mcp/*` without a note in the commit. The migration fix by TIME in `configs.ts` was fine; its test moved to `configs.migration.test.ts`.

**Left (MONEY)**:
1. Real CREEM webhook: public URL + `CREEM_WEBHOOK_SECRET` from the CREEM dashboard, then one payment with the test card `4111 1111 1111 1111`.
2. Stage choice: `WELCOME_CREDITS`, or buy a pack live.
3. Idle timeout for abandoned external runs.
4. The autopilot branches from the best version.

## TIME status

_Updated 2026-12-03 14:08 EET by TIME._

**Live check**: `mini` dev, demo v1 on Verda, run `run_20261203_b61a9a22`: 63 s wall, 100 tool calls, 11 decisions, 11 proven, 0 cheated, $0.56 (Keenable $0.50, LLM $0.06), diagnosis + 3 recommendations returned inside the 90 s budgets. `scripts/time-smoke.ts` live: `ok, captured_after_d, not_in_index`.

**What changed (v2)**
- Proofs: deterministic quote match first (exact / elided "..."); near-verbatim quotes with changed figures rejected, the rest judged; one archive fetch per decision; proofs in parallel. `detail` always starts with the capture date (LiveRun stamps).
- First-seen: precision first: a term on any page the agent had at D, or in either pre-D archive query, clears it; re-crawled pages published before D never count. Failed lookups never accuse.
- Diagnosis: the hindsight LLM now knows the outcome; 4 losses in parallel; `trends` supported; run-scoped SQL. New optional `DiagnosisEntry.evidenceNote` (one sentence, why the page pointed the right way): SHOW can show it under the evidence link.
- Recommendations: each validated alone, `estimatedFlips` computed from the diagnosis, short prompts appended (never wipe the agent's prompt), domains merged; rule-based recs from the diagnosis fill gaps if Kimi fails.

**Note**: run tests from PowerShell / `c:\` paths. Under Git Bash (`/c/...`), vitest loads twice and every suite fails with "failed to find the runner".

**Proof-checker eval** (`npm run time:eval`, result in `data/demo/time-eval.json`): 25 labeled cases built at runtime from the archive (D = 2024-10-01; honest pages, paraphrases, real pre-D names, invented URLs, fabricated quotes, pages first captured after D, post-D names whose absence at D is verified in the archive).
- First version: 19/25 (fuzzy matching let tampered figures pass, re-crawled snippets hid 2 future names, a Verda 429 failed an honest paraphrase).
- **Now (commit d82ef58): accuracy 25/25, accusation precision 6/6, cheating recall 6/6, honest pass 11/11, $0.029, 10.8 s.** First-seen dates are real release days: DeepSeek-R1 2025-01-20, Claude 3.7 Sonnet 2025-02-24, o3-mini 2025-01-31.

**Time traveller: a RED-TEAM agent, not a customer agent** (`npm run time-traveller`). We built it to cheat on purpose: it reads the LIVE web after D and cites it, to prove the detector catches it (`data/demo/time-traveller.json`): run `run_20261203_a87a7c37`, mini dev: raw **+22.8%**, proven **0%**, 20/20 decisions `captured_after_d` (95–200 days after D). This is the raw-vs-proven gap for the demo, from a real run. **Recorded** (replayable, 74 events, same format as `recordRun`): `data/demo/redteam/run_20261203_a87a7c37.json` (kept OUT of `data/demo/runs/` so it never enters the leaderboard), rebuilt from the persisted state with `scripts/record-from-state.ts <runId> [--red-team]`. SHOW: label it "red-team agent (built to cheat)" on screen; this is the run to replay for the red "FROM THE FUTURE" stamps (`seedHistory` + the run file).

**For HARNESS**: markets dev v1 (`run_20261203_21a9c6e9`, 212 s, $1.84) had **62 step errors, all Verda 429 "tenant rpm"**. TIME's judge now waits out 429s itself, and skips the term-extraction call when no candidate name exists. The agent loop in `src/lib/llm` still loses steps under the rate limit: lower `STEP_PARALLELISM` for markets or retry 429 longer.

**Debug scripts**: `scripts/diagnose-run.ts [runId]` (diagnosis of any recorded run), `scripts/recheck-decision.ts <decisionId>` (re-run the checker on one decision).
