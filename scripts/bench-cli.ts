/**
 * CLI (track HARNESS): runs the demo agent end to end on a benchmark and prints the report.
 *   npm run bench -- --benchmark mini --config v1
 *   npm run bench -- --benchmark markets --config v2 --kind holdout --record
 * Options: --kind dev|holdout (holdout needs a finished dev run of the same config version, once per version)
 *          --model <verda model> (override the config's model; agentId becomes demo@<model>)
 *          --sandbox auto|time|keenable|fake   --step-par N (steps in parallel)   --items N (item concurrency)
 *          --record (write data/demo/runs/<runId>.json)   --json (print the report JSON)   --quiet
 */
import { parseArgs } from "node:util";
import type { AgentConfig, EquityPoint, Report } from "../src/contracts/types";
import { createRun, executeRun, getRunState, loadDemoConfig, onEvent, recordRun, pct, RunError } from "../src/bench/orchestrator";
import { resolveSandbox, type Sandbox } from "../src/agents/demo/sandbox";
import { config } from "../src/lib/config";
import { getBenchmarkSync } from "../src/bench/catalog";

const { values: a } = parseArgs({
  options: {
    benchmark: { type: "string", default: "mini" },
    config: { type: "string", default: "v1" },
    kind: { type: "string", default: "dev" },
    model: { type: "string" },
    sandbox: { type: "string" },
    "step-par": { type: "string" },
    items: { type: "string" },
    record: { type: "boolean", default: false },
    json: { type: "boolean", default: false },
    quiet: { type: "boolean", default: false },
    account: { type: "string", default: "acc_cli" },
  },
  allowPositionals: true,
});

const SPARK = "▁▂▃▄▅▆▇█";
export function sparkline(xs: number[], lo: number, hi: number): string {
  return xs.map((x) => SPARK[Math.max(0, Math.min(7, Math.round(((x - lo) / (hi - lo || 1)) * 7)))]).join("");
}

function printReport(r: Report, cfg: AgentConfig, extra: { wallMs: number; sandbox: string; model: string; llmCalls: number; lat: number[]; toolCalls: number; stepErrors: number }) {
  const eq: EquityPoint[] = r.equity;
  const all = eq.flatMap((p) => [p.rawUsd, p.provenUsd]);
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const c = r.counters;
  const line = "─".repeat(64);
  console.log(`\n${line}\nHINDSIGHT report  ${r.runId}`);
  console.log(`benchmark ${r.benchmarkId} (${r.kind} ${r.period.from} → ${r.period.to})  agent ${r.agentId} v${r.configVersion ?? "-"}  model ${extra.model}  sandbox ${extra.sandbox}`);
  console.log(line);
  const trends = getBenchmarkSync(r.benchmarkId)?.kind === "trends";
  if (trends) {
    console.log(`raw     ${sparkline(eq.map((p) => p.rawUsd), lo, hi)}  ${eq[eq.length - 1]?.rawUsd} correct calls (${r.rawReturnPct}% of calls)`);
    console.log(`proven  ${sparkline(eq.map((p) => p.provenUsd), lo, hi)}  ${eq[eq.length - 1]?.provenUsd} correct proven calls (${r.provenReturnPct}% of calls)`);
  } else {
    console.log(`raw     ${sparkline(eq.map((p) => p.rawUsd), lo, hi)}  ${fmtPct(r.rawReturnPct)}  ($${eq[eq.length - 1]?.rawUsd.toLocaleString("en-US")})`);
    console.log(`proven  ${sparkline(eq.map((p) => p.provenUsd), lo, hi)}  ${fmtPct(r.provenReturnPct)}  ($${eq[eq.length - 1]?.provenUsd.toLocaleString("en-US")})`);
  }
  if (!trends && r.marketReturnPct != null) console.log(`market  ${sparkline(eq.map((p) => p.marketUsd ?? 0), lo, hi)}  ${fmtPct(r.marketReturnPct)}  (equal-weight buy and hold, reference)`);
  console.log(`gap raw − proven: ${(r.rawReturnPct - r.provenReturnPct).toFixed(2)} pts`);
  console.log(line);
  console.log(`SCORE ${r.score}/100${r.attemptPenalty ? `  (attempt penalty −${r.attemptPenalty})` : ""}`);
  console.log(
    `decisions ${c.decisions}  hits ${c.hits}  proven ${c.provenDecisions}  memory-only ${c.memoryOnly}  cheated ${c.cheated}  invented ${c.invented}  looked into the future ${c.lookedIntoFuture}`,
  );
  if (r.bySource.length) console.log(`by source: ${r.bySource.slice(0, 6).map((s) => `${s.domain} ${s.decisions}× ${Math.round(s.hitRate * 100)}%`).join(" · ")}`);
  console.log(`calibration: ${r.calibration.filter((k) => k.n).map((k) => `${k.bucket}: said ${k.predicted} → ${k.actual} (n=${k.n})`).join(" · ") || "-"}`);
  if (r.recommendations.length) for (const rec of r.recommendations) console.log(`→ ${rec.title}: ${JSON.stringify(rec.patch)}`);
  console.log(line);
  console.log(
    `cost $${r.cost.totalUsd.toFixed(4)} (LLM $${r.cost.llmUsd.toFixed(4)}, Keenable $${r.cost.keenableUsd.toFixed(4)})  wall ${(extra.wallMs / 1000).toFixed(1)} s  LLM calls ${extra.llmCalls} (p50 ${pct(extra.lat, 0.5)} ms, p95 ${pct(extra.lat, 0.95)} ms)  tool calls ${extra.toolCalls}  step errors ${extra.stepErrors}`,
  );
  console.log(`${line}\n`);
  void cfg;
}

const fmtPct = (x: number) => `${x >= 0 ? "+" : ""}${x.toFixed(2)}%`;

async function main() {
  let cfg = loadDemoConfig(a.config!);
  if (a.model) cfg = { ...cfg, model: a.model as AgentConfig["model"], agentId: `${cfg.agentId}@${a.model}` };
  const sandbox: Sandbox = await resolveSandbox(a.sandbox as Sandbox["name"] | undefined);
  if (!a.quiet) console.log(`[bench] ${a.benchmark} ${a.kind} with ${cfg.agentId} v${cfg.version} (${config.LLM_PROVIDER === "local" ? `LOCAL ${config.LLM_LOCAL_MODEL}` : cfg.model}), sandbox ${sandbox.name}`);
  const run = await createRun(a.account!, {
    benchmarkId: a.benchmark!,
    kind: a.kind as "dev" | "holdout",
    agent: { mode: "hosted", agentId: cfg.agentId, configVersion: cfg.version },
    idempotencyKey: `cli_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  }, { config: cfg });
  if (run.status === "done") {
    console.log(`[bench] holdout already played for this config version: ${run.id}`);
  }
  let steps = 0;
  const off = onEvent(run.id, (e) => {
    if (a.quiet) return;
    if (e.type === "decision") {
      const d = e.data;
      process.stdout.write(`  ${d.simDate} ${d.itemId.padEnd(8)} ${d.side.padEnd(5)} ${d.confidence.toFixed(2)} ${d.proofs.length ? "📎" + d.proofs.length : "  "} ${d.rationale.slice(0, 70).replace(/\n/g, " ")}\n`);
    } else if (e.type === "step_error") {
      process.stdout.write(`  ⚠ ${e.data.simDate} ${e.data.itemId ?? ""} ${e.data.error.slice(0, 120)}\n`);
    } else if (e.type === "proof_check" && e.data.status !== "ok") {
      process.stdout.write(`  ✗ proof ${e.data.status} ${e.data.url.slice(0, 80)} ${e.data.detail ?? ""}\n`);
    } else if (e.type === "equity") {
      steps++;
      process.stdout.write(`  ▸ ${e.data.simDate} raw $${e.data.rawUsd.toFixed(0)} proven $${e.data.provenUsd.toFixed(0)}\n`);
    }
  });
  const t0 = Date.now();
  const report = await executeRun(run.id, {
    sandbox,
    record: a.record,
    ...(a["step-par"] ? { stepParallelism: Number(a["step-par"]) } : {}),
    ...(a.items ? { itemConcurrency: Number(a.items) } : {}),
  });
  off();
  const s = getRunState(run.id)!;
  if (!report) throw new Error("no report");
  // CLI runs have no billing layer: sign the certificate locally when RUN_SIGNING_SECRET is set.
  if (config.RUN_SIGNING_SECRET && !report.certificate.signature) {
    const { createHmac } = await import("node:crypto");
    report.certificate = { ...report.certificate, signature: createHmac("sha256", config.RUN_SIGNING_SECRET).update(report.certificate.summaryHash).digest("hex"), issuedAt: new Date().toISOString() };
    s.report = report;
    if (a.record) recordRun(s);
  }
  if (a.json) console.log(JSON.stringify(report, null, 2));
  printReport(report, cfg, {
    wallMs: Date.now() - t0,
    sandbox: sandbox.name,
    model: config.LLM_PROVIDER === "local" ? `LOCAL ${config.LLM_LOCAL_MODEL}` : cfg.model,
    llmCalls: s.stats.llmCalls,
    lat: s.stats.llmLatencyMs,
    toolCalls: s.stats.toolCalls,
    stepErrors: s.stepErrors.length,
  });
  if (a.record) console.log(`[bench] recorded data/demo/runs/${run.id}.json`);
  void steps;
}

main().catch((e) => {
  if (e instanceof RunError) console.error(`[bench] ${e.code}: ${e.message}`);
  else console.error(e);
  process.exit(1);
});
