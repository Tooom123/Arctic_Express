# boat worker image (owner: M4)

Spec: [ARCHITECTURE.md §16.3](../../docs/ARCHITECTURE.md).

1. Ubuntu VM + Node 22 + this repo at a pinned commit + `npm ci`.
2. Firewall (nftables): outbound allowed only to the `APP_URL` and `VERDA_BASE_URL` hosts, plus DNS. Everything else dropped. Use boat's native egress rules instead if they exist **[TO VERIFY]**.
3. The worker runs as a non-root user: `npm run worker -- --run <runId>`.
4. Snapshot the VM and put its id in `BOAT_BASE_SNAPSHOT_ID`.

Isolation check (also in `scripts/boat-bench.ts`): `curl https://www.google.com` must fail, `curl $APP_URL/api/health` must succeed.
