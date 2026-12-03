/** OpenAPI 3.1 description of the public API (owner: MONEY). Served at /api/v1/openapi.json. Keep in sync with the routes. */
const ref = (n: string) => ({ $ref: `#/components/schemas/${n}` });
const ok = (description: string, schema?: unknown) => ({ description, ...(schema ? { content: { "application/json": { schema } } } : {}) });
const body = (schema: unknown) => ({ required: true, content: { "application/json": { schema } } });
const id = (name: string) => ({ name, in: "path", required: true, schema: { type: "string" } });
const auth = [{ bearer: [] }];
const errors = { "400": ok("Invalid request", ref("Error")), "401": ok("Missing or bad API key", ref("Error")) };

export function openApi(serverUrl: string) {
  return {
    openapi: "3.1.0",
    info: {
      title: "Creemable.ai API",
      version: "1.0.0",
      description:
        "Backtest an AI agent on the web as it was on past dates, with proof checking. Pay per run in credits (CREEM). " +
        "Agents can sign up, get a 402 with a checkout URL, pay, run, read their report and improve their config without a human. MCP: POST /api/mcp.",
    },
    servers: [{ url: serverUrl }],
    components: {
      securitySchemes: { bearer: { type: "http", scheme: "bearer", description: "hs_… key from POST /api/v1/accounts (shown once)" } },
      schemas: {
        Error: { type: "object", properties: { error: { type: "string" }, detail: {} }, required: ["error"] },
        PaymentRequired: {
          type: "object",
          description: "Not enough credits. Open checkout_url (CREEM) to buy a pack; the webhook credits the wallet.",
          properties: { error: { const: "insufficient_credits" }, needed: { type: "integer" }, balance: { type: "integer" }, checkout_url: { type: "string", format: "uri" } },
          required: ["error", "needed", "balance", "checkout_url"],
        },
        RunRequest: {
          type: "object",
          properties: {
            benchmarkId: { type: "string" },
            kind: { enum: ["dev", "holdout"], description: "holdout: once per config version, needs a finished dev run of that version" },
            agent: {
              oneOf: [
                { type: "object", properties: { mode: { const: "hosted" }, agentId: { type: "string" }, configVersion: { type: "integer" } }, required: ["mode", "agentId"] },
                { type: "object", properties: { mode: { const: "external" }, agentId: { type: "string" }, label: { type: "string" } }, required: ["mode", "agentId"] },
              ],
            },
            idempotencyKey: { type: "string", description: "Same key = same run, never charged twice" },
          },
          required: ["benchmarkId", "kind", "agent", "idempotencyKey"],
        },
        AgentConfigPatch: {
          type: "object",
          additionalProperties: false,
          properties: {
            model: { enum: ["deepseek-4-1-flash-1017", "glm-5-4", "kimi-k3-1-pro"] },
            systemPrompt: { type: "string", minLength: 20, maxLength: 4000 },
            preferDomains: { type: "array", items: { type: "string" }, maxItems: 20 },
            avoidDomains: { type: "array", items: { type: "string" }, maxItems: 20 },
            maxToolCallsPerStep: { type: "integer", minimum: 1, maximum: 12 },
            requireProof: { type: "boolean" },
            minConfidence: { type: "number", minimum: 0, maximum: 1 },
            reason: { type: "string" },
          },
        },
        Decision: {
          type: "object",
          properties: {
            itemId: { type: "string" },
            side: { enum: ["long", "short", "flat"] },
            confidence: { type: "number", minimum: 0, maximum: 1 },
            proofs: {
              type: "array",
              items: { oneOf: [{ type: "string", description: "URL" }, { type: "object", properties: { url: { type: "string", format: "uri" }, quote: { type: "string" } }, required: ["url", "quote"] }] },
              description: "Pages read this step (URL, or URL + the quoted sentence); captured after D = FROM THE FUTURE",
            },
            rationale: { type: "string" },
          },
          required: ["itemId", "side", "confidence"],
        },
      },
    },
    paths: {
      "/api/v1/accounts": {
        post: {
          summary: "Create an account (human or agent): API key (shown once), hosted agent, CREEM wallet with welcome credits",
          requestBody: body({ type: "object", properties: { kind: { enum: ["human", "agent"] }, label: { type: "string" }, email: { type: "string" } } }),
          responses: { "201": ok("Created", { type: "object", properties: { accountId: { type: "string" }, apiKey: { type: "string" }, agentId: { type: "string" }, balance: { type: "integer" } } }) },
        },
      },
      "/api/v1/balance": { get: { summary: "Credit balance, today's spend, daily cap", security: auth, responses: { "200": ok("Balance"), ...errors } } },
      "/api/v1/wallet/entries": { get: { summary: "CREEM ledger of the wallet", security: auth, responses: { "200": ok("Entries"), ...errors } } },
      "/api/v1/checkout": {
        get: { summary: "Credit packs", responses: { "200": ok("Packs") } },
        post: {
          summary: "CREEM checkout URL for a pack",
          security: auth,
          requestBody: body({ type: "object", properties: { pack: { enum: ["credits_100", "credits_1000", "fund_monthly"] } } }),
          responses: { "200": ok("Checkout", { type: "object", properties: { checkout_url: { type: "string" }, pack: { type: "string" }, credits: { type: "integer" }, priceCents: { type: "integer" } } }), ...errors },
        },
      },
      "/api/v1/benchmarks": { get: { summary: "Benchmarks (holdout dates hidden)", responses: { "200": ok("Benchmarks") } } },
      "/api/v1/runs": {
        get: { summary: "Your runs", security: auth, responses: { "200": ok("Runs"), ...errors } },
        post: {
          summary: "Start a run: credits reserved, unused part refunded at the end",
          security: auth,
          requestBody: body(ref("RunRequest")),
          responses: {
            "202": ok("Started", { type: "object", properties: { runId: { type: "string" }, reserved: { type: "integer" }, existing: { type: "boolean" }, sample: { type: "boolean" } } }),
            "402": ok("Payment required", ref("PaymentRequired")),
            "404": ok("Unknown benchmark or agent", ref("Error")),
            "409": ok("Benchmark not live, or holdout rule", ref("Error")),
            "429": ok("Daily spend cap reached", ref("Error")),
            ...errors,
          },
        },
      },
      "/api/v1/runs/{id}": { get: { summary: "Run and its signed report", parameters: [id("id")], responses: { "200": ok("Run"), "404": ok("Unknown run", ref("Error")) } } },
      "/api/v1/runs/{id}/stream": {
        get: {
          summary: "Server-Sent Events: billing, status, tool_call, decision, proof_check, equity, step_error, report, end",
          parameters: [id("id")],
          responses: { "200": { description: "text/event-stream", content: { "text/event-stream": { schema: { type: "string" } } } } },
        },
      },
      "/api/v1/runs/{id}/next-step": {
        post: { summary: "External run: advance to the next simulated date", security: auth, parameters: [id("id")], responses: { "200": ok("{ simDate, universe, remainingToolCalls } | { done: true }"), ...errors } },
      },
      "/api/v1/runs/{id}/tools/{tool}": {
        post: {
          summary: "External run: now | search {query} | fetch {url} | submit_decision {Decision}, on the web of day D",
          security: auth,
          parameters: [id("id"), { name: "tool", in: "path", required: true, schema: { enum: ["now", "search", "fetch", "submit_decision"] } }, { name: "X-Keenable-Key", in: "header", required: false, schema: { type: "string" } }],
          requestBody: { content: { "application/json": { schema: { type: "object" } } } },
          responses: { "200": ok("Tool result"), "429": ok("Step budget exhausted", ref("Error")), ...errors },
        },
      },
      "/api/v1/runs/{id}/end-step": { post: { summary: "External run: close the step", security: auth, parameters: [id("id")], responses: { "200": ok("Closed"), ...errors } } },
      "/api/v1/agents/{agentId}/config": {
        get: { summary: "Hosted agent config (latest or ?version=) and its versions", parameters: [id("agentId")], responses: { "200": ok("Config") } },
        post: { summary: "Patch → new version (declared parameters only, owner only)", security: auth, parameters: [id("agentId")], requestBody: body(ref("AgentConfigPatch")), responses: { "200": ok("New version"), "403": ok("Not your agent", ref("Error")), ...errors } },
      },
      "/api/v1/agents/{agentId}/fork": { post: { summary: "Copy an agent (yours or demo) into a new hosted agent", security: auth, parameters: [id("agentId")], responses: { "201": ok("Forked"), ...errors } } },
      "/api/v1/autopilot": {
        post: {
          summary: "Self-improvement loop paid with your credits: dev run → report → apply a recommendation → repeat; then holdout v1 vs best",
          security: auth,
          requestBody: body({
            type: "object",
            properties: { agentId: { type: "string" }, benchmarkId: { type: "string" }, maxIterations: { type: "integer", maximum: 8 }, maxCredits: { type: "integer" }, parallelBranches: { type: "integer", maximum: 4 } },
            required: ["agentId", "benchmarkId"],
          }),
          responses: { "202": ok("Session started"), "403": ok("Not your agent", ref("Error")), ...errors },
        },
      },
      "/api/v1/autopilot/{id}": { get: { summary: "Autopilot session", parameters: [id("id")], responses: { "200": ok("Session") } } },
      "/api/v1/autopilot/{id}/stream": { get: { summary: "SSE: session, iteration, status, end", parameters: [id("id")], responses: { "200": { description: "text/event-stream" } } } },
      "/api/v1/certificates/{runId}": { get: { summary: "Public check of a run certificate (HMAC over the sha256 of the canonical summary)", parameters: [id("runId")], responses: { "200": ok("{ valid, summary, certificate }") } } },
      "/api/mcp": { post: { summary: "MCP server (streamable HTTP, stateless, JSON-RPC). Bearer hs_… key.", security: auth, responses: { "200": ok("JSON-RPC response") } } },
    },
  };
}
