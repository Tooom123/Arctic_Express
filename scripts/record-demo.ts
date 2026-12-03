/**
 * The recorded demo protocol (track HARNESS), one command, every number from real runs:
 *   npm run demo:record [-- --skip-mini] [-- --skip-arena] [-- --skip-holdout] [-- --step-par 4]
 * 1. mini v1 dev → replaces data/demo/fixtures/report.sample.json + run-events.sample.json (same shape, recorded: true)
 * 2. markets v1 dev and v2 dev (in parallel)
 * 3. markets v1 holdout and v2 holdout (in parallel; once per config version; no diagnosis)
 * 4. Verda arena: markets dev, config v2, three models in parallel
 * Writes data/demo/runs/*.json, data/demo/arena/*, and data/demo/RESULTS.md (the table quoted in the docs).
 */
import { parseArgs } from "node:util";
import { mkdirSync, writeFileSync } from "node:fs";
import { relative } from "node:path";
import type { Report } from "../src/contracts/types";
import { createRun, executeRun, getRunState, history, lineage, loadDemoConfig, recordRun } from "../src/bench/orchestrator";
import { arenaMarkdown, runArenaLocal } from "../src/bench/arena";
import { resolveSandbox } from "../src/agents/demo/sandbox";
import { config } from "../src/lib/config";

const { values: a } = parseArgs({
  options: {
    "skip-mini": { type: "boolean", default: false },
    "skip-arena": { type: "boolean", default: false },
    "skip-holdout": { type: "boolean", default: false },
    "step-par": { type: "string", default: "13" },
    account: { type: "string", default: "acc_demo_record" },
  },
});
const par = Number(a["step-par"]);

async function play(benchmark: string, cfgName: string, kind: "dev" | "holdout") {
  const cfg = loadDemoConfig(cfgName);
  const run = await createRun(
    a.account!,
    { benchmarkId: benchmark, kind, agent: { mode: "hosted", agentId: cfg.agentId, configVersion: cfg.version }, idempotencyKey: `record_${benchmark}_${cfgName}_${kind}_${Date.now()}` },
    { config: cfg },
  );
  const t0 = Date.now();
  const report = run.status === "done" ? getRunState(run.id)!.report : await executeRun(run.id, { stepParallelism: par });
  const s = getRunState(run.id)!;
  const file = recordRun(s);
  const r = report as Report;
  console.log(
    `[record] ${benchmark} ${kind.padEnd(7)} ${cfgName}: raw ${r.rawReturnPct}% proven ${r.provenReturnPct}% score ${r.score} (penalty ${r.attemptPenalty}) cheated ${r.counters.cheated} invented ${r.counters.invented} cost $${r.cost.totalUsd} wall ${((Date.now() - t0) / 1000).toFixed(1)} s step errors ${s.stepErrors.length} → ${file}`,
  );
  return { run: s.run, report: r, wallMs: Date.now() - t0, stepErrors: s.stepErrors.length, file, cfgName, kind, benchmark };
}

async function main() {
  const sb = await resolveSandbox();
  console.log(`[record] LLM ${config.LLM_PROVIDER} · sandbox ${sb.name} · DEMO_MODE ${config.DEMO_MODE} · step parallelism ${par}`);
  if (config.LLM_PROVIDER === "verda" && !config.VERDA_INFERENCE_API_KEY) throw new Error("VERDA_INFERENCE_API_KEY is not set in .env");
  const results: Awaited<ReturnType<typeof play>>[] = [];

  if (!a["skip-mini"]) {
    const m = await play("mini", "v1", "dev");
    results.push(m);
    const events = history(m.run.id);
    const model = config.LLM_PROVIDER === "local" ? `LOCAL ${config.LLM_LOCAL_MODEL}` : getRunState(m.run.id)!.config!.model;
    const note = `RECORDED real run ${m.run.id} (${new Date().toISOString()}): ${m.report.agentId} v${m.report.configVersion}, LLM ${model}, sandbox ${sb.name}.`;
    writeFileSync("data/demo/fixtures/report.sample.json", JSON.stringify({ _sample: note, recorded: true, ...m.report }, null, 2) + "\n");
    writeFileSync("data/demo/fixtures/run-events.sample.json", JSON.stringify({ _sample: note, recorded: true, run: m.run, events }, null, 2) + "\n");
    console.log("[record] fixtures replaced by the recorded mini run");
  }

  results.push(...(await Promise.all([play("markets", "v1", "dev"), play("markets", "v2", "dev")])));
  if (!a["skip-holdout"]) results.push(...(await Promise.all([play("markets", "v1", "holdout"), play("markets", "v2", "holdout")])));

  let arenaMd = "";
  if (!a["skip-arena"]) {
    const rows = await runArenaLocal(loadDemoConfig("v2"), "markets", "dev", undefined, { stepParallelism: par });
    for (const r of rows) {
      const s = getRunState(r.runId);
      if (s?.report) recordRun(s);
    }
    arenaMd = arenaMarkdown(rows, `Verda model arena — markets dev, config demo v2, ${new Date().toISOString().slice(0, 16)}Z`);
    mkdirSync("data/demo/arena", { recursive: true });
    writeFileSync("data/demo/arena/latest.json", JSON.stringify({ rows }, null, 1));
    writeFileSync("data/demo/arena/latest.md", arenaMd + "\n");
    console.log("\n" + arenaMd);
  }

  const devAttempts = lineage("demo", "markets").filter((s) => s.run.request.kind === "dev").length;
  const llm = config.LLM_PROVIDER === "local" ? `LOCAL ${config.LLM_LOCAL_MODEL} (pipeline test, NOT Verda)` : "Verda Inference";
  const rows = results.map((r) => {
    const c = r.report.counters;
    const gap = (r.report.rawReturnPct - r.report.provenReturnPct).toFixed(2);
    return `| ${r.benchmark} | ${r.kind} | ${r.cfgName} | ${r.report.rawReturnPct}% | ${r.report.provenReturnPct}% | ${gap} pts | ${r.report.score} | ${r.report.attemptPenalty} | ${c.decisions} (${c.provenDecisions}) | ${c.cheated} | ${c.invented} | ${c.lookedIntoFuture} | $${r.report.cost.totalUsd} | ${(r.wallMs / 1000).toFixed(1)} s | ${r.stepErrors} | ${relative(process.cwd(), r.file)} |`;
  });
  const md = [
    `# Recorded results (${new Date().toISOString().slice(0, 16)}Z)`,
    "",
    `LLM: ${llm} · sandbox: ${sb.name} · every number below comes from the run files listed.`,
    "",
    "| Benchmark | Period | Config | Raw return | Proven return | Raw − proven | Score | Penalty | Decisions (proven) | Cheated | Invented | Looked into future | Cost | Wall | Step errors | Run file |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows,
    "",
    `Dev attempts in the markets lineage (agent demo): ${devAttempts}.`,
    "",
    arenaMd,
  ].join("\n");
  writeFileSync("data/demo/RESULTS.md", md + "\n");
  console.log(`\n${md}\n\n[record] wrote data/demo/RESULTS.md`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
