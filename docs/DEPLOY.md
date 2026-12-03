# Deploying Creemable.ai to production (option A)

**Shape:** one long-lived Node server (Next.js `next start`) with a persistent volume at `/data`.
This is how the app is built: runs execute in the background of the server process, SSE events go through an
in-memory bus, the rate limiters (Keenable, Verda, boat VMs) are per process, and the state (SQLite: accounts,
credit reservations, webhook idempotency, Keenable archive cache; orchestrator run files) is on disk.

**Hard rule: exactly ONE instance.** Two instances would split the runs, the SSE streams and the quotas, and two
processes writing one SQLite file over a network disk is not safe. No serverless (Vercel/Lambda): runs outlive the
request and the disk is ephemeral there. Scaling horizontally is option B (Postgres + queue + shared event store).

Files: [`Dockerfile`](../Dockerfile), [`.dockerignore`](../.dockerignore), [`fly.toml`](../fly.toml).

## 1. Fly.io (recommended: volume + HTTPS out of the box)

```bash
curl -L https://fly.io/install.sh | sh && fly auth login
fly apps create <app-name>                     # then set app = "<app-name>" in fly.toml
fly volumes create hindsight_data --size 3 --region arn
fly secrets import < .env.prod                 # NAME=VALUE lines, see §3; never commit .env.prod
fly deploy
fly scale count 1                              # keep a single machine
curl https://<app-name>.fly.dev/api/health      # {"ok":true}
```

Any Docker host with a persistent disk works the same way (Railway with a volume, Render with a disk, a VM):
`docker build -t hindsight . && docker run -d -p 3000:3000 -v hindsight-data:/data --env-file .env.prod hindsight`.

## 2. Backups

`/data/hindsight.sqlite` holds the money (accounts, reservations, webhook events). Snapshot the volume daily
(`fly volumes snapshots` are automatic, 5 days by default) or stream it with Litestream to object storage.

## 3. Production environment (`.env.prod`, from `.env.example`)

**No quotes in `.env.prod`.** `docker --env-file` keeps them literally (Node's `--env-file` strips them): a quoted
`CREEM_USER_AGENT="…"` is sent with its quotes and CREEM's Cloudflare answers 403 (error 1010) on every account
creation. Write `CREEM_USER_AGENT=hindsight/0.1 (hackathon agent)`.

| Variable | Production value |
| --- | --- |
| `APP_URL` | `https://<your domain>` (CREEM return URL, boat allow list) |
| `DEMO_MODE` | `live` |
| `RUN_SIGNING_SECRET`, `WORKER_TOKEN_SECRET` | new values: `openssl rand -hex 32` (do not reuse the hackathon ones) |
| `KEENABLE_API_KEY` | production key (check the Keenable terms for commercial use) |
| `CREEM_BASE_URL` | `https://api.creem.io` (live) — explicit team decision |
| `CREEM_API_KEY`, `CREEM_STORE_ID` | live-mode key and store |
| `CREEM_PRODUCT_ID_*` | re-create the products in live mode (`npm run creem:bootstrap` against live) — test IDs do not exist there |
| `CREEM_WEBHOOK_SECRET` | from the live webhook registered at `https://<domain>/api/webhooks/creem` |
| `VERDA_INFERENCE_API_KEY` (+ `VERDA_CLIENT_*`) | production key |
| `EXECUTOR` | `local` (see §4 for boat) |
| `DATABASE_PATH`, `HARNESS_RUNS_DIR` | set by the image: `/data/hindsight.sqlite`, `/data/runs` |

## 4. boat

In the app today, every run (hosted and external) executes in the server process: `registerWorkerKey` and
`forkRun` are not called by the API, so `EXECUTOR=boat` changes nothing for users yet. The parallel boat branches
are used by `scripts/boat-bench.ts` (our demo agent, N forked VMs). To use it against production:
rebuild the worker snapshot with the production URL so the VM allow list contains it
(`npm run boat:setup -- --app-url https://<domain>`, then set `BOAT_BASE_SNAPSHOT_ID`).

## 5. Verified locally (Docker, 2026-12-03)

Image built from this repo, run with a fresh volume and the team `.env`: `/api/health` ok; `/`, `/arena`,
`/pricing`, `/wallet`, `/improvement`, `/sources/<run>` 200; account created (30 welcome credits, CREEM test mode) and
still there after `docker restart` (volume persistence); a hosted `trend-sources-quick` run went `done` inside the
container (score 52, 20 tool calls streamed over SSE, 20 credits charged, measured cost $0.086).

## 6. After the first deploy

1. `GET /api/health` → `{"ok":true}`.
2. Create an account (`POST /api/v1/accounts`), buy the 100-credit pack, check the webhook credits the wallet.
3. Launch `trend-sources-quick` from the UI and watch the live stream.
4. Restart the machine (`fly machine restart`) during a run: the boot hook resumes it (`src/instrumentation.ts`).
