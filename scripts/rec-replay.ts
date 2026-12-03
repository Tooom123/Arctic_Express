/**
 * TIME — does the top recommendation actually help? (rec-replay experiment)
 *   npm run rec:replay -- --benchmark mini --configs v1,v2 --trials 2
 * For each trial and config: dev run (before) → apply report.recommendations[0].patch (version + 1) → replay the
 * SAME dev period (after) → rerun the UNCHANGED config once (noise baseline). Writes data/demo/rec-replay.json
 * after every run so a partial experiment is never lost. Runs are stochastic (LLM): compare delta to noise.
 */
import { parseArgs } from "node:util";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { AgentConfig, Report } from "../src/contracts/types";
import { createRun, executeRun, getRunState, loadDemoConfig, RunError } from "../src/bench/orchestrator";
import { resolveSandbox, type Sandbox } from "../src/agents/demo/sandbox";
import { config } from "../src/lib/config";
import { getBenchmarkSync, getPrices } from "../src/bench/catalog";
import { evaluate } from "../src/bench/score";

const { values: a } = parseArgs({
  options: {
    benchmark: { type: "string", default: "mini" },
    configs: { type: "string", default: "v1,v2" },
    trials: { type: "string", default: "2" },
    "step-par": { type: "string", default: "2" },
    "max-usd": { type: "string", default: "8" },
    out: { type: "string", default: "data/demo/rec-replay.json" },
    rescore: { type: "boolean", default: false }, // recompute flips/summary of an existing output from data/runs
  },
});

interface RunSummary {
  runId: string;
  configVersion: number;
  provenReturnPct: number;
  rawReturnPct: number;
  score: number;
  counters: Report["counters"];
  costUsd: number;
  stepErrors: number;
}

const summary = (r: Report, stepErrors: number): RunSummary => ({
  runId: r.runId,
  configVersion: r.configVersion ?? 0,
  provenReturnPct: r.provenReturnPct,
  rawReturnPct: r.rawReturnPct,
  score: r.score,
  counters: r.counters,
  costUsd: Number(r.cost.totalUsd.toFixed(4)),
  stepErrors,
});

let sandbox: Sandbox;
let spent = 0;

async function play(cfg: AgentConfig): Promise<{ report: Report; stepErrors: number }> {
  const run = await createRun("acc_rec_replay", {
    benchmarkId: a.benchmark!,
    kind: "dev",
    agent: { mode: "hosted", agentId: cfg.agentId, configVersion: cfg.version },
    idempotencyKey: `recreplay_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  }, { config: cfg });
  const report = await executeRun(run.id, { sandbox, stepParallelism: Number(a["step-par"]) });
  if (!report) throw new Error(`no report for ${run.id}`);
  spent += report.cost.totalUsd;
  const s = getRunState(run.id)!;
  console.log(`[rec-replay] ${run.id} v${cfg.version} proven ${report.provenReturnPct}% raw ${report.rawReturnPct}% score ${report.score} cost $${report.cost.totalUsd.toFixed(3)} (total $${spent.toFixed(2)})`);
  return { report, stepErrors: s.stepErrors.length };
}

/** Outcome per (simDate, itemId) cell: "win" | "loss" | "flat" | "nomove". */
function outcomes(runId: string): Map<string, string> {
  const s = getRunState(runId)!;
  const b = getBenchmarkSync(s.run.request.benchmarkId)!;
  const ev = evaluate(b, s.decisions.filter((d) => s.run.steps.includes(d.simDate)), s.checks, getPrices(b.id));
  const m = new Map<string, string>();
  for (const e of ev) {
    const k = `${e.decision.simDate}|${e.decision.itemId}`;
    if (e.decision.side === "flat") m.set(k, "flat");
    else if (e.ret == null || e.ret === 0) m.set(k, "nomove");
    else m.set(k, e.hit ? "win" : "loss");
  }
  return m;
}

/** Losing cells of `before` that became a win or flat in `after`, and the reverse (wins that became losses). */
function flips(beforeId: string, afterId: string) {
  const b = outcomes(beforeId);
  const af = outcomes(afterId);
  let lossToWin = 0, lossToFlat = 0, winToLoss = 0, winToFlat = 0, flatToWin = 0, flatToLoss = 0, losses = 0, unchanged = 0;
  for (const [k, o] of b) {
    const n = af.get(k);
    if (n === o) unchanged++;
    if (o === "loss") {
      losses++;
      if (n === "win") lossToWin++;
      else if (n === "flat") lossToFlat++;
    } else if (o === "win") {
      if (n === "loss") winToLoss++;
      else if (n === "flat") winToFlat++;
    } else if (o === "flat") {
      if (n === "win") flatToWin++;
      else if (n === "loss") flatToLoss++;
    }
  }
  return { cells: b.size, unchanged, lossesBefore: losses, lossToWin, lossToFlat, actualFlips: lossToWin + lossToFlat, winToLoss, winToFlat, flatToWin, flatToLoss };
}

const mean = (xs: number[]) => (xs.length ? Number((xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(3)) : null);

async function main() {
  sandbox = await resolveSandbox(undefined);
  const out = join(process.cwd(), a.out!);
  mkdirSync(dirname(out), { recursive: true });
  const trials: Record<string, any>[] = [];
  let prevStatus = "done";
  if (a.rescore) {
    const prev = JSON.parse(readFileSync(out, "utf8"));
    trials.push(...prev.trials);
    prevStatus = prev.status;
    spent = prev.summary.totalCostUsd;
    for (const t of trials) {
      if (t.after) t.flips = flips(t.before.runId, t.after.runId);
      if (t.noise) t.noiseFlips = flips(t.before.runId, t.noise.runId);
    }
  }
  const save = (status: string) => {
    const done = trials.filter((t) => t.after) as any[];
    const withNoise = done.filter((t) => t.noise);
    const recDeltas = done.map((t) => t.deltaProven as number);
    const noiseDeltas = withNoise.map((t) => t.noiseDeltaProven as number);
    writeFileSync(out, JSON.stringify({
      generatedAt: new Date().toISOString(),
      status,
      benchmark: a.benchmark,
      sandbox: sandbox.name,
      stepParallelism: Number(a["step-par"]),
      keenableMaxRps: config.KEENABLE_MAX_RPS,
      method: "dev run (before) -> apply recommendations[0].patch, version+1 -> replay same dev period (after); noise = rerun of the unchanged config. Flips are per (simDate,itemId) cell: losing before, win or flat after.",
      caveat: "Small n, stochastic LLM runs: a delta smaller than the run-to-run noise is not evidence the recommendation works.",
      summary: {
        trials: done.length,
        hits: done.filter((t) => t.deltaProven > 0).length,
        hitRate: done.length ? Number((done.filter((t) => t.deltaProven > 0).length / done.length).toFixed(3)) : null,
        meanDeltaProven: mean(recDeltas),
        meanAbsNoiseDeltaProven: mean(noiseDeltas.map(Math.abs)),
        meanNoiseDeltaProven: mean(noiseDeltas),
        noiseHits: withNoise.filter((t) => t.noiseDeltaProven > 0).length,
        beatsNoise: withNoise.filter((t) => t.deltaProven > t.noiseDeltaProven).length,
        meanEstimatedFlips: mean(done.map((t) => t.recommendation?.estimatedFlips ?? 0)),
        meanActualFlips: mean(done.map((t) => t.flips.actualFlips)),
        meanWinsLost: mean(done.map((t) => (t.flips.winToLoss ?? 0) + (t.flips.winToFlat ?? 0))),
        meanNoiseFlips: mean(withNoise.map((t) => t.noiseFlips.actualFlips)),
        meanNoiseWinsLost: mean(withNoise.map((t) => (t.noiseFlips.winToLoss ?? 0) + (t.noiseFlips.winToFlat ?? 0))),
        totalCostUsd: Number(spent.toFixed(4)),
      },
      trials,
    }, null, 2));
  };
  if (a.rescore) { save(prevStatus); console.log(`[rec-replay] rescored ${a.out}`); return; }
  const cfgNames = a.configs!.split(",");
  const maxUsd = Number(a["max-usd"]);
  for (let t = 1; t <= Number(a.trials); t++) {
    for (const name of cfgNames) {
      if (spent >= maxUsd) { console.log(`[rec-replay] budget $${maxUsd} reached`); save("partial: budget reached"); return; }
      const base = loadDemoConfig(name);
      const trial: Record<string, any> = { trial: t, config: name };
      trials.push(trial);
      try {
        const before = await play(base);
        trial.before = summary(before.report, before.stepErrors);
        const rec = before.report.recommendations[0];
        if (!rec) { trial.note = "no recommendation"; save("running"); continue; }
        trial.recommendation = { title: rec.title, why: rec.why, patch: rec.patch, estimatedFlips: rec.estimatedFlips };
        const patched: AgentConfig = { ...base, ...rec.patch, version: base.version + 1 } as AgentConfig;
        save("running");
        const after = await play(patched);
        trial.after = summary(after.report, after.stepErrors);
        trial.deltaProven = Number((after.report.provenReturnPct - before.report.provenReturnPct).toFixed(3));
        trial.deltaRaw = Number((after.report.rawReturnPct - before.report.rawReturnPct).toFixed(3));
        trial.deltaScore = after.report.score - before.report.score;
        trial.flips = flips(before.report.runId, after.report.runId);
        save("running");
        const noise = await play(base);
        trial.noise = summary(noise.report, noise.stepErrors);
        trial.noiseDeltaProven = Number((noise.report.provenReturnPct - before.report.provenReturnPct).toFixed(3));
        trial.noiseDeltaScore = noise.report.score - before.report.score;
        trial.noiseFlips = flips(before.report.runId, noise.report.runId);
        save("running");
      } catch (e) {
        trial.error = e instanceof RunError ? `${e.code}: ${e.message}` : String(e);
        console.error(`[rec-replay] trial ${t} ${name} failed: ${trial.error}`);
        save("running");
      }
    }
  }
  save("done");
  console.log(`[rec-replay] wrote ${a.out}, total $${spent.toFixed(2)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
