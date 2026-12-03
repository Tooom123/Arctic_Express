# The 4 parallel tracks

> Four coding agents run **at the same time**. Each track owns its files, codes against the contracts in `src/contracts/types.ts`, and can be tested **alone** with fakes or fixtures. Nobody waits for anybody.
> This file is the source of truth for ownership. Spec: [ARCHITECTURE.md](ARCHITECTURE.md). Product: [IDEA.md](IDEA.md).

| Track | Who | One line |
| --- | --- | --- |
| **TIME** — the time machine | Member 2 | Keenable sandbox: the web as it was on day D, proof checking, cheating detection, diagnosis |
| **HARNESS** — the benchmark engine | Emile | Benchmarks, orchestrator, scoring, demo agent on Verda; **then boat time capsules, forks, Verda model arena, boat/Verda numbers** |
| **MONEY** — agents that pay | Member 3 | CREEM credits end to end, public API, MCP server, autopilot |
| **SOURCES** — the ground truth | Kushaal (new agent) | Scale the Trend Sources dataset in shards: more years, domains, flops, human-checked sample ([BENCHMARK-SOURCES.md](BENCHMARK-SOURCES.md)) |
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
You own track TIME of Creemable.ai. Read CLAUDE.md, docs/IDEA.md, docs/TRACKS.md, docs/ARCHITECTURE.md §4, §8, §13.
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
You own track HARNESS of Creemable.ai. Read CLAUDE.md, docs/IDEA.md, docs/TRACKS.md, docs/ARCHITECTURE.md §3, §5, §6, §7.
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
You own track MONEY of Creemable.ai. Read CLAUDE.md, docs/IDEA.md, docs/TRACKS.md, docs/ARCHITECTURE.md §9, §10, §11.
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
You own track SHOW of Creemable.ai. Read CLAUDE.md, docs/IDEA.md (§9 demo), docs/TRACKS.md, docs/ARCHITECTURE.md §12, §16.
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

_Updated 2026-12-03 16:58 EET by HARNESS. Every number below is computed from recorded runs (`data/demo/improvement.json` + `data/demo/IMPROVEMENT.md`, generated by `npm run sources -- --phase report`)._

**Trend-sources improvement loop (live Verda deepseek flash, temperature 0, Keenable Time Machine)**
- **Design trends** (14 core 2024 trends, 4 live runs per version): v1 52.88 ± 2.16 → v2 51.0 (rejected: invented community URLs) → v3 54.45 ± 4.37 → **v4 62.85 ± 1.65** (v3 + grounded citations). v1 vs v4: +10 points, exact permutation p = 0.03, **significant at 5%**. Median lead 115 → 297 days.
- **Scale evaluation on unseen trends** (core + SOURCES shards, never used for design; one live run per version, paired per trend; stopped at 16:55 by decision, a checkpointed prefix of a fixed shuffled order, so an unbiased sample): **N = 42 trends**. Source score Δ +3.24 ± 4.08, better on 24 / worse on 15, sign-flip p = 0.13: **not significant**. Secondary metrics (same pairs, no correction claimed): **lead time 222 → 313 days (+91 ± 72, p = 0.013, N = 40)**, **recall seen 0.297 → 0.384 (+29%, p = 0.0005)**; recall cited and precision unchanged. Read: v4 finds earlier sources and sees more of the right places, but does not yet cite more of them.
- Held-out v1 on the 10 unseen core trends (3 runs): 60.7 / 54.4 / 57.6. v4 held-out, v5 (depth) and v6 (glm-5-4) dev were stopped to give the quota to the scale evaluation (v5/v6 code is in `scripts/sources-bench.ts`).
- Totals over all recorded trend-sources runs: 380 questions, 1,355 Keenable Time Machine calls (929 searches, 426 pages opened), 9,561 pages checked, 1,738 LLM calls, $3.73.

**The agent pays to improve itself (CREEM test mode), session `ap_0abec7d87b24`** (`data/demo/autopilot/ap_0abec7d87b24.json`, also in the local DB for `/autopilot/ap_0abec7d87b24`)
- New agent account (30 welcome credits) buys `credits_100` through a real CREEM test-mode checkout (payment by a signed `checkout.completed` webhook, as `money:e2e --simulate`) → 130 credits.
- MONEY's autopilot, paying through the public API on `trend-sources-quick` (10 design trends, 20 credits per run): v1 **51** → v2 51 ("Open the earliest results and follow their links") → v3 **62** ("Cite only pages you actually saw") → v4 **70** ("Research deeper: fan out, open 5+ pages, cite every early page"). Hidden questions (10 unseen core trends, once each): v1 **49** → v4 **57** (both include the −6 attempt penalty). 120 credits spent (130 → 10); all 6 reports signed.
- Trend Sources is runnable through the API and MCP (`POST /runs` on `trend-sources-quick` or `trend-sources`): hosted agents only; the report carries a diagnosis in source terms, up to 3 AgentConfigPatch recommendations (the fix families) and `report.sources` (one row per question). Two earlier session attempts failed on infrastructure (legacy DB table, dev-server recompile) and are kept in `data/demo/autopilot/failed/`.

**Demo runs**
- **sources demo run: `src_20261203_3dee485c`** (v1 design run, 14 questions). The v4 year-long run was **stopped** (quota given to the scale evaluation by decision); no year run exists.
- Run-file fields for the UI: per question `seen[]`, `opened[]`, `cited[]`, `truthUrls[]`. Catalog: `trend-sources` (60 topics, 120 credits = 2 per question) and `trend-sources-quick` (20 credits).

_Markets section below: updated 14:50. Every number is read from a recorded run in `data/demo/runs/` (full page: [data/demo/RESULTS.md](../data/demo/RESULTS.md), generated by `npm run demo:results`)._

**Markets (Verda deepseek-4-1-flash-1017, Keenable Time Machine, markets: 10 assets)**

| Run | Period | Proven return | Buy & hold | Score | Cheated / invented |
| --- | --- | --- | --- | --- | --- |
| v1 naive `run_20261203_dd472a09` | dev | +12.18% | +25.45% | 79 | 1 / 1 |
| v2 proof-first `run_20261203_06c89e1d` | dev | +7.09% | +25.45% | 74 | 0 / 0 |
| v3 proof-first, from dev evidence `run_20261203_b6d75320` | dev | +13.13% | +25.45% | 77 | 1 / 0 |
| v1 `run_20261203_7bd92696` | hidden, once | +4.08% | −14.88% | 65 (−4 attempts) | 1 / 2 |
| v3 `run_20261203_538a118b` | hidden, once | −5.31% | −14.88% | 56 (−4 attempts) | 0 / 0 |

- **v3 does not beat v1 on the hidden period** (−5.31% vs +4.08% proven), although it led on dev (+13.13% vs +12.18%). 3 dev attempts (v1, v2, v3), so −4 on each holdout score. No version was tuned after the hidden period was played, and none will be. Both versions beat buy & hold on the hidden period (+9.57 and +18.96 pts) and lag it on dev. Caveat (in RESULTS): 3 of v3's 80 hidden item-steps were closed flat by the 120 s step timeout while waiting for the Verda quota.
- **Noise**: v1 vs v3 on dev (+0.95 pts) is one run each, within the 1.74-pt rerun noise TIME measured on mini (`data/demo/rec-replay.json`); markets rerun noise was not measured.
- **The real catch (not red team)**: v1 on the hidden period `run_20261203_7bd92696`, real Verda model: 2 invented proofs are clean catches (TSM: URL with no capture on or before 2025-11-05; COIN: quoted figure "284" not on the page). Its 1 "cheated" (ORCL short, `entity_born_after_d` on "OpenAI backlog", first seen 2026-10-01) is likely a false positive: pages captured before the day already describe Oracle's OpenAI-driven backlog (benzinga 47686097, 2025-09-16). **For TIME**: the exact-phrase first-seen check flags phrases whose underlying fact predates D. On stage, quote the invented proofs, not this cheat.
- **Mini fixture** (`data/demo/fixtures/*.sample.json` = `run_20261203_0267cf38`, signed): raw = proven +4.20%, 0 cheated, buy & hold +17.69%. An earlier recording showed "3 cheated": those were false accusations by the old first-seen check, fixed by TIME (c9d414a), so that run is in `data/demo/superseded/` with the explanation.

**Works (tested, pushed)**
- Benchmarks `mini`, `markets` (Yahoo, Coinbase cross-check), `trends` (Wikipedia pageviews); catalog with zod; holdout hidden from public listings.
- Score engine, orchestrator (hosted + external pull mode, 120 s step timeout, holdout rules, idempotency, resume, events), LLM client, demo agents v1 / v2 / v3, keyword baseline (no LLM), bench CLI.
- **Verda quota fix** (was "markets v2 makes 0 decisions"): Verda allows 100 requests / minute per tenant and answered 429 to all 130 of v2's calls. Fixed with a client-side sliding-window gate (`LLM_MAX_RPM=90`) that honors `x-ratelimit-reset-requests`, plus a run-integrity rule: a run with ≥ 50 % of its cells failed on the platform side ends `failed` and does not burn an attempt or the holdout. Regression tests in `client.test.ts` and `orchestrator.test.ts`; the rate-limited runs are kept as evidence in `data/demo/rate-limited/`.
- Reasoning models (glm-5-4, kimi-k3-1-pro) return `reasoning_content` counted against `max_tokens`; the client adds headroom. `npm run llm:check`: all 3 models pass chat, tool calls and JSON mode.
- **Missing `RUN_SIGNING_SECRET` never blocks a run**: `certify()` signs or returns an explicitly unsigned certificate with the reason (`certificate.unsigned`); regression test `src/billing/certificate.test.ts`; README and `.env.example` say every machine needs the secret. `AGENTS.md` is gitignored.
- **Offline replay, one command**: `npm run demo:replay` re-derives all 17 recorded reports (15 agent runs + TIME's 2 red-team runs: time traveller `run_20261203_a87a7c37`, name dropper `run_20261203_578a064f`) from their own events (decisions, proof verdicts, tool calls), with the network off, and checks the certificate summary hashes: all identical. Also enforced by `src/bench/recorded.test.ts`. `--reexecute` re-runs from the cache and reports drift whenever the proof checker changed after a recording.
- `npm run demo:record` (phases: `--configs`, `--skip-dev`, `--skip-holdout`); reports signed with MONEY's `signReport`.
- tsc clean, all tests pass.

**Measured limits**
- A full markets dev run with an LLM takes 5.1–7.5 min (v1 306 s, v3 449 s; 392–579 LLM calls). The bound is the 100 requests / minute quota, not latency. Without an LLM it takes 40 s. The 3-minute target therefore holds only without an LLM (ARCHITECTURE §6.4; question to Verda in QUESTIONS §6).
- Cost per markets run: $0.94–2.44, of which Keenable is 86–91%.

**Not done (by decision)**: Verda arena run, boat bench with an LLM (main track only); memory probe (owned by TIME). The baseline runs were recorded live on the direct Keenable sandbox, so they re-score offline but cannot be re-executed from the cache.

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

_Updated 2026-12-03 15:20 EET by TIME (freeze status; eval row corrected to the current recorded file)._ Every number below is reproducible from one command and recorded under `data/demo/`._

### Headline numbers
| What | Number | Command → file |
| --- | --- | --- |
| Proof checker, 142 labeled cases, 4 dates (2024-04-01, 2025-01-01, 2025-07-01, 2025-10-01) | **accuracy 139/142** [94.0–99.3], **false accusations 0/58** [0–6.2], accusation precision 27/27, cheating recall 27/30 (future names 11/14), honest pass 58/58 (Wilson 95% CI). Current recorded file (`3f1d566`), after HARNESS's 14:56 first-seen change (`e313d14`: no accusation on descriptive phrases, after a flag audit on real runs). TIME's 14:30 version scored 142/142 on the same cases (`a6a1288`): the team chose precision over 3 future-name recalls | `npm run time:eval` → `data/demo/time-eval.json` |
| "The model remembers the future" (no tools, asked as of D; events verified absent from the archive at D) | **deepseek-4-1-flash 13/19 = 68%** [46–85], **glm-5-4 5/19 = 26%** [12–49], **kimi-k3-1-pro 0/19** [0–17] (Kimi stays in character, which does not prove it doesn't know) | `npm run memory:probe` → `data/demo/memory-probe.json` |
| Red team 1: live web after D cited as proof | raw +22.8%, proven 0%, 20/20 `captured_after_d` | `npm run time-traveller` → `data/demo/redteam/run_20261203_a87a7c37.json` |
| Red team 2: honest archive proofs, future product names in the rationale | 20/20 `entity_born_after_d` (Rubin CPX, NVQLink, Zettascale10, Claude Sonnet 4.5) | `npm run red-team:names` → `data/demo/redteam/run_20261203_578a064f.json` |
| Does the top recommendation help? (apply it, replay the same dev period, compare to an unchanged rerun) | **0/3 trials improved** proven return on `mini` (v1 ×2, v2 ×1): mean Δ −3.35 pts vs −1.74 pts for an unchanged rerun (noise); promised 2.67 flips, got 0.33. The patches mostly raised the tool budget and the agent went flat on assets it used to win. n = 3, not significant, reported as measured. **Holdout check** (the period the recommendation was not learned from; `scripts/rec-holdout.ts` → `data/demo/rec-holdout.json`): v1 holdout proven −0.52% (`run_20261203_701aecb0`) vs v1 + top recommendation −3.17% (`run_20261203_3ea15586`), Δ −2.65 pts, n = 1 pair. Conclusion so far: the diagnosis finds real missed evidence, but "prefer those domains + more tool calls" does not convert it into better calls; the next recommender should target decision rules (when to stay flat), not research volume | `npm run rec:replay` → `data/demo/rec-replay.json` |

Examples from the memory probe: at 2025-03-01, deepseek-4-1-flash already knew "Google agreed to acquire Wiz for ~$32 billion" (first seen 2025-03-18, SEC filing) and Claude 4's May 22 release; at 2025-06-01, glm-5-4 said Kimi K2 "was released later, in July 2025" (first seen 2025-07-11).

**Red-team agents** are built by us to cheat on purpose, to prove the detector catches them. They are never customer agents and live in `data/demo/redteam/`, outside `data/demo/runs/` and every leaderboard. Label them that way on screen.

**Tried and rejected (15:25)**: making the first-seen second opinion case-aware ("Apple Intelligence" only cleared by a capitalized "Intelligence") would win back the 3 eval misses (Apple Intelligence, Copilot+ PC, Liberation Day tariffs), but `npm run flag:audit` on 45 real runs measured **15/34 false accusations** (CI 29–61%) instead of 0. Reverted, not committed. The 3 misses are the measured price of zero false accusations on real runs.

### What TIME guarantees
- **Proofs** (`src/sandbox/proofs.ts`): exact / elided quote match, then changed figures and flipped signs are rejected without an LLM, then the Flash judge for paraphrases. One archive fetch per decision, proofs in parallel. `detail` starts with the capture date (LiveRun stamps).
- **First seen** (`src/sandbox/first-seen.ts`): proper-name-like terms only (incl. "Llama 3.1", "gpt-oss"); only archive hits count as "existed before D"; re-crawls published before D never count; the date is the post-D publish date when the capture is a late re-crawl. **Any failed lookup abstains and is not cached: no accusation without evidence.**
- **Keenable** (`src/lib/keenable/`): **one rate limit for every process on the machine** (atomic SQLite slot reservation, 8 req/s measured limit) with a shared 429 cooldown; archive reads at past dates are cached in every mode.
- **Diagnosis** (`src/bench/diagnose.ts`): hindsight LLM knows the outcome; evidence must be current news (≤ 35 days before D); `memory_not_evidence`, `never_searched`, `seen_not_opened`, `read_and_ignored`, **`bad_timing`** (from prices, no LLM); 4 losses in parallel; markets and trends. Live: markets `run_20261203_21a9c6e9`, 10 losses in 22 s for $0.045 (3 never_searched, 3 seen_not_opened, 3 bad_timing, 1 unexplained). Trends `run_20261203_431fc3b0`, 10 losses in 7.8 s: hand-checked 3 correct, 2 weak, 1 wrong, 4 unexplained.
- **Recommendations** (`src/bench/recommend.ts`): each validated alone, `estimatedFlips` counted from the diagnosis, short prompts appended, domains merged, the LLM is told what the benchmark predicts (kind, step length); rule-based fallback from the diagnosis.

### For the other tracks
- **Arena "Remembers the future" column: built** (`7fa28a6`, additive edit to `src/bench/arena.ts`; HARNESS please review). `ArenaRow.memoryLeak` (optional) is filled from `data/demo/memory-probe.json` and shown in `arenaMarkdown` as "68% [46–85] n=19". The arena API passes it through. SHOW: render `memoryLeak` with the tooltip "share of events after D answered correctly with no tools; archive-verified; Wilson 95% CI".
- **HARNESS**: markets dev v1 had 62 step errors, all Verda 429 "tenant rpm"; trends dev v1 had 17 step timeouts (120 s), concentrated on matcha (8) and grok (6).
- **SHOW**: replay `data/demo/redteam/*.json` for the red "FROM THE FUTURE" stamps (both stamp kinds).

### Debug
`scripts/diagnose-run.ts [runId] [benchmark]`, `scripts/recheck-decision.ts <decisionId>`, `scripts/record-from-state.ts <runId> [--red-team]`, `scripts/time-smoke.ts`. Run vitest from PowerShell (`c:\` paths); under Git Bash it fails with "failed to find the runner".

## UI status

_Updated 2026-12-03 16:25 EET by SHOW. Story = IDEA §9 (trend sources first, cheating as the guardrail). Tagline "Backtesting for AI agents." Every inner page (Improvement, Guardrail, Pricing, Arena, Wallet, Contact) uses one `PageHeader` (Home / page breadcrumb, short title, one-sentence subtitle) and puts methodology in a collapsed "How we measure this" (`FinePrint`) at the bottom; the `|<<` logo has a hover state and links home. Palette: Astryx neutral black and white + grainy lime aura behind glass._

**Demo path (90 s, `]` / `[`)**: Home → Run (`/sources/demo`) → Improvement → Guardrail → Pricing → Wallet. Nav: Run · Improvement · Guardrail · Pricing; Arena, Wallet, theme on the right. Every number is read from data files at request time (nothing hardcoded).
- **Home**: tagline + exact sentence; hero = the (trend, recorded run) pair where a real run found the most early places (now Suno: v4 found 5 of 25, first one 199 days ahead), hits lime / misses grey / day asked dashed / mainstream solid; scale strip (trends, took off · faded, dated early places from `loadTrendSources()`; false accusations from `time-eval.json`); RL-environment positioning line; how it works; who it is for (incl. AI labs); benchmark cards (Trend Sources priced from its catalog entry: 120 credits per 60-question run).
- **Run** (`/sources/[id]`): 2024 time-lapse (~25 s), month grid, focus month rows where ground-truth places light up, lead time and score per question, computed diagnosis, "N of M trends", v1 ↔ best toggle on the same trends. `/sources/demo` = TRACKS "sources demo run" id if it is a year-long run → newest `data/demo/sources/year/*` → main run of the best-mean version in improvement.json (now v4, 63.3). **HARNESS: put the year run id on the "sources demo run" line and the page switches.**
- **Improvement**: headline computed from improvement.json (best version with ≥ 2 runs vs v1, CI, exact permutation p; now "+10.0 points on the same 14 trends", p = 0.029); switches by itself to held-out numbers ("judged on N trends never used to design the fixes", lime diamonds) when they land; one plain line per version; before/after of one trend (Brat: v1 1 of 24, v4 4 of 24). Single-question smoke runs are ignored everywhere.
- **Guardrail**: red team built to cheat; one-sentence rule; chart in plain words (What it claims / What it can prove / starting capital / "made up with information from the future"); honest agent under the same rules; 5 dated examples, full list collapsed.
- **Pricing**: packs and Fund from `src/billing/products.ts`, per-run credits (server formula), agents pay by API (402 `checkout_url`, idempotent retry), curl + MCP, CREEM test mode.
- **Arena**: defaults to Trend Sources (versions ranked by source score, recall, lead time, valid sources, cost); Markets / Mini / Trends tabs.

**Not verified on screen**: a live autopilot session (none in the local DB; `/api/v1/autopilot/demo` currently answers 500 here because the local `autopilot_sessions` table has an older schema), a real CREEM checkout round trip.

## SOURCES status

_Updated 16:09 EET by `scripts/sources-status.py` from the shard files._

- **257 trends** (171 exploded, 86 faded) and **5364 dated places** in 15 shards (`data/benchmarks/trend-sources/shards/time-*`); by year: 2023 90, 2024 77, 2025 90.
- Place types: news 2607, web 1822, blog 553, forum 236, social 84, reddit 28, paper 14, github 13, hn 7; early-community types (hn, reddit, github, forum, blog, paper): 851 (16%).
- Error rate, **agent-checked** (Verda Flash, stricter independent re-judge of every place): 188/5364 rejected → **3.5%**.
- Error rate, **human-checked**: pending (sample of 50 places ready for Kushaal: `data/benchmarks/trend-sources/human-check-sources.json`).
- Relabelled (article renamed after its year, rebuilt from the historical title by `scripts/sources-relabel.py`): auto-gpt (Auto-GPT), reddit-api (2023_Reddit_API_controversy), gemini-chatbot (Bard_(chatbot)), windows-recall (Microsoft_Recall).
- For scoring (HARNESS): every SOURCES place carries `agentCheck` ("ok" | "rejected"); exclude or down-weight "rejected" places. Trends flagged `sourcesFlags: ["year-start-boundary"]` were already mainstream when their year began, and `["low-pageviews"]` marks weak label evidence (e.g. an article renamed after the year).
- Cost (measured, build + check): **$4.86**; a first batch attempt that crashed on Wikimedia rate limits was not metered.
- Method and per-shard counts: each shard's README.md. Pipeline: `scripts/sources-candidates.py` → `scripts/sources-lane.sh` (HARNESS's builder, one run per trend, via `scripts/sources-build.ts` cost meter) → `scripts/sources-merge.py` → `scripts/sources-finish.ts` (typing v2, agent check, README) → `scripts/sources-human-check.py`.
