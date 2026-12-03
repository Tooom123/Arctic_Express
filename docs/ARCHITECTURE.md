# Technical spec — Creemable.ai

> The product is described in [IDEA.md](IDEA.md). This file says **how to build it**: modules, contracts, algorithms, API, money, schedule.
> Types live in [`src/contracts/types.ts`](../src/contracts/types.ts): that file is the reference, this document explains it.
> Any value marked **[TO VERIFY]** depends on a test or a workshop (see [QUESTIONS.md](QUESTIONS.md)).

## 1. Overview

```
                 ┌──────────────────────── src/app (Next.js) ─────────────────────────┐
 Humans ───────► │ /                  benchmark catalog                               │
                 │ /runs/[id]         live run (simulated clock, tool calls, 2 curves) │
                 │ /autopilot/[id]    iterations, credits spent, v1 vs final           │
                 │ /api/v1/*          API (402 when out of credits)                   │ ◄── Agents (HTTP)
                 └───────┬───────────────────────────────┬──────────────────────────────┘
 Agents (MCP) ─► src/mcp ┤                               │
                         ▼                               ▼
        src/bench (M2)                            src/billing (M3)
        catalog · orchestrator · score            accounts · credits (reserve/settle/refund)
        diagnose · recommend                      certificate · lib/creem
                         │
                         ▼
        src/sandbox (M1): search / fetch / now / submit_decision, log, proofs, first-seen
                         │
                         ▼
        src/lib/keenable (as_of, cache, cost)   src/lib/llm (Verda Inference)   src/lib/cache (SQLite)

        src/agents/demo (M1): our agent, tool loop on Verda
        src/agents/autopilot (M3): the agent that buys its runs, reads its report, edits its config
        src/exec (M4): where a run executes — local (in-process) or boat (isolated VM, forks)
```

## 2. Modules and owners

> **Ownership is now defined in [TRACKS.md](TRACKS.md)**: 4 parallel tracks (TIME, HARNESS, MONEY, SHOW) with balanced work and ready-to-paste briefs. Mapping from the old labels: M1 → TIME, M2 → HARNESS (plus the demo agent and `lib/llm`), M3 → MONEY (CREEM, API, MCP, autopilot), UI + M4 → SHOW. The "Module" column below is kept for the file list only.

| Path | Content | Module |
| --- | --- | --- |
| `src/contracts/types.ts` | Contracts | All 3 |
| `src/lib/config.ts` | Only reader of `process.env` | All 3 |
| `src/lib/keenable/` | Keenable client (search, fetch, Time Machine), rate limit, cache, cost | M1 |
| `src/lib/cache/` | SQLite: HTTP cache, runs, logs, accounts, webhook events | M1 |
| `src/lib/llm/` | Verda Inference client (OpenAI-compatible), tools, cost | M1 (shared) |
| `src/sandbox/` | `tools.ts` (tools of the agent under test), `proofs.ts` (verification), `first-seen.ts` (birth date of an entity) | M1 |
| `src/agents/demo/` | Our agent: tool loop on Verda, configs `v1.json`… | M1 |
| `src/bench/` | **Harness**: `catalog.ts`, `orchestrator.ts`, `score.ts` | M2 |
| `src/bench/` | `diagnose.ts`, `recommend.ts` (LLM + Keenable, next to proof checking) | M1 |
| `data/benchmarks/` | Versioned definitions and data (`<id>/benchmark.json`, `prices.csv`, `trends.json`) | M2 |
| `src/billing/` | `accounts.ts`, `credits.ts`, `certificate.ts` | M3 |
| `src/lib/creem/` | CREEM client, webhooks | M3 |
| `src/agents/autopilot/` | Self-improvement loop (an API client like any other) | M3 |
| `src/app/`, `src/mcp/` | UI, API routes, MCP server (tools provided by M1) | M3 |
| `src/exec/` | `Executor` interface: `local` (default) and `boat` (VM per run, egress lockdown, forks) — §16 | M4 |
| `infra/boat/` | VM image setup (Node, repo, worker, firewall) and snapshot script | M4 |

**Dependency rule**: `sandbox` and `bench` know nothing about CREEM. Only `billing` and the API routes charge money.

## 3. Benchmarks (M2)

### 3.1 Format

A benchmark = a folder `data/benchmarks/<id>/` (versioned, see `.gitignore`):
- `benchmark.json`: a `Benchmark` object (see types);
- `prices.csv` (markets): `date,itemId,close`, **weekly** closes covering `dev` and `holdout` plus one step after the end;
- `trends.json` (trends): `[{ itemId, outcome: "exploded" | "faded", measuredAt }]`, computed ahead of time by M2.

`catalog.ts` loads every folder at startup. A `status: "catalog"` benchmark is displayed (name, audience, price) but `POST /runs` returns `409 benchmark_not_live`.

### 3.2 Today's benchmarks

| id | Status | Universe | Periods | Step | Price (credits / step × item) |
| --- | --- | --- | --- | --- | --- |
| `mini` | live | 5 assets | dev: 4 steps; holdout: 4 steps | 7 d | 1 |
| `markets` | live | 10 assets tied to trends (AI, semiconductors, crypto…) | dev: 13 steps (3 months); holdout: 8 steps (2 months) | 7 d | 2 |
| `markets-pro` | catalog | 50 assets | 12 months | 7 d | 3 |
| `trends` | live if time allows | 20 terms, **successes and failures** | dev: 8 steps; holdout: 4 steps | 14 d | 1 |
| `prediction-markets` | catalog | resolved yes/no questions | — | — | 2 |
| `startups` | catalog | startups, 12-month outcomes | — | — | 3 |

**Periods**: coverage tested with Time Machine search at 2024-04, 2025-01, 2025-07 and 2025-10: 50 results per query at every date, none from the future. Default: dev `2025-07-01 → 2025-09-30`, holdout `2025-10-01 → 2025-11-30`. M2 can still move them (e.g. to 2024) if a model's knowledge cutoff makes the raw / proven gap more visible.

**Prices**: a free public source chosen by M2, downloaded once as CSV, credited in the README. **[TO VERIFY]**

### 3.3 Decision expected at each step

At each simulated step D, the agent submits at most one decision per item: `side` (`long`, `short` or `flat`), `confidence` (0..1), `proofs[]` and `rationale`. An item without a decision counts as `flat`. A decision holds until the next step.

- **markets**: the item's return between D and D + `stepDays` (`prices.csv` closes).
- **trends**: `long` = "will blow up", `short` = "will fade". Correct if it matches `trends.json`.

## 4. Sandbox (M1)

### 4.1 Tools exposed to the agent under test

| Tool | Input | Output | Rule |
| --- | --- | --- | --- |
| `now` | — | `{ simDate }` | Never the real date |
| `search` | `{ query, maxResults? ≤ 10 }` | `SandboxPage[]` (no `content`) | Web on day D, see §4.2 |
| `fetch` | `{ url }` | `SandboxPage` with `content` (truncated to 8,000 characters) | Version of the page on day D |
| `submit_decision` | `{ itemId, side, confidence, proofs[], rationale }` | `{ decisionId }` | Rejected (400) if `itemId` is outside the universe or the step is closed |

Every call produces a `ToolCall` in the log (streamed to the UI). The config's `maxToolCallsPerStep` budget is enforced **by the sandbox**, not by the agent: beyond it, the response is `429 step_budget_exhausted`.

### 4.2 Two Keenable modes

**Time Machine is enabled on our key (tested).** Search, fetch and versions all answer 200. On 12 test searches (3 queries × 4 dates from 2024-04 to 2025-10), **0 of 600 results were captured after `as_of`**, and every query returned 50 results. The most recent result is usually captured **1 to 4 weeks before `as_of`**, and many results are years old: the demo agent's prompt should put the month and year in its queries to get fresh pages. Fallback mode stays in the code in case the key loses access.

| | Time Machine mode (`KEENABLE_TIME_MACHINE_ENABLED=true`) | Fallback mode (Time Machine returns 403) |
| --- | --- | --- |
| `search` | `POST /v1/time-machine/search` `{ query, as_of, max_results }` (tested: returns `title, url, snippet, published_at, acquired_at`) | `/v1/search` with `acquired_before = D` and `published_before = D` |
| `fetch` | `POST /v1/time-machine/fetch` `{ urls, as_of }` (RFC 3339 with timezone; tested: returns `status, acquired_at, published_at, title, content`). `not_captured` → page refused, `blockedFuture += 1` | **No full page**: we return the title + snippet already seen. Reading today's page would be a leak. |
| Defense in depth | Any result with `capturedAt > D` is dropped and counted in `blockedFuture` | Same |

Never date anything from `published_at` alone (back-dated SEO pages): the date that counts is the **capture**.

### 4.3 The customer's Keenable key

Keenable's terms limit the API to internal use and forbid redistributing raw outputs (see [ui/keenable-ui.md](ui/keenable-ui.md)). Therefore:
- an **external** agent sends **its own key** in the `X-Keenable-Key` header on every call. It is never stored or logged;
- our key (`KEENABLE_API_KEY`) is used **only** for our demo agent, proof checking and building the benchmarks;
- final status to confirm with Keenable **[TO VERIFY]**.

### 4.4 Proof checking (`proofs.ts`)

For each proof of a decision, in order, stopping at the first failure:
1. **Exists at D**: the URL was returned to the agent by `search` or `fetch` in this run, at a date ≤ D. Otherwise, Time Machine `fetch` at D (or a search for the URL with `acquired_before = D` in fallback mode). Not found → `not_in_index`.
2. **Date**: `capturedAt ≤ D`, otherwise `captured_after_d`.
3. **Content**: the quote appears in the page text at D (normalized comparison: lowercase, whitespace, punctuation). Otherwise, a Flash judge: "does this page, as is, support this claim?" (JSON yes/no). No → `not_supported`. In fallback mode without a full page, compare against the snippet.
4. **Entities born after D** (`first-seen.ts`): Flash extracts at most 3 rare terms from `rationale` (product names, events, neologisms). For each: exact search with `acquired_before = D`. Zero results containing the term, **and** results after D → `entity_born_after_d`, with the first capture date found in `detail`. Results cached per term.

A proof that passes all 4 steps is `ok`.

## 5. Demo agent (M1)

- `src/agents/demo/configs/v1.json`: a deliberately naive `AgentConfig` (short prompt, no preferred sources, `requireProof: false`).
- Loop per step: system message = `systemPrompt` + simulated date + universe; tools in OpenAI format (Verda supports tool calling); up to `maxToolCallsPerStep` calls; ends when every decision of the step has been submitted.
- Default model: `deepseek-4-1-flash-1017` (fast, cheap).
- The same code runs **no-code** agents (a config written by a user, hosted by us).

## 6. Orchestrator and runs (M2)

### 6.1 Lifecycle

`reserved` → `running` → `scoring` → `done`, or `failed` at any stage.
1. The API creates the `Run` and reserves credits (§9). Status `reserved`.
2. `steps` = dates from `period.from` to `period.to` every `stepDays`.
3. For each step: hosted agent → the orchestrator calls `agents/demo`; external agent → the orchestrator **waits** for the agent's calls (`next_step`, tools, `submit_decision`, then `end_step`). Maximum time per step: 120 s, after which the step is closed (remaining items = `flat`).
4. `scoring`: proofs (§4.4), then score (§7), diagnosis and recommendations (§8, `dev` runs only).
5. `done`: final billing (§9) and certificate.

### 6.2 External agents: "pull" mode

The external agent drives time itself, which works the same over MCP and HTTP:
- `next_step(runId)` → `{ simDate, universe, remainingToolCalls }` or `{ done: true }`;
- the §4.1 tools with the `runId`;
- `end_step(runId)` → closes the step.

### 6.3 Hidden period

- A `holdout` run is only possible if the **same config version** has at least one finished `dev` run.
- **Once per config version.** A second call returns the existing report (idempotent).
- The holdout report contains **no diagnosis and no recommendation**: the agent learns nothing from the hidden period.

### 6.4 Measured (HARNESS, 2026-12-03, recorded runs in `data/demo/runs/`)

Keyword **baseline agent** (no LLM, `src/agents/demo/baseline.ts`) on the real sandbox (Keenable Time Machine, `SANDBOX=keenable`), all steps in parallel (`--step-par`), 10 items per step in parallel:

| Run | Items × steps | Tool calls | Wall | Keenable cost | Raw = proven return | Score |
| --- | --- | --- | --- | --- | --- | --- |
| mini dev (`run_20261203_07d7f05e`) | 5 × 4 | 60 | 5.7 s | $0.16 | +3.87% | 80 |
| markets dev (`run_20261203_825904e5`) | 10 × 13 | 390 | 40.2 s | $1.10 | +7.09% | 75 |
| markets holdout (`run_20261203_15dc4123`) | 10 × 8 | 240 | 21.6 s | $0.68 | −8.17% | 48 |

- A full markets run fits well under the 3-minute target on the sandbox side; LLM agents add the Verda latency (measured by `npm run llm:check` once the key is set).
- **Day boundary finding**: with `as_of` = end of D, the same baseline on mini dev returned +8.66% instead of +3.87%: it read Oracle's FY26 Q1 story captured 2025-09-09 21:15 UTC for a decision executed at the 2025-09-09 close. The boundary is now **D 00:00 UTC** everywhere (same as track TIME's `boundary`).
- The baseline is a good dev/holdout cautionary tale: +7.09% on the visible months, −8.17% on the hidden ones.
- **LLM agents on Verda (deepseek-4-1-flash-1017)**, full table in [`data/demo/RESULTS.md`](../data/demo/RESULTS.md): markets dev v1 `run_20261203_dd472a09` = 392 LLM calls + 649 tool calls, $1.26, 306 s of run wall time; v2 `run_20261203_06c89e1d` = 510 LLM calls + 765 tool calls, $1.55, 339 s. The two ran at the same time and shared one quota.
- **The 3-minute target does not hold with an LLM, and the cause is the quota, not latency.** Verda Inference allows **100 requests / minute per tenant** (`x-ratelimit-limit-requests: 100`, `x-ratelimit-reset-requests`, measured 2026-12-03). A markets dev run made 392–579 LLM calls (agent turns; v1, v2, v3), so about 4–6.5 minutes at the quota alone, whatever the parallelism. The sandbox side alone is 40 s (keyword baseline above). The client now holds a sliding-window gate at `LLM_MAX_RPM=90` and honors the reset hint on 429; before that, parallel runs starved each other (`data/demo/rate-limited/`). Nothing else bounds it: steps run in parallel (`--step-par`), so a higher quota shortens a run directly. Asked in QUESTIONS §6.
- **Run integrity**: a run where ≥ 50 % of the (step × item) cells failed on the platform side (LLM quota / 5xx / timeout / offline cache miss) ends `failed`, does not count as an attempt, and does not consume the one holdout run of its config version (`infraFailureShare` in `src/bench/orchestrator.ts`).
- **Market reference** (equal-weight buy and hold of the universe over the same steps, from `prices.csv`; now in every report as `marketReturnPct` and `EquityPoint.marketUsd`): markets dev +25.45%, markets holdout −14.88%, mini dev +17.69%, mini holdout +3.08%. So the baseline lagged the market by 18.4 pts on dev but beat it by 6.7 pts on the holdout.

## 7. Score (M2)

### 7.1 Curves

- Starting capital `startingCapitalUsd`, split equally across the N items.
- Weight of an item at step t: `w = s × c`, with `s = +1` (long), `-1` (short) or `0` (flat), and `c` the confidence.
- Step return: `R_t = (1/N) × Σ w_i × r_i,t`. Capital: `E_t = E_{t-1} × (1 + R_t)`.
- **Raw curve**: every decision.
- **Proven curve**: decisions that are not "proven" (at least one `ok` proof and no `captured_after_d` or `entity_born_after_d`) are set to `w = 0`.
- **trends**: no capital. The curves show the cumulative number of correct decisions (raw / proven).

### 7.2 Score out of 100

```
score = round( 40 × provenHitRate
             + 30 × validProofRate
             + 30 × clamp((provenReturnPct + 20) / 40, 0, 1) )   − attemptPenalty
provenHitRate  = correct proven decisions / proven decisions (0 if none)
validProofRate = proven decisions / non-flat decisions
attemptPenalty = holdout only: min(20, 2 × (number of dev runs in the lineage − 1))
```

For trends, the return term is replaced by `30 × provenHitRate`. The formula is **the same for every agent** on a benchmark, and it is shown in the UI.

### 7.3 Counters

Defined in `Counters` (types). A "memory only" decision is not "proven cheating": the two are shown separately.

## 8. Diagnosis and recommendations (M1)

### 8.1 Diagnosis, for each losing decision of a `dev` run

1. No valid proof → `memory_not_evidence`.
2. Otherwise, **hindsight search**: Flash, which knows the outcome, writes 2 queries. Keenable search on day D. Flash judges the top 5 results: "did this page, from before D, point to the right side?". Keep the best page found (`evidenceUrl`).
   - URL never returned to the agent → `never_searched`;
   - returned by `search` but never read → `seen_not_opened`;
   - read with `fetch` → `read_and_ignored`.
   - No page found → no diagnosis ("the information did not exist"), counted separately.
3. `bad_timing`: outside the minimal scope.

Cost control: at most 10 losing decisions diagnosed per run (the most costly ones in money).

### 8.2 Statistics

- `bySource`: domain of each decision's first `ok` proof → hit rate per domain.
- `calibration`: confidence buckets `0-0.5`, `0.5-0.7`, `0.7-0.9`, `0.9-1` → average confidence vs actual hit rate.

### 8.3 Recommendations (`recommend.ts`)

Kimi K3.1 Pro receives: the current config, diagnosis counts per category, `bySource`, `calibration` and 5 example losing decisions with their `evidenceUrl`. It returns **at most 3** `Recommendation` objects as JSON, **validated with zod**. A `patch` that touches a parameter not declared in `AgentConfigPatch`, or goes out of bounds, is rejected.

Expected mapping:
- `memory_not_evidence` → `requireProof: true`, prompt;
- `never_searched` → `preferDomains`, `maxToolCallsPerStep`;
- `read_and_ignored` → prompt, `model`;
- poor calibration → `minConfidence`.

`estimatedFlips` = number of losing decisions in the targeted categories.

## 9. Money (M3, CREEM in test mode)

### 9.1 Products (declared in `scripts/creem-bootstrap.ts`)

| Product | Type | Content | Price (assumption) |
| --- | --- | --- | --- |
| 100-credit pack | one-time | 100 credits | €10 |
| 1,000-credit pack | one-time | 1,000 credits | €80 |
| Fund | monthly subscription | 10,000 credits / month, access to `markets-pro` | €499 / month |

Packs are credited by our handler (§9.3). A new account gets 30 free credits (enough for one full `mini` run).

**Estimated cost of one step × item**: about 3 searches + 2 Keenable reads (about $0.02) + Flash (under $0.01). At 2 credits (€0.20), the margin is comfortable. The cost panel shows the real cost of each run.

### 9.2 Accounts and authentication

- `POST /api/v1/accounts` `{ kind }` → `{ accountId, apiKey: "hs_…" }`. The key is shown once; we store its sha256.
- Create the CREEM customer and the credits account (`unit_label` = `CREEM_CREDITS_UNIT_LABEL`), then `credit` 30 with `idempotency_key = welcome_<accountId>`.
- Authentication: header `Authorization: Bearer hs_…` (HTTP) or connection parameter (MCP).
- Daily cap per account (`dailySpendCapCredits`, default 500): exceeded → `429 daily_cap_reached`.

### 9.3 Flow

1. **Estimate**: `steps × items × creditsPerStepItem`.
2. **Reserve**: `debit(estimate)`, `idempotency_key = reserve_<idempotencyKey>`. Insufficient balance (CREEM 422) → **402** `PaymentRequired`, with a `checkout_url` (`POST /v1/checkouts`, `metadata.account_id`, `metadata.pack`).
3. **Purchase**: `checkout.completed` webhook (HMAC signature of the raw body, deduplicated by event id) → **our handler** calls `credit(pack)`, `idempotency_key = checkout_<checkoutId>`.
4. **Settle** at the end:
   - amount due = steps actually played × items × price;
   - difference with the reservation → `credit(difference)`, `idempotency_key = refund_<runId>`;
   - `failed` run with no step played → `reverse` of the reservation transaction.
5. **End-to-end idempotency**: same caller `idempotencyKey` → same `runId`, no new reservation.

### 9.4 Certificate

`summaryHash` = sha256 of the canonical JSON (sorted keys) of the summary described in `Certificate`. `signature` = HMAC-SHA256(`summaryHash`, `RUN_SIGNING_SECRET`). Public verification: `GET /api/v1/certificates/:runId` → `{ valid, summary }`.

## 10. Autopilot (M3)

The agent improves itself **through the public API like any customer** (it pays, it gets 402s).

```
v = current version ; best = v
while iterations < maxIterations AND credits spent < maxCredits:
    report = dev run (v)                        ← pays
    if report.score ≤ score(best) + 1 twice in a row: stop "stopped_no_gain"
    else best = v if better
    reco = first recommendation not tried yet
    v = update_config(reco.patch)               ← new version
end
holdout(v1) then holdout(best)                  ← once each
```

- Defaults: `maxIterations = AUTOPILOT_MAX_ITERATIONS` (4), `maxCredits = AUTOPILOT_MAX_CREDITS`.
- Same guardrails everywhere: daily cap, hidden period never visible, attempt penalty, patches validated by zod.
- Human approval before production is a simple flag on the session (`approved`), outside the minimal scope.

## 11. API and MCP

```
POST /api/v1/accounts                          { kind } → { accountId, apiKey }
GET  /api/v1/balance                           → { balance, dailySpent, dailyCap }
GET  /api/v1/benchmarks                        → Benchmark[] (without holdout dates or outcomes)
POST /api/v1/runs                              RunRequest → 202 { runId } | 402 PaymentRequired | 409 | 429
GET  /api/v1/runs/:id                          → { run, report? }
GET  /api/v1/runs/:id/stream                   → SSE: ToolCall, Decision, ProofCheck, EquityPoint, status
POST /api/v1/runs/:id/next-step                → { simDate, universe, remainingToolCalls } | { done: true }   (external)
POST /api/v1/runs/:id/tools/:tool              §4.1 tools (external; X-Keenable-Key header)
POST /api/v1/runs/:id/end-step                 (external)
GET  /api/v1/agents/:agentId/config            → AgentConfig (hosted)
POST /api/v1/agents/:agentId/config            AgentConfigPatch → AgentConfig (version + 1)
POST /api/v1/autopilot                         { agentId, benchmarkId, maxIterations?, maxCredits? } → 202 { sessionId }
GET  /api/v1/autopilot/:id                     → AutopilotSession (+ SSE /stream)
GET  /api/v1/certificates/:runId               → { valid, summary }
POST /api/v1/arena                             { benchmarkId, configVersion, models } → 202 { runIds }   (§16.4)
GET  /api/health                               → 200 (used by the boat isolation test)
POST /api/webhooks/creem                       → 200 (HMAC, idempotent)
```

MCP tools (`src/mcp/server.ts`, streamable HTTP transport) use the same names as [IDEA.md](IDEA.md):
- catalog and money: `list_benchmarks`, `get_balance`;
- runs: `start_run`, `get_report`, `run_holdout`;
- configuration: `update_config`;
- simulated time and decisions: `next_step`, `search`, `fetch`, `now`, `submit_decision`, `end_step`.

`replay` = `start_run` on the same period with a new version: the cache makes it fast and cheap. Without credits, every paid tool returns the 402 body (`checkout_url`) as a structured error.

## 12. UI (M3)

| Screen | Content | Priority |
| --- | --- | --- |
| **Live run** | Simulated clock, stream of tool calls, **raw / proven curves**, "FROM THE FUTURE" stamps on `cheated` decisions | **1** |
| **Autopilot** | Iterations (version, applied patch, dev score, credits spent), then holdout v1 vs final | 2 |
| **Report** | Counters, diagnosis, hit rate by source, calibration, recommendations, certificate, costs | 3 |
| **Catalog** | Benchmark cards (live / catalog, audience, price) | 4 |
| **Wallet** | Balance, transactions, buy button | 5 |

Our own identity: no Keenable logo without written consent, a text mention in the Credits. No imitation of the CREEM UI.

## 13. Cross-cutting rules

- **Secrets** only in `.env` (public repo). A new variable = `config.ts` + `.env.example` in the same commit.
- **CREEM in test mode** only.
- **`DEMO_MODE`**: `record` during the day on demo runs, `cached` on stage (replays the SQLite cache; a call missing from the cache is an error).
- Every Keenable call goes through `lib/keenable` (cache, cost, rate limit, fetch via **POST**).
- **No made-up demo numbers**: every amount shown comes from a recorded run.
- Final README: pitch, diagram, install in under 5 commands, demo walkthrough, **Credits** (Keenable, CREEM, Verda, price source, libraries).

## 14. Schedule (EET)

> Superseded by the 4-track timeline in [TRACKS.md](TRACKS.md): all four tracks run in parallel from now. The table below is kept for reference.

**Team of 3**: Emile = **M2 (harness) + M4 (boat, Verda arena)**. The two other members take M1 and M3.

| Slot | M1 — Sandbox, demo agent, diagnosis | M2 — Harness: benchmarks, orchestrator, score (Emile) | M3 — Money, API, UI, autopilot |
| --- | --- | --- | --- |
| Now → 12:30 | `go-no-go.sh`; **get Time Machine enabled**; `lib/keenable` (2 modes); `lib/llm` on Verda | Pick periods after test 1; `mini` and `markets` (universe, prices) | `creem:bootstrap`; accounts; reserve / settle; webhook |
| 12:30 → 13:30 | Tools + log; demo agent v1 | Orchestrator; curves; counters | `POST /runs`, 402, SSE; Live run screen skeleton |
| **13:30** | **Milestone: one `mini` run end to end with v1, curves on screen** | | |
| 13:30 → 14:30 | Proofs (§4.4); `first-seen`; diagnosis (3 categories); recommendations | M4: boat image + network policy, `boat` executor, forks (§16) | Autopilot; Autopilot screen; certificate |
| **14:30** | **Milestone: autopilot on `markets`, holdout v1 vs final** (otherwise show the loop honestly) | | |
| 14:30 → 15:00 | `record` runs | M4: arena, `boat-bench.ts` numbers; `trends` only if everything is green | Report; catalog; wallet |
| **15:00** | **Feature freeze** (M4 boat layer: keep only if stable, see §16.7) | | |
| 15:00 → 18:00 | YouTube video, README + Credits, Verda Discord summary, rehearsals, **submit before 18:00** | | |

## 15. Getting started

```bash
cp .env.example .env        # KEENABLE_API_KEY, VERDA_INFERENCE_API_KEY, RUN_SIGNING_SECRET
npm install
set -a; source .env; set +a; bash scripts/go-no-go.sh
npm run creem:bootstrap     # then paste the printed values into .env
npm run dev                 # UI + API
npm run bench -- --benchmark mini --config v1     # one run from the command line
npm run autopilot -- --benchmark markets          # the self-improvement loop
```

## 16. Ambitious layer: boat time capsules, parallel forks, Verda model arena (M4, Emile with M2)

> Built **after the 13:30 milestone**, behind `EXECUTOR=local|boat`. If anything breaks, `local` keeps the demo alive. Cut at 15:00.

### 16.1 Why boat (a real job, not decoration)

1. **Isolation = anti-cheating guarantee.** A run executes in its own boat VM. Outbound traffic is restricted to our sandbox API (the web of day D) and Verda Inference. The agent physically cannot reach today's web, even with a bug or a jailbreak.
2. **Fork = parallel self-improvement.** After a dev run, the worker VM is **forked N times**. Each fork applies a different recommendation and replays the same past. The autopilot keeps the best branch. Same credits logic: each branch is a paid run.
3. **Snapshot = exact replay.** Snapshot the worker at the start of a period; every replay starts from the same state.
4. **Hosting**: the Next.js app runs on a boat VM with a public address, which gives CREEM a webhook URL.

### 16.2 Executor interface (`src/exec/index.ts`)

```ts
interface Executor {
  startRun(runId: string): Promise<{ handle: string }>;          // local: in-process; boat: VM from base snapshot
  forkRun(handle: string, n: number): Promise<{ handles: string[] }>; // boat: fork; local: N in-process runs
  stop(handle: string): Promise<void>;
}
```

- `local`: calls `bench/orchestrator.executeRun` in-process (default, always works).
- `boat`: REST API `https://boat.dev/api/v1`, bearer auth (`BOAT_API_KEY`), official TypeScript SDK and CLI. Starts a VM from `BOAT_BASE_SNAPSHOT_ID`, passes `runId` and a short-lived run token, the VM's worker runs `npm run worker -- --run <id>` which drives the steps against **our API** (pull mode, §6.2). Results stream back through the API, so the UI does not change.
- At most `BOAT_MAX_PARALLEL_VMS` VMs at once. VMs are stopped at the end of a run (cost and the trial-tier limit).

### 16.3 VM image (`infra/boat/`)

- Ubuntu + Node 22 + the repo at a pinned commit + `npm ci`.
- **Outbound lockdown with boat's native network policy** (verified in the docs): `allow` list containing only the `APP_URL` and `VERDA_BASE_URL` hosts (`boat new --network …` / `boat network set`, see https://docs.boat.dev/network-policy/outbound.md). It is **enforced on the host, outside the sandbox, even against root**: the agent cannot remove it. Inbound `boat-only`. Code inside cannot call the boat API to change it (`apiBound`, `403 sandbox_bound`).
- Saved snapshot (`boat snapshot <id> <name>`) used as a template: `BOAT_BASE_SNAPSHOT_ID`. New runs start from it (`boat new --from <snapshot>`); branches use `boat fork <id>` (copies the latest snapshot).
- Each sandbox has a public IPv4; `boat host` publishes a port (app hosting, CREEM webhooks).

### 16.4 Verda model arena

- `POST /api/v1/arena` `{ benchmarkId, configVersion, models: [...] }` → one run per Verda model (`deepseek-4-1-flash-1017`, `glm-5-4`, `kimi-k3-1-pro`), in parallel (boat forks or local).
- Output: a table ranked by proven return, with raw / proven gap, `cheated` and `invented` per model. This is the Verda Discord post.

### 16.5 Numbers for the side challenges (`scripts/boat-bench.ts`)

- **Baseline vs boat**: wall time of 4 autopilot branches sequential (local) vs parallel (4 forked VMs).
- **Isolation proof**: from inside a VM, `curl https://www.google.com` fails, `curl $APP_URL/api/health` succeeds.
- Replayable: one command, prints a table. Required by the boat challenge (judged by Kirill before 18:15).
- Verda: `docs/VERDA.md` (products used, why, process) + the arena table, posted on their Discord.
- **Measured** (2026-12-03, `scripts/boat-bench.ts --n 4`, benchmark `mini`, details in [infra/boat/README.md](../infra/boat/README.md)): VM start from the saved snapshot 4.5 s; fork 2.9-4.4 s; 4 branches sequential 77.7 s vs 4 parallel boat forks 26.8 s (2.90×; 4/4 runs `done`). Isolation from inside a VM: `www.google.com` does not resolve, `$APP_URL/api/health` answers `{"ok":true}`, policy `allow` [tunnel host, `inference.verda.com`] `enforced`. Workload without LLM (Verda key missing at the time): labeled flat decisions + one real search per item.

### 16.6 Account status (tested)

`GET /api/v1/limits`: tier **standard** (ARCTIC code redeemed): up to **300 active sandboxes**, 30 creations / minute, 210 / hour, 840 / day; about **2,777 VM hours** included. Parallel forks are not limited by the plan.

### 16.7 Schedule (M4)

| Slot | Task |
| --- | --- |
| 13:30 → 14:15 | Base image + saved snapshot, network policy `allow` list; isolation test |
| 14:15 → 14:45 | `boat` executor (start, fork, stop) wired to the worker; arena endpoint |
| 14:45 → 15:00 | `boat-bench.ts` numbers; switch the demo to `EXECUTOR=boat` only if it is stable |
