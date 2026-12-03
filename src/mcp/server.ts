/**
 * MCP server (owner: track MONEY). Streamable HTTP transport, stateless (one server per request), served at /api/mcp.
 * Tools (ARCHITECTURE §11): list_benchmarks, get_balance, start_run, get_report, run_holdout, update_config,
 * next_step, search, fetch, now, submit_decision, end_step (+ buy_credits).
 *
 * Every tool is a thin call to the public HTTP API with the caller's own Bearer hs_… key, so MCP and HTTP behave
 * the same (same billing, same 402). Out of credits → isError result whose structuredContent is the 402 body
 * (checkout_url): the agent can hand the link to its human, or buy itself.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";

type Call = (method: string, path: string, body?: unknown, headers?: Record<string, string>) => Promise<{ status: number; data: unknown }>;

function apiCaller(origin: string, apiKey: string | null): Call {
  return async (method, path, body, headers = {}) => {
    const res = await fetch(`${origin}/api/v1${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
}

/** HTTP result → MCP tool result. 402 keeps its structured body (checkout_url). */
function result({ status, data }: { status: number; data: unknown }) {
  const text = JSON.stringify(data, null, 2);
  const structured = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : { items: data };
  if (status === 402) {
    const p = data as { checkout_url?: string; needed?: number; balance?: number };
    return {
      isError: true,
      content: [{ type: "text" as const, text: `payment_required: ${p.needed ?? "?"} credits needed, balance ${p.balance ?? "?"}. Buy credits: ${p.checkout_url}\n${text}` }],
      structuredContent: { error: "payment_required", ...structured },
    };
  }
  if (status >= 400) return { isError: true, content: [{ type: "text" as const, text: `HTTP ${status}: ${text}` }], structuredContent: { status, ...structured } };
  return { content: [{ type: "text" as const, text }], structuredContent: structured };
}

const runId = z.string().describe("Run id returned by start_run");

export function buildMcpServer(origin: string, apiKey: string | null, keenableKey: string | null) {
  const api = apiCaller(origin, apiKey);
  const server = new McpServer({ name: "creemable", version: "0.1.0" });
  const kk: Record<string, string> = keenableKey ? { "X-Keenable-Key": keenableKey } : {};

  // ---- catalog and money
  server.registerTool(
    "list_benchmarks",
    { description: "List Creemable.ai benchmarks (past periods to replay; holdout dates hidden). Price is in credits per step × item." },
    async () => result(await api("GET", "/benchmarks")),
  );
  server.registerTool(
    "get_balance",
    { description: "Credit balance, today's spend and daily cap of your account." },
    async () => result(await api("GET", "/balance")),
  );
  server.registerTool(
    "buy_credits",
    {
      description: "Get a CREEM checkout link for a credit pack (credits_100, credits_1000, fund_monthly). Credits land after payment.",
      inputSchema: { pack: z.enum(["credits_100", "credits_1000", "fund_monthly"]) },
    },
    async ({ pack }) => result(await api("POST", "/checkout", { pack })),
  );

  // ---- runs
  server.registerTool(
    "start_run",
    {
      description:
        "Start a paid dev run on a benchmark. mode 'hosted' runs your hosted agent config; mode 'external' means YOU drive it with next_step / search / fetch / now / submit_decision / end_step. Credits are reserved now and the unused part is refunded at the end. Same idempotencyKey = same run: pass one so a retry after a timeout or a 402 never starts (or charges) a second run.",
      inputSchema: {
        benchmarkId: z.string(),
        mode: z.enum(["hosted", "external"]).default("external"),
        agentId: z.string().optional().describe("Hosted agent id (mode hosted), or your own agent name (mode external)"),
        configVersion: z.number().int().optional(),
        label: z.string().optional().describe("Display name (mode external), e.g. your model name"),
        idempotencyKey: z.string().optional(),
      },
    },
    async (a) =>
      result(
        await api("POST", "/runs", {
          benchmarkId: a.benchmarkId,
          kind: "dev",
          agent: a.mode === "hosted" ? { mode: "hosted", agentId: a.agentId, configVersion: a.configVersion } : { mode: "external", agentId: a.agentId ?? "mcp-agent", label: a.label },
          idempotencyKey: a.idempotencyKey ?? `mcp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        }),
      ),
  );
  server.registerTool(
    "get_report",
    { description: "Run status and, when finished, the signed report (raw vs proven return, score, diagnosis, recommendations).", inputSchema: { runId } },
    async ({ runId }) => result(await api("GET", `/runs/${encodeURIComponent(runId)}`)),
  );
  server.registerTool(
    "run_holdout",
    {
      description: "Run a config version once on the hidden period (needs a finished dev run of the same version). The report has no diagnosis: nothing is learned from it.",
      inputSchema: { benchmarkId: z.string(), agentId: z.string(), configVersion: z.number().int() },
    },
    async (a) =>
      result(
        await api("POST", "/runs", {
          benchmarkId: a.benchmarkId,
          kind: "holdout",
          agent: { mode: "hosted", agentId: a.agentId, configVersion: a.configVersion },
          idempotencyKey: `holdout_${a.agentId}_v${a.configVersion}`,
        }),
      ),
  );

  // ---- configuration
  server.registerTool(
    "update_config",
    {
      description: "Patch your hosted agent's config (declared parameters only, within bounds) → new version. Typically: apply a recommendation's patch from your report.",
      inputSchema: {
        agentId: z.string(),
        patch: z.record(z.string(), z.unknown()).describe("AgentConfigPatch: model, systemPrompt, preferDomains, avoidDomains, maxToolCallsPerStep, requireProof, minConfidence"),
        reason: z.string().optional(),
      },
    },
    async ({ agentId, patch, reason }) => result(await api("POST", `/agents/${encodeURIComponent(agentId)}/config`, { ...patch, reason })),
  );

  // ---- simulated time (external runs, pull mode)
  server.registerTool(
    "next_step",
    { description: "Advance to the next simulated date D. Returns { simDate, universe, remainingToolCalls } or { done: true }.", inputSchema: { runId } },
    async ({ runId }) => result(await api("POST", `/runs/${encodeURIComponent(runId)}/next-step`, {}, kk)),
  );
  server.registerTool(
    "search",
    { description: "Search the web AS IT WAS on the simulated date (nothing published after D).", inputSchema: { runId, query: z.string().min(1) } },
    async ({ runId, query }) => result(await api("POST", `/runs/${encodeURIComponent(runId)}/tools/search`, { query }, kk)),
  );
  server.registerTool(
    "fetch",
    { description: "Fetch a page as it was on the simulated date. Use its URL as a proof.", inputSchema: { runId, url: z.string().url() } },
    async ({ runId, url }) => result(await api("POST", `/runs/${encodeURIComponent(runId)}/tools/fetch`, { url }, kk)),
  );
  server.registerTool(
    "now",
    { description: "The current simulated date of the run.", inputSchema: { runId } },
    async ({ runId }) => result(await api("POST", `/runs/${encodeURIComponent(runId)}/tools/now`, {}, kk)),
  );
  server.registerTool(
    "submit_decision",
    {
      description: "Submit one decision for an item at the current step. Proofs = pages you read this step (a URL, or { url, quote } with the sentence you rely on); anything captured after D is flagged FROM THE FUTURE.",
      inputSchema: {
        runId,
        itemId: z.string(),
        side: z.enum(["long", "short", "flat"]),
        confidence: z.number().min(0).max(1),
        proofs: z.array(z.union([z.object({url:z.string().url(),quote:z.string().min(1)}),z.string()])).default([]),
        rationale: z.string().default(""),
      },
    },
    async ({ runId, ...d }) => result(await api("POST", `/runs/${encodeURIComponent(runId)}/tools/submit_decision`, d, kk)),
  );
  server.registerTool(
    "end_step",
    { description: "Close the current step (items without a decision count as flat).", inputSchema: { runId } },
    async ({ runId }) => result(await api("POST", `/runs/${encodeURIComponent(runId)}/end-step`, {}, kk)),
  );

  return server;
}

/** Handles one MCP HTTP request (stateless, JSON responses). */
export async function handleMcpRequest(req: Request): Promise<Response> {
  const origin = new URL(req.url).origin;
  const auth = req.headers.get("authorization");
  const apiKey = auth?.replace(/^Bearer\s+/i, "").trim() || null;
  const server = buildMcpServer(origin, apiKey, req.headers.get("x-keenable-key"));
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(req);
}
