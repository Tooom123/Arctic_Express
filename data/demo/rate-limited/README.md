# Rate-limited runs (evidence of a fixed bug, not results)

Recorded on 2026-12-03 around 11:45Z with `npm run demo:record` (markets v1 + v2 in parallel, step parallelism 13, then the arena).
Verda Inference allows **100 requests / minute per tenant** (`x-ratelimit-limit-requests: 100`); beyond it every call gets
`429 rate limit exceeded: tenant rpm`. These runs lost most or all of their LLM calls to that quota, e.g. markets dev v2
`run_20261203_3a48350b`: 130 / 130 step × item cells failed, 0 decisions, score 15.

Fixes: a client-side sliding-window RPM gate that honors `x-ratelimit-reset-requests` (`src/lib/llm/client.ts`, `LLM_MAX_RPM`),
and a run-integrity rule: a run with ≥ 50 % of its cells failed on the platform side ends `failed` and does not count as an
attempt or as the one holdout run of its config version (`src/bench/orchestrator.ts`, `infraFailureShare`).
Regression tests: `src/lib/llm/client.test.ts` and `src/bench/orchestrator.test.ts`. They are excluded from the leaderboard and RESULTS.
