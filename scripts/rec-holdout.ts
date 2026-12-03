/**
 * TIME: the fair test of a recommendation — on the HOLDOUT period it was not learned from.
 * Takes the recorded top recommendation from data/demo/rec-replay.json, then runs v (dev → holdout) and
 * v+patch (dev → holdout) and compares the holdout proven returns. Writes data/demo/rec-holdout.json.
 *   npx tsx --env-file-if-exists=.env scripts/rec-holdout.ts [--benchmark mini] [--config v1]
 */
import { parseArgs } from "node:util";
import { readFileSync, writeFileSync } from "node:fs";
import type { AgentConfig, Report, RunKind } from "../src/contracts/types";
import { createRun, executeRun, loadDemoConfig } from "../src/bench/orchestrator";
import { resolveSandbox } from "../src/agents/demo/sandbox";

const { values: a } = parseArgs({ options: { benchmark: { type: "string", default: "mini" }, config: { type: "string", default: "v1" } } });
const replay = JSON.parse(readFileSync("data/demo/rec-replay.json", "utf8"));
const trial = replay.trials.find((t: { config?: string; cfg?: string }) => (t.config ?? t.cfg) === a.config) ?? replay.trials[0];
const rec = trial.recommendation;
const sandbox = await resolveSandbox(undefined);
const base = loadDemoConfig(a.config!);
const patched: AgentConfig = { ...base, ...rec.patch, version: base.version + 100 };

async function play(cfg: AgentConfig, kind: RunKind): Promise<Report> {
  const run = await createRun(
    "acc_rec_holdout",
    {
      benchmarkId: a.benchmark!,
      kind,
      agent: { mode: "hosted", agentId: cfg.agentId, configVersion: cfg.version },
      idempotencyKey: `recholdout_${kind}_${cfg.version}_${Date.now()}`,
    },
    { config: cfg },
  );
  const r = await executeRun(run.id, { sandbox, stepParallelism: 2 });
  if (!r) throw new Error("no report " + run.id);
  console.log(`[rec-holdout] ${kind} v${cfg.version} ${r.runId} proven ${r.provenReturnPct}% raw ${r.rawReturnPct}% score ${r.score} $${r.cost.totalUsd.toFixed(3)}`);
  return r;
}

const [b, p] = await Promise.all(
  [base, patched].map(async (cfg) => {
    const dev = await play(cfg, "dev");
    const holdout = await play(cfg, "holdout");
    return { dev, holdout };
  }),
);
const pick = (r: Report) => ({ runId: r.runId, provenReturnPct: r.provenReturnPct, rawReturnPct: r.rawReturnPct, score: r.score, costUsd: r.cost.totalUsd });
const out = {
  generatedAt: new Date().toISOString(),
  command: `npx tsx --env-file-if-exists=.env scripts/rec-holdout.ts --benchmark ${a.benchmark} --config ${a.config}`,
  caveat: "n = 1 pair; LLM runs are stochastic (dev-period rerun noise ~1.7 pts, data/demo/rec-replay.json). Indicative only.",
  recommendation: rec,
  base: { dev: pick(b.dev), holdout: pick(b.holdout) },
  patched: { dev: pick(p.dev), holdout: pick(p.holdout) },
  holdoutDeltaProven: Number((p.holdout.provenReturnPct - b.holdout.provenReturnPct).toFixed(2)),
};
writeFileSync("data/demo/rec-holdout.json", JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
