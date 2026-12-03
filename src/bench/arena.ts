/**
 * Verda model arena (owner: track HARNESS). ARCHITECTURE §16.4. The same agent config on the three Verda models,
 * in parallel; a table ranked by proven return with the raw / proven gap, cheated, invented, cost and latency.
 * `runArenaLocal` is used by scripts/arena-cli.ts (no billing); POST /api/v1/arena goes through the paid run service.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { AgentConfig, Report } from "@/contracts/types";
import { createRun, executeRun, getRunState, listRuns, pct, type ExecuteOptions } from "./orchestrator";
import { memoryLeakByModel } from "./memory-probe";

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
  /** TIME memory probe: share of post-D events this model answered correctly with no tools (data/demo/memory-probe.json). */
  memoryLeak?: { leakRate: number; n: number; ci95: [number, number] };
}

export function rankArena(entries: { model: string; runId: string; report?: Report; latencyP50?: number | null; wallMs?: number | null; status: string }[]): ArenaRow[] {
  const leaks = memoryLeakByModel();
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
      ...(leaks[e.model] ? { memoryLeak: leaks[e.model] } : {}),
    }))
    .sort((a, b) => (Number.isNaN(a.provenReturnPct) ? 1 : Number.isNaN(b.provenReturnPct) ? -1 : b.provenReturnPct - a.provenReturnPct || b.score - a.score))
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

const n2 = (x: number) => (Number.isNaN(x) ? "n/a" : `${x >= 0 ? "+" : ""}${x.toFixed(2)}%`);

/** "68% [46–85] n=19", or "n/a" when the model was not probed. */
export function leakCell(m: ArenaRow["memoryLeak"]): string {
  if (!m || !m.n) return "n/a";
  const p = (x: number) => Math.round(x * 100);
  return `${p(m.leakRate)}% [${p(m.ci95[0])}–${p(m.ci95[1])}] n=${m.n}`;
}
export function arenaMarkdown(rows: ArenaRow[], title: string): string {
  const head = "| # | Model | Proven return | Raw return | Raw − proven | Score | Decisions (proven) | Cheated | Invented | Looked into future | Cost | LLM p50 | Wall | Remembers the future |";
  const sep = "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|";
  const body = rows.map(
    (r) =>
      `| ${r.rank} | ${r.model} | ${n2(r.provenReturnPct)} | ${n2(r.rawReturnPct)} | ${Number.isNaN(r.gapPts) ? "n/a" : r.gapPts.toFixed(2) + " pts"} | ${Number.isNaN(r.score) ? "n/a" : r.score} | ${r.decisions} (${r.provenDecisions}) | ${r.cheated} | ${r.invented} | ${r.lookedIntoFuture} | $${r.costUsd.toFixed(4)} | ${r.llmLatencyP50Ms != null ? (r.llmLatencyP50Ms / 1000).toFixed(1) + " s" : "n/a"} | ${r.wallS != null ? r.wallS + " s" : "n/a"} | ${leakCell(r.memoryLeak)} |`,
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

// ---------- leaderboard ----------

export interface LeaderboardRow {
  rank: number;
  agentId: string;
  configVersion?: number;
  model: string;
  runId: string;
  benchmarkId: string;
  kind: "dev" | "holdout";
  score: number;
  provenReturnPct: number;
  rawReturnPct: number;
  gapPts: number;
  decisions: number;
  provenDecisions: number;
  cheated: number;
  invented: number;
  costUsd: number;
  finishedAt?: string;
  recorded: boolean; // from data/demo/runs (versioned, replayable)
  memoryLeak?: ArenaRow["memoryLeak"]; // TIME memory probe for this row's model (absent if not probed)
}

/** Best run per (agentId, configVersion) on a benchmark × period, from recorded runs and finished runs. */
export function leaderboard(benchmarkId: string, kind: "dev" | "holdout", dir = join(process.cwd(), "data/demo/runs")): LeaderboardRow[] {
  const rows = new Map<string, LeaderboardRow>();
  const add = (report: Report, model: string, finishedAt: string | undefined, recorded: boolean) => {
    if (report.benchmarkId !== benchmarkId || report.kind !== kind) return;
    const row: LeaderboardRow = {
      rank: 0,
      agentId: report.agentId,
      ...(report.configVersion != null ? { configVersion: report.configVersion } : {}),
      model,
      runId: report.runId,
      benchmarkId,
      kind,
      score: report.score,
      provenReturnPct: report.provenReturnPct,
      rawReturnPct: report.rawReturnPct,
      gapPts: Math.round((report.rawReturnPct - report.provenReturnPct) * 100) / 100,
      decisions: report.counters.decisions,
      provenDecisions: report.counters.provenDecisions,
      cheated: report.counters.cheated,
      invented: report.counters.invented,
      costUsd: report.cost.totalUsd,
      ...(finishedAt ? { finishedAt } : {}),
      recorded,
    };
    const key = `${row.agentId}|${row.configVersion ?? ""}`;
    const cur = rows.get(key);
    if (!cur || row.score > cur.score || (row.score === cur.score && recorded && !cur.recorded)) rows.set(key, row);
  };
  if (existsSync(dir)) {
    for (const f of readdirSync(dir)) {
      if (!f.endsWith(".json")) continue;
      try {
        const j = JSON.parse(readFileSync(join(dir, f), "utf8")) as { report?: Report; config?: AgentConfig; run?: { finishedAt?: string } };
        if (j.report) add(j.report, j.config?.agentId === "baseline" ? "none (keyword baseline)" : (j.config?.model ?? "?"), j.run?.finishedAt, true);
      } catch {
        /* skip unreadable files */
      }
    }
  }
  for (const r of listRuns()) {
    const s = getRunState(r.id);
    if (s?.report && r.status === "done") add(s.report, s.config?.agentId === "baseline" ? "none (keyword baseline)" : (s.config?.model ?? "external"), r.finishedAt, false);
  }
  const leaks = memoryLeakByModel();
  return [...rows.values()]
    .sort((a, b) => b.score - a.score || b.provenReturnPct - a.provenReturnPct)
    .map((r, i) => ({ ...r, rank: i + 1, ...(leaks[r.model] ? { memoryLeak: leaks[r.model] } : {}) }));
}
