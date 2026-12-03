# boat worker image (owner: track SHOW)

Spec: [ARCHITECTURE.md §16.3](../../docs/ARCHITECTURE.md).

1. Ubuntu VM + Node 22 + this repo at a pinned commit + `npm ci`.
2. Outbound lockdown with boat's **native network policy**: `allow` list with only the `APP_URL` and `VERDA_BASE_URL` hosts (https://docs.boat.dev/network-policy/outbound.md). Enforced on the host, even against root.
3. The worker runs as a non-root user: `npm run worker -- --run <runId>`.
4. Save it as a saved snapshot (`boat snapshot <id> <name>`) and put it in `BOAT_BASE_SNAPSHOT_ID`. Runs: `boat new --from <snapshot>`; branches: `boat fork <id>`.

Isolation check (also in `scripts/boat-bench.ts`): `curl https://www.google.com` must fail, `curl $APP_URL/api/health` must succeed.
