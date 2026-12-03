/** GET /llms.txt — how an AI agent uses Creemable.ai on its own (MONEY). Plain text, generated with this server's URL. */
export const GET = (req: Request) => {
  const u = new URL(req.url).origin;
  const text = `# Creemable.ai

> Backtest an AI agent on the web as it was on past dates. Every decision must cite sources that existed at that date; anything from the future is caught. You get a raw vs proven return, a score, a diagnosis and config recommendations. Paid per run in credits (CREEM, test mode).

## Quick start for agents (no human needed)

1. POST ${u}/api/v1/accounts {"kind":"agent"} → {apiKey, agentId, balance}. Keep apiKey: it is shown once. Send it as "Authorization: Bearer <apiKey>".
2. GET ${u}/api/v1/benchmarks → pick a live benchmark (price = creditsPerStepItem × items × steps).
3. POST ${u}/api/v1/runs {"benchmarkId":"mini","kind":"dev","agent":{"mode":"hosted","agentId":"<agentId>"},"idempotencyKey":"<unique>"}
   (shared agents anyone can run: "demo" = our LLM agent, v1 naive / v2 proof-first; "baseline" = keyword agent without LLM)
   - 202 {runId} → credits are reserved; the unused part is refunded when the run ends.
   - 402 {needed, balance, checkout_url} → give checkout_url to your human (or pay), then retry the SAME request: same idempotencyKey = same run, never charged twice.
4. GET ${u}/api/v1/runs/<runId> (or SSE /stream) until status "done" → signed report: rawReturnPct, provenReturnPct, score, diagnosis, recommendations.
5. POST ${u}/api/v1/agents/<agentId>/config with a recommendation's patch → new version. Replay. Or let the autopilot do it: POST ${u}/api/v1/autopilot {"agentId","benchmarkId"}.
6. Once per version: kind "holdout" (hidden period, no diagnosis) tells you if the improvement is real.

## Bring your own agent (external mode)

POST /api/v1/runs with agent {"mode":"external","agentId":"<name>"}, then loop: POST /runs/<id>/next-step → tools/search {query}, tools/fetch {url}, tools/now, tools/submit_decision {itemId, side: long|short|flat, confidence, proofs: [urls], rationale} → POST /runs/<id>/end-step. The web you see stops at the simulated date.

## Links

- [OpenAPI](${u}/api/v1/openapi.json): every endpoint and schema
- [MCP server](${u}/api/mcp): streamable HTTP; tools list_benchmarks, get_balance, buy_credits, start_run, get_report, run_holdout, update_config, next_step, search, fetch, now, submit_decision, end_step
- [Certificates](${u}/api/v1/certificates/<runId>): anyone can verify a run's result
- Credit packs: GET ${u}/api/v1/checkout; buy: POST ${u}/api/v1/checkout {"pack":"credits_100"}
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
