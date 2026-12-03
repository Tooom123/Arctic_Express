/**
 * Verda model arena (owner: track HARNESS). ARCHITECTURE §16.4.
 * POST /api/v1/arena { benchmarkId, configVersion?, models?, kind?, idempotencyKey? }
 *   → 202 { runIds: { [model]: runId }, agents: { [model]: agentId } } | 402 (first model short of credits) | 4xx
 *   Each model runs the SAME demo config (version configVersion) as its own hosted agent, through the paid run
 *   service (credits reserved, SSE stream, certificate), in parallel.
 * GET /api/v1/arena?runIds=a,b,c → ranked table (proven return, raw/proven gap, cheated, invented, cost).
 */
import type { AgentConfig } from "@/contracts/types";
import { body, err, handle, json, requireAccount } from "@/api/http";
import { getRunRecord, startRun } from "@/api/runs";
import { createHostedAgent, getConfig } from "@/agents/autopilot/configs";
import { ARENA_MODELS, rankArena } from "@/bench/arena";

export const POST = handle(async (req: Request) => {
  const a = await requireAccount(req);
  if (a instanceof Response) return a;
  const b = await body<{ benchmarkId?: string; configVersion?: number; models?: string[]; kind?: "dev" | "holdout"; idempotencyKey?: string }>(req);
  if (!b?.benchmarkId) return err(400, "invalid_request", "benchmarkId required");
  const models = (b.models?.length ? b.models : ARENA_MODELS).filter((m): m is AgentConfig["model"] => (ARENA_MODELS as string[]).includes(m));
  if (!models.length) return err(400, "invalid_request", `models must be among ${ARENA_MODELS.join(", ")}`);
  const base = getConfig("demo", b.configVersion);
  if (!base) return err(404, "unknown_agent_config");
  const key = b.idempotencyKey ?? `arena_${Date.now()}`;
  const runIds: Record<string, string> = {};
  const agents: Record<string, string> = {};
  for (const model of models) {
    const cfg = createHostedAgent(a.id, { ...base, model });
    agents[model] = cfg.agentId;
    const r = await startRun(a, {
      benchmarkId: b.benchmarkId,
      kind: b.kind ?? "dev",
      agent: { mode: "hosted", agentId: cfg.agentId, configVersion: cfg.version },
      idempotencyKey: `${key}_${model}`,
    });
    if (r.status !== 202) return json({ ...(r.body as object), started: runIds }, r.status);
    runIds[model] = r.runId;
  }
  return json({ runIds, agents }, 202);
});

export const GET = handle(async (req: Request) => {
  const a = await requireAccount(req);
  if (a instanceof Response) return a;
  const ids = (new URL(req.url).searchParams.get("runIds") ?? "").split(",").filter(Boolean).slice(0, 10);
  const entries = ids.map((runId) => {
    const rec = getRunRecord(runId);
    const model = rec?.run.request.agent.mode === "hosted" ? (getConfig(rec.run.request.agent.agentId)?.model ?? "?") : "external";
    return { model, runId, report: rec?.report, status: rec?.run.status ?? "unknown" };
  });
  return json({ rows: rankArena(entries) });
});
