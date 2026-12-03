/**
 * The recorded demo protocol (track HARNESS), one command, every number from real runs:
 *   npm run demo:record [-- --skip-mini] [-- --skip-dev] [-- --skip-holdout] [-- --skip-arena] [-- --configs v1,v2] [-- --arena-benchmark mini] [-- --arena-config v2] [-- --step-par 2]
 * 1. mini v1 dev → replaces data/demo/fixtures/report.sample.json + run-events.sample.json (same shape, recorded: true)
 * 2. markets dev for every config of --configs (default v1,v2), in parallel
 * 3. markets holdout for the same configs (in parallel; once per config version; no diagnosis)
 * 4. Verda arena: --arena-config (default v2) on the three models in parallel (mini dev by default: Verda allows 100 requests / minute
 *    per tenant, so a markets arena alone is ~1,800 LLM calls ≈ 20 min)
 * Phases can run in separate invocations (dev, look at dev only, then holdout). Writes data/demo/runs/*.json and
 * data/demo/arena/*; `npm run demo:results` then rebuilds data/demo/RESULTS.md from every recorded run file.
 */
import { parseArgs } from "node:util";
import { mkdirSync, writeFileSync } from "node:fs";
import { relative } from "node:path";
import type { Report } from "../src/contracts/types";
import { createRun, executeRun, getRunState, history, loadDemoConfig, recordRun } from "../src/bench/orchestrator";
import { arenaMarkdown, runArenaLocal } from "../src/bench/arena";
import { resolveSandbox } from "../src/agents/demo/sandbox";
import { config } from "../src/lib/config";
import { signReport } from "../src/billing/certificate";

const { values: a } = parseArgs({
  options: {
    "skip-mini": { type: "boolean", default: false },
    "skip-arena": { type: "boolean", default: false },
    "skip-dev": { type: "boolean", default: false },
    // configs compared on markets (dev, then holdout), and the config played by every model in the arena
    configs: { type: "string", default: "v1,v2" },
    "arena-config": { type: "string", default: "v2" },
    "skip-holdout": { type: "boolean", default: false },
    "arena-benchmark": { type: "string", default: "mini" },
    // 2 steps × 10 items in flight keeps every step well inside the 120 s step timeout under the 90 rpm client gate
    "step-par": { type: "string", default: "2" },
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
  // sign like the app does after settlement (MONEY's signReport, RUN_SIGNING_SECRET), so recorded reports carry a
  // certificate verifiable by GET /api/v1/certificates/:runId on this machine
  if (s.report && !s.report.certificate.signature && config.RUN_SIGNING_SECRET) {
    const { certificate: _unsigned, ...body } = s.report;
    s.report = { ...s.report, certificate: signReport(body) };
    for (const e of history(run.id)) if (e.type === "report") e.data = s.report;
  }
  const file = recordRun(s);
  const r = s.report as Report;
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

  const configs = a.configs!.split(",").map((c) => c.trim()).filter(Boolean);
  if (!a["skip-dev"]) results.push(...(await Promise.all(configs.map((c) => play("markets", c, "dev")))));
  if (!a["skip-holdout"]) results.push(...(await Promise.all(configs.map((c) => play("markets", c, "holdout")))));

  let arenaMd = "";
  if (!a["skip-arena"]) {
    const ab = a["arena-benchmark"]!;
    const rows = await runArenaLocal(loadDemoConfig(a["arena-config"]!), ab, "dev", undefined, { stepParallelism: par });
    for (const r of rows) {
      const s = getRunState(r.runId);
      if (s?.report) recordRun(s);
    }
    arenaMd = arenaMarkdown(rows, `Verda model arena — ${ab} dev, config demo ${a["arena-config"]}, ${new Date().toISOString().slice(0, 16)}Z`);
    mkdirSync("data/demo/arena", { recursive: true });
    writeFileSync("data/demo/arena/latest.json", JSON.stringify({ benchmarkId: ab, kind: "dev", config: `demo ${a["arena-config"]}`, rows }, null, 1));
    writeFileSync("data/demo/arena/latest.md", arenaMd + "\n");
    console.log("\n" + arenaMd);
  }

  for (const r of results) console.log(`[record] ${r.benchmark} ${r.kind} ${r.cfgName} → ${relative(process.cwd(), r.file)}`);
  console.log("[record] done; run `npm run demo:results` to rebuild data/demo/RESULTS.md");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
