# boat worker image (owner: track SHOW)

Spec: [ARCHITECTURE.md §16](../../docs/ARCHITECTURE.md). Code: `src/exec/boat-api.ts` (REST client), `src/exec/boat.ts` (executor), `src/exec/http-sandbox.ts` + `scripts/worker.ts` (worker), `scripts/boat-bench.ts` (numbers).

## 1. Build the image (one command)

```bash
npx tsx --env-file=.env infra/boat/setup.ts --app-url https://<public APP_URL>
# → BOAT_BASE_SNAPSHOT_ID=hindsight-worker-<sha7>   (put it in .env)
```

What it does (`infra/boat/setup.ts`), always deleting the base sandbox at the end:

1. `POST /sandboxes` with `noEnv: true` (no account secrets in the VM). Ubuntu 24.04, user `user` (non-root).
2. Node: the boat image ships **Node 24.22** (our `engines` is `>= 22`), so nothing to install.
3. The repo at a pinned commit (`origin/main` by default, `--commit <sha>`) in `~/hindsight`: `git clone` of the GitHub repo, or, when GitHub refuses (the repo is private for now: 404), an upload of `git archive <commit>` (same commit; `~/hindsight/.commit`).
4. `npm ci` (7 s on a `default` VM).
5. Native outbound network policy `allow` = hosts of `APP_URL` and `VERDA_BASE_URL` only, then the isolation check from inside.
6. `POST /saved-snapshots` → `hindsight-worker-<sha7>`; polls until `ready`.

The saved snapshot keeps the disk only: every run VM gets the outbound policy again **at create time** (`network` in `POST /sandboxes` and `POST /sandboxes/:id/fork`), so no process ever runs in it with open egress.

## 2. Make the app reachable from a VM

The app runs on the laptop (`npm run dev`, port 3000). We expose it with **ngrok** (`ngrok http 3000`, installed and logged in on the demo laptop) and use the tunnel URL as `APP_URL`. Its host goes into the allow list; the worker sends `ngrok-skip-browser-warning: 1` so the tunnel never answers with its HTML interstitial. (`cloudflared` is not installed; hosting the app itself on a boat VM with `boat host` would need the app's secrets in a VM, so we did not do it for the demo.)

## 3. Run

- `EXECUTOR=boat`: `src/exec/boat.ts`. An **external** run whose key was registered with `registerWorkerKey(runId, hs_key)` gets its own VM from the snapshot; the worker drives it in pull mode against `APP_URL` (every tool call and decision streams to the UI like a local run). Hosted runs (and runs without a registered key) execute in-process exactly like `EXECUTOR=local`. `forkRun(handle, n)` forks the worker VM n times, each fork drives a new paid run cloned from the source request. At most `BOAT_MAX_PARALLEL_VMS` VMs at once. A start VM is stopped when its worker ends (still forkable); fork VMs are deleted; `stop(handle)` deletes.
- Worker by hand: `npm run worker -- --run <runId> --url <APP_URL> --key <hs_…>` (or `--key-stdin`, what the executor uses: the key never appears in a command line or in boat's command history). LLM settings come from the command's env (`VERDA_INFERENCE_API_KEY`, `VERDA_BASE_URL`, `LLM_*`). Without a Verda key the worker makes one real search per item and submits labeled `flat` decisions.

## 4. Numbers (replayable)

```bash
npx tsx --env-file=.env scripts/boat-bench.ts --url https://<public APP_URL> --n 4
```

Prints the table below and writes the raw results to `infra/boat/bench-results.json`. Deletes every sandbox it creates.

### Measured (2026-12-03, 11:25 UTC, `--n 4`, benchmark `mini`, snapshot `hindsight-worker-d2e87b0`)

| Measure | Result |
| --- | --- |
| Image build (`setup.ts`: create → upload → `npm ci` → saved snapshot ready) | 25-26 s (`npm ci` 7 s) |
| VM start from saved snapshot (create → ready) | 4.5 s (4.3 s in the previous run; a plain VM: 2.0 s) |
| Isolation: `curl https://www.google.com` from the VM | fails: `Could not resolve host` (curl exit 6) |
| Isolation: `curl $APP_URL/api/health` from the VM | succeeds: `{"ok":true}` |
| Outbound policy | `allow` [tunnel host, `inference.verda.com`], `status: enforced` |
| Fork latency (fork request → ready) | 2.9 s, 3.0 s, 4.4 s, 3.2 s (previous run: 2.5, 3.6, 3.8, 2.6 s) |
| 4 branches sequential (worker on the laptop, one after the other) | 77.7 s (4/4 ok) |
| 4 branches parallel (4 boat forks, fork time included) | 26.8 s (4/4 ok, 4 runs `done` with signed certificates) |
| Speed-up | 2.90× (previous run 2.57×: 97.1 s vs 37.8 s) |

Workload of each branch: one real pull-mode `mini` dev run on our API (4 steps × 5 items, one real Keenable search per item through the API, paid with credits). **No LLM**: the Verda key was missing on the laptop, so the worker submitted labeled `flat` decisions. The parallel gain comes from running the branches at the same time; with LLM calls each branch is longer and the gain should grow, but that is not measured yet. Raw results: [`bench-results.json`](bench-results.json).

Current image: **`hindsight-worker-352f459`** (rebuilt at 11:28 UTC after the network-retry fix). Checked with `--n 2`: VM start 4.6 s, forks 3.9 s and 3.9 s, isolation as above, 2 branches 46.2 s sequential vs 19.5 s parallel (2.37×, 2/2 runs `done`).
