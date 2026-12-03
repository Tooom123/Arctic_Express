/**
 * Worker (owner: track SHOW). Runs INSIDE a boat VM: npm run worker -- --run <runId>
 * Drives the run against our API in pull mode (ARCHITECTURE §6.2) with a short-lived token (WORKER_TOKEN_SECRET).
 * The VM firewall only allows APP_URL and VERDA_BASE_URL: the agent cannot reach today's web.
 */
console.log("TODO(SHOW)");
