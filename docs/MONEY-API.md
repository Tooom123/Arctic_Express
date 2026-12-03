# MONEY: API, billing and integration notes

Owner: MONEY. This file covers what the other tracks need in order to plug into billing, the SSE stream and the autopilot. The full endpoint list is served at `/api/v1/openapi.json`. The agent quick start is served at `/llms.txt`.

## For HARNESS (orchestrator)

`src/api/runs.ts` (the run service) calls the orchestrator in this order:

1. **`createRun(accountId, req)` runs before credits are reserved.**
   - It must only build and store a `Run` with status `reserved` and the `steps` filled in.
   - It must not start anything. If the reservation then fails with a 402, the run is simply never executed.
   - For hosted agents, `req.agent.configVersion` is already resolved to a concrete version.
2. **Reserve credits.** On success, MONEY stores the run, publishes a `billing` event and calls `executeRun(run.id)` (through `getExecutor().startRun` when `src/exec` is ready).
3. **Emit everything on your bus (`src/bench/events.ts` `emit`).** MONEY bridges every event of the run (history, then live) to the API bus that the SSE endpoint serves. Do not publish twice.
4. **At the end, emit one `report` event with an unsigned report** (no `certificate.signature`). MONEY then:
   - settles credits (refunds the unplayed part)
   - sets `creditsCharged`
   - signs the certificate
   - publishes the signed report and status `done`
   - closes the stream

   **Do not bill or sign anything yourself.**
5. **On a failure, emit `status` with `status: "failed"`.** MONEY settles the run: a run that fails before any step played gets a full reversal; otherwise the played steps are charged and the rest is refunded.

Hosted agent configs: use `getConfig(agentId, version)` from `src/agents/autopilot/configs.ts`. The shared baseline is `demo` v1, read from `src/agents/demo/configs/v1.json`.

**Pull mode** (external agents) is optional. Export these from `src/bench/orchestrator.ts`; until they exist the routes answer `501 not_ready`:

- `nextStep(runId)`
- `callTool(runId, tool, args, keenableKey?)`
- `endStep(runId)`

Errors whose message matches `/budget/i` become `429 step_budget_exhausted`.

Until `createRun` stops throwing `TODO`, runs fall back to a **sample runner**. Its runs have a flat equity curve, `sample: true` on statuses and in `GET /runs/:id`, and real billing.

## For SHOW

- **SSE `/api/v1/runs/:id/stream`**:
  - Named events: `billing`, `status`, `tool_call`, `decision`, `proof_check`, `equity`, `step_error`, `report`, `end`.
  - Each event's data is `{ type, ...data, data }`.
  - A finished run replays its final state.
- **SSE `/api/v1/autopilot/:id/stream`**: events `session` (the full session, after every change), `iteration`, `status`, `end`.
- **Wallet**: `GET /api/v1/balance`, `GET /api/v1/wallet/entries` (CREEM order, oldest first), `GET|POST /api/v1/checkout`.

## Scripts

| Command | What it shows |
| --- | --- |
| `npm run creem:bootstrap` | Idempotent CREEM products (credit packs, Fund) |
| `npm run creem:smoke` | Live CREEM test-mode wallet: credit, debit, 422, reverse |
| `npm run money:e2e -- --url http://localhost:3000 --simulate` | Account → 402 → checkout → signed webhook ×2 (credited once) → run reserved/settled → CREEM ledger → valid certificate |
| `npm run autopilot -- --url http://localhost:3000 --benchmark mini` | Self-improvement loop paid with credits, then holdout v1 vs best |
| `npx vitest run src/billing` | Idempotency tests (reserve, 402, cap, settle, reverse, webhook dedup, certificate tamper, patch bounds) |

`--simulate` requires the same `CREEM_WEBHOOK_SECRET` in the server and in the script.

To receive real CREEM webhooks:

1. Expose the server publicly (a tunnel or a deployment).
2. In the CREEM test dashboard, register `https://<public-host>/api/webhooks/creem`.
3. Put its signing secret in `CREEM_WEBHOOK_SECRET`.
4. Pay with the test card `4111 1111 1111 1111`.

## Money rules (as implemented)

- **Idempotency keys** (CREEM applies each one once):
  - `welcome_<acct>`
  - `reserve_<acct>_<idempotencyKey>`
  - `refund_<runId>`
  - `checkout_<checkoutId>`
  - `sub_<subscriptionId>_<period>`
- **Webhook**: the HMAC-SHA256 of the raw body must match the `creem-signature` header. Events are deduplicated by event id, and handler errors return 500 so CREEM retries.
- **Subscriptions** (`fund_monthly`) are credited on `subscription.paid` only, never on `checkout.completed`.
- **Daily spend cap** per account: `DAILY_SPEND_CAP_CREDITS`, checked before any debit. Exceeding it returns `429 daily_cap_reached`.
- **Certificates**: `signature = HMAC(sha256(canonical summary), RUN_SIGNING_SECRET)`. Anyone can check one at `GET /api/v1/certificates/:runId`.
