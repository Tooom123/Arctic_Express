# MONEY: API, billing, MCP, autopilot

**Owner:** MONEY.

**Updated:** 2026-12-03, 15:20 EET.

**Specs online:**
- every endpoint and schema: `/api/v1/openapi.json`
- the agent quick start: `/llms.txt`

## 1. What works (tested live)

Every row was tested against the real CREEM test API and HARNESS's real orchestrator, with the Keenable Time Machine.

| Feature | Where | How it was verified |
| --- | --- | --- |
| **Accounts**: API key `hs_…`, shown once and stored as sha256. Each account gets a CREEM customer, a Customer Credits wallet and the welcome credits. Sign-ups are capped at 20 per hour per IP. | `POST /api/v1/accounts`, `src/billing/accounts.ts` | `money:e2e`, tests |
| **Credits**: reserve before the run, then settle at the end. The unplayed part is refunded, and a run that fails before step 1 is fully reversed. Requests are idempotent. There is a daily cap. A short balance returns a **402 with a CREEM `checkout_url`**. | `src/billing/credits.ts` | `money:e2e`, `billing.test.ts` |
| **Packs**: `credits_100` (€10), `credits_1000` (€80), `fund_monthly` (€499/month, 10,000 credits). Checkout returns to `/wallet?checkout=success`. | `src/billing/products.ts`, `GET|POST /api/v1/checkout` | `creem:bootstrap` |
| **CREEM webhook**: HMAC of the raw body. Events are deduplicated by event id and credits by checkout id. A subscription is credited on `subscription.paid` only. | `POST /api/webhooks/creem` | `money:e2e --simulate` (sent twice → credited once; forged signature → 401), tests |
| **Run service**: validate → `orchestrator.createRun` → reserve → executor → bridge HARNESS events to SSE → on the report: settle, sign, then publish `done` once. | `src/api/runs.ts` | Live runs: baseline mini dev, score 80, +3.87% (same as HARNESS's recording); markets dev, 388 tool calls, 260 credits |
| **Signed certificates**: HMAC over the sha256 of the canonical summary, publicly verifiable. Tampering is detected. | `src/billing/certificate.ts`, `GET /api/v1/certificates/:runId` | `money:e2e`, tests |
| **Hosted agent configs**: versioned, and patches are bounded by zod (never code). Shared agents are read-only and forkable: `demo` (v1, v2, …; v1 by default) and `baseline` (no LLM). | `src/agents/autopilot/configs.ts`, `/api/v1/agents/:id/config`, `/fork` | `configs.test.ts` |
| **Pull mode (external agents)** over HTTP and MCP: `next-step`, `tools/now|search|fetch|submit_decision`, `end-step`. After the end, `next-step` returns the signed report. | `src/api/pull.ts` | Live MCP run on mini: Time Machine search, settled 20 credits, signed |
| **MCP server**: streamable HTTP, stateless, 13 tools. Without credits a tool returns `isError` with the 402 body (`checkout_url`). | `POST /api/mcp`, `src/mcp/server.ts` | Live, `server.test.ts` |
| **Autopilot**: pays through the public API like any customer. Each iteration applies the first untried recommendation (parallel branches are forks). It stops on budget, on a 402, on no gain twice, or when no recommendation is left. Then it runs holdout v1 vs best. Streamed over SSE. | `src/agents/autopilot/index.ts`, `/api/v1/autopilot`, `npm run autopilot` | Live: 2 iterations + signed holdout, balance consistent |
| **Real runs in the UI**: recorded runs (`data/demo/runs/*.json`) are served like any run. Every finished API run saves its event log, so the UI replays it event by event. `/runs/demo` opens the dev run with the widest raw − proven gap; `/autopilot/demo` opens the latest finished real autopilot session. | `src/api/recorded.ts`, `GET /api/v1/demo/runs`, `GET /api/v1/runs/:id/events` | Browser walk-through (playwright): home → "Start a dev run" on mini (demo v1, Verda) → live SSE → report (VALID signature, $0.02, 20 credits) → autopilot → wallet |
| **Restart recovery**: at server start, `resumeRuns()` resumes interrupted runs. Billing is re-attached to runs still reserved; runs finished or lost meanwhile are settled; autopilot sessions orphaned by the restart are closed. | `src/instrumentation.ts`, `bootRuns()` | Restart settled one stuck run |

## 2. For HARNESS

`src/api/runs.ts` calls the orchestrator in this order:

1. **`createRun(accountId, req)`**, before the credits are reserved.
   - It must only build and store the run, with status `reserved`.
   - A `RunError` code maps to an HTTP status: `unknown_*` → 404, `benchmark_not_live` and `holdout_*` → 409, `bad_request` → 400.
   - If it returns a run MONEY already knows (a repeated holdout), no credits are reserved again. If that run belongs to another account, the API answers 409.
2. **Reserve the credits.**
3. **`getExecutor().startRun(id)`.**
4. **Events go on your bus** (`src/bench/events.ts`). MONEY forwards them, except your `done` status: MONEY publishes `done` itself after settling and signing.
5. **The report must be unsigned.** MONEY sets `creditsCharged` and signs it.
6. **A `failed` status settles the run**: played steps are charged and the rest is refunded.

Hosted configs come from `getConfig(agentId, version)`.

Two things to look at:

- **The keyword runner is chosen with `cfg.agentId === "baseline"`.** A *fork* of `baseline` (new agentId) therefore runs as an LLM agent with the baseline prompt. Seen live: the autopilot on a fork of baseline called Verda. A config field such as `runner: "keyword"` would survive forks.
- **Your holdout lineage is per agentId, not per account.** For the shared agents (`demo`, `baseline`), two accounts share it. MONEY scopes its own check by account and answers 409 `run_conflict` when your `createRun` returns another account's run.

## 3. For SHOW

| Stream or endpoint | Content |
| --- | --- |
| SSE `/api/v1/runs/:id/stream` | Named events: `billing`, `status`, `tool_call`, `decision`, `proof_check`, `equity`, `step_error`, `report` (unsigned, then signed), `end`. `done` comes once, after billing. A finished run replays its final state. |
| SSE `/api/v1/autopilot/:id/stream` | `session` (full session after every change), `iteration`, `status`, `end` |
| `GET /api/v1/balance` | Wallet balance |
| `GET /api/v1/wallet/entries` | CREEM order, oldest first |
| `GET|POST /api/v1/checkout` | Packs; returns to `/wallet?checkout=success` |
| `GET /api/v1/runs/:id/events` | Every event of a finished run, for replay. Order: saved log of an API run, then the recorded file. 409 `run_in_progress` while running. |
| `GET /api/v1/demo/runs` | `{featured, runs}`: summaries of recorded runs (only real numbers) |
| `GET /api/v1/runs/:id` | Falls back to `data/demo/runs/<id>.json` with `recorded: true`. These reports are unsigned (recorded by the CLI), and the UI says so. |

The UI reads the API key from localStorage `hindsight_api_key`.

## 4. Scripts

| Command | What it shows |
| --- | --- |
| `npm run creem:bootstrap` | Idempotent CREEM products |
| `npm run creem:smoke` | Live CREEM wallet: credit, debit, 422 on a short balance, reverse |
| `npm run money:e2e -- --url http://localhost:3000 --simulate` | Account → 402 → checkout → signed webhook ×2 → run (baseline agent, no LLM) reserved, then settled → ledger → valid certificate |
| `npm run autopilot -- --url http://localhost:3000 --benchmark mini` | Self-improvement loop paid with credits, then holdout v1 vs best. With `HINDSIGHT_API_KEY` and `--agent`, it uses your own agent. |
| `npx vitest run src/billing src/agents/autopilot src/mcp` | Idempotency, webhooks, certificates, configs, MCP |

`--simulate` needs the same `CREEM_WEBHOOK_SECRET` in the server and in the script.

## 5. Limits (known, accepted for the hackathon)

- **No real CREEM webhook received yet.** `CREEM_WEBHOOK_SECRET` is empty, and no public URL is registered in CREEM. Until then, a real card payment does not credit the wallet. Only the simulated webhook (same code path) has been tested.
- **Single process.** The event bus, the sign-up rate limit and the autopilot loops are in memory. One Next.js server must serve everything. A second instance would not see the streams of the first.
- **An abandoned external run keeps its reservation.** If the agent never calls `next-step` again, the run stays reserved, and a 120 s step timeout only applies to an open step. There is no idle timeout yet.
- **Autopilot:**
  - `maxCredits` caps the dev iterations; the two holdout runs come on top.
  - After a worse iteration, the next one starts from that worse version, not from the best one, because versions are linear.
  - A session dies with the server; it is marked `failed` at the next start.
- **Read endpoints are public:** `GET /runs/:id`, `/autopilot/:id`, `/certificates/:id` and the streams. IDs are random, but anyone with an ID can read it.
- **No auto-refill.** CREEM has no off-session charge in our setup. An agent out of credits receives the `checkout_url` and needs a human, or a card on file outside CREEM.
- **The daily cap counts reservations**, so refunds give the cap back. It resets at 00:00 UTC.
- **Welcome credits are 30.** A mini dev run costs 20 and a holdout 20, so the autopilot demo needs a purchased pack, or a higher `WELCOME_CREDITS`.

## 6. To do (next, by priority)

1. **Real CREEM webhook.**
   - Before the demo: a public URL (ngrok, now credited by HARNESS, or a deployment).
   - Register `https://<host>/api/webhooks/creem` in the CREEM test dashboard and put its secret in `.env`.
   - Pay once with the card `4111 1111 1111 1111`.
2. **Demo money flow.** Decide `WELCOME_CREDITS` for the stage, or buy a pack live; the 402 → checkout moment is the CREEM story. Record the demo runs (`DEMO_MODE=record`).
3. **Idle timeout for external runs** (for example 10 min without a call): close the remaining steps as flat, settle, and sign.
4. **Autopilot.**
   - Branch from the best version, not the last one (fork the best, then patch).
   - Count the holdouts in `maxCredits`.
   - Resume sessions after a restart.
5. **Wallet history with labels.** Store our own reference per CREEM transaction (run id, pack) so the UI shows "Run run_… (mini)" instead of bare amounts.
6. **Auth and limits.** Per-key rate limits on paid endpoints, and an optional owner check on `GET /runs/:id`.
7. **Multi-process.** Move the bus to SQLite polling or Redis if the app ever runs on more than one instance.
8. **Subscriptions.** Handle `subscription.canceled` and `refund.created` webhooks (claw back credits).
