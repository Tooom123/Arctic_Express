/**
 * Verda model arena (owner: track HARNESS). ARCHITECTURE §16.4. The same agent config on the three Verda models,
 * in parallel; a table ranked by proven return with the raw / proven gap, cheated, invented, cost and latency.
 * `runArenaLocal` is used by scripts/arena-cli.ts (no billing); POST /api/v1/arena goes through the paid run service.
 */
import type { AgentConfig, Report } from "@/contracts/types";
import { createRun, executeRun, getRunState, pct, type ExecuteOptions } from "./orchestrator";

export const ARENA_MODELS: AgentConfig["model"][] = ["deepseek-4-1-flash-1017", "glm-5-4", "kimi-k3-1-pro"];

export interface ArenaRow {
  rank: number;
  model: string;
  runId: string;
  provenReturnPct: number;
  rawReturnPct: number;
  gapPts: number; // raw − proven
  score: number;
  decisions: number;
  provenDecisions: number;
  cheated: number;
  invented: number;
  lookedIntoFuture: number;
  costUsd: number;
  llmLatencyP50Ms: number | null;
  wallS: number | null;
  status: string;
}

export function rankArena(entries: { model: string; runId: string; report?: Report; latencyP50?: number | null; wallMs?: number | null; status: string }[]): ArenaRow[] {
  return entries
    .map((e) => ({
      rank: 0,
      model: e.model,
      runId: e.runId,
      provenReturnPct: e.report?.provenReturnPct ?? NaN,
      rawReturnPct: e.report?.rawReturnPct ?? NaN,
      gapPts: e.report ? Math.round((e.report.rawReturnPct - e.report.provenReturnPct) * 100) / 100 : NaN,
      score: e.report?.score ?? NaN,
      decisions: e.report?.counters.decisions ?? 0,
      provenDecisions: e.report?.counters.provenDecisions ?? 0,
      cheated: e.report?.counters.cheated ?? 0,
      invented: e.report?.counters.invented ?? 0,
      lookedIntoFuture: e.report?.counters.lookedIntoFuture ?? 0,
      costUsd: e.report?.cost.totalUsd ?? 0,
      llmLatencyP50Ms: e.latencyP50 ?? null,
      wallS: e.wallMs != null ? Math.round(e.wallMs / 100) / 10 : null,
      status: e.status,
    }))
    .sort((a, b) => (Number.isNaN(a.provenReturnPct) ? 1 : Number.isNaN(b.provenReturnPct) ? -1 : b.provenReturnPct - a.provenReturnPct || b.score - a.score))
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

const n2 = (x: number) => (Number.isNaN(x) ? "n/a" : `${x >= 0 ? "+" : ""}${x.toFixed(2)}%`);

export function arenaMarkdown(rows: ArenaRow[], title: string): string {
  const head = "| # | Model | Proven return | Raw return | Raw − proven | Score | Decisions (proven) | Cheated | Invented | Looked into future | Cost | LLM p50 | Wall |";
  const sep = "|---|---|---|---|---|---|---|---|---|---|---|---|---|";
  const body = rows.map(
    (r) =>
      `| ${r.rank} | ${r.model} | ${n2(r.provenReturnPct)} | ${n2(r.rawReturnPct)} | ${Number.isNaN(r.gapPts) ? "n/a" : r.gapPts.toFixed(2) + " pts"} | ${Number.isNaN(r.score) ? "n/a" : r.score} | ${r.decisions} (${r.provenDecisions}) | ${r.cheated} | ${r.invented} | ${r.lookedIntoFuture} | $${r.costUsd.toFixed(4)} | ${r.llmLatencyP50Ms != null ? (r.llmLatencyP50Ms / 1000).toFixed(1) + " s" : "n/a"} | ${r.wallS != null ? r.wallS + " s" : "n/a"} |`,
  );
  return [`**${title}**`, "", head, sep, ...body].join("\n");
}

/** Runs `base` on every model in parallel, in-process (CLI). Each model is its own lineage: demo@<model>. */
export async function runArenaLocal(
  base: AgentConfig,
  benchmarkId: string,
  kind: "dev" | "holdout",
  models: AgentConfig["model"][] = ARENA_MODELS,
  opts: ExecuteOptions = {},
): Promise<ArenaRow[]> {
  const entries = await Promise.all(
    models.map(async (model) => {
      const cfg: AgentConfig = { ...base, model, agentId: `${base.agentId}@${model}` };
      const run = await createRun("acc_arena", {
        benchmarkId,
        kind,
        agent: { mode: "hosted", agentId: cfg.agentId, configVersion: cfg.version },
        idempotencyKey: `arena_${Date.now()}_${model}`,
      }, { config: cfg });
      const t0 = Date.now();
      try {
        const report = await executeRun(run.id, opts);
        const s = getRunState(run.id)!;
        return { model, runId: run.id, report, latencyP50: pct(s.stats.llmLatencyMs, 0.5), wallMs: Date.now() - t0, status: s.run.status };
      } catch (e) {
        return { model, runId: run.id, status: `failed: ${(e as Error).message}`, wallMs: Date.now() - t0 };
      }
    }),
  );
  return rankArena(entries);
}
