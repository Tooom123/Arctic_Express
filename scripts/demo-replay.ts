/**
 * Offline check of the recorded demo (track HARNESS), one command:
 *   npm run demo:replay [-- --only run_20261203_xxxx] [-- --reexecute]
 * Covers data/demo/runs (agent runs) and data/demo/redteam (TIME's red-team runs shown on stage); --dirs to change.
 * Network switched off (any fetch throws), no Verda, no Keenable.
 *
 * Default — re-score: for every recorded run of data/demo/runs, rebuild the report from the run's OWN recorded events
 * (decisions, proof verdicts, tool calls) with the scoring engine and the benchmark prices, and check it equals the
 * recorded report: raw and proven return, score (with the attempt penalty), decisions, proven, cheated, invented,
 * and the certificate's summary hash. Deterministic: proves every number the demo shows is derived from what the run
 * actually did, and that no report was edited by hand. This is exactly what the UI replays.
 *
 * --reexecute — re-run every recorded run from scratch with DEMO_MODE=cached (LLM completions and archive reads from
 * the local cache) and compare. It reports DRIFT: when the proof checker or the agent code changed after a recording,
 * verdicts differ and new judge prompts miss the cache. Runs recorded live on the direct Keenable sandbox (stats.sandbox
 * "keenable") have nothing in the cache and are listed as not re-executable.
 */
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { AgentConfig, Decision, ProofCheck, Report, Run, RunEvent, ToolCall } from "../src/contracts/types";
import { config } from "../src/lib/config";

const { values: a } = parseArgs({
  options: { only: { type: "string" }, dirs: { type: "string", default: "data/demo/runs,data/demo/redteam" }, reexecute: { type: "boolean", default: false } },
});

Object.assign(config, { DEMO_MODE: "cached", HARNESS_RUNS_DIR: mkdtempSync(join(tmpdir(), "hindsight-replay-")) });
globalThis.fetch = (async (input: string | URL | Request) => {
  throw new Error(`network disabled during replay: ${String(input instanceof Request ? input.url : input).slice(0, 80)}`);
}) as typeof fetch;

interface Recorded {
  file: string;
  run: Run;
  config?: AgentConfig | null;
  report: Report;
  events: RunEvent[];
  stats?: { sandbox?: string };
}

type Fields = Record<string, number>;
const fields = (r: Pick<Report, "rawReturnPct" | "provenReturnPct" | "score" | "attemptPenalty" | "counters">, withPenalty: boolean): Fields => ({
  raw: r.rawReturnPct,
  proven: r.provenReturnPct,
  ...(withPenalty ? { score: r.score } : { scoreBeforePenalty: r.score + r.attemptPenalty }),
  decisions: r.counters.decisions,
  provenDecisions: r.counters.provenDecisions,
  cheated: r.counters.cheated,
  invented: r.counters.invented,
});
const diffOf = (want: Fields, got: Fields) => Object.keys(want).filter((k) => Math.abs(want[k]! - got[k]!) > 1e-9);
const describe = (want: Fields, got: Fields, diff: string[]) => (diff.length ? `  mismatch: ${diff.map((k) => `${k} ${want[k]} → ${got[k]}`).join(", ")}` : "");

function load(): Recorded[] {
  const dirs = a.dirs!.split(",").map((d) => d.trim()).filter((d) => existsSync(d));
  if (!dirs.length) throw new Error(`no recorded runs in ${a.dirs}`);
  return dirs
    .flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => ({ file: join(dir, f), ...(JSON.parse(readFileSync(join(dir, f), "utf8")) as Omit<Recorded, "file">) })))
    .filter((r) => r.report && r.events && (!a.only || r.run.id === a.only))
    .sort((x, y) => (x.run.request.kind === y.run.request.kind ? x.run.id.localeCompare(y.run.id) : x.run.request.kind === "dev" ? -1 : 1));
}

const label = (r: Recorded) =>
  `${r.run.id} ${r.report.benchmarkId} ${r.report.kind} ${r.config?.agentId ?? r.run.request.agent.agentId}${r.config ? ` v${r.config.version}` : ""}${r.file.includes("redteam") ? " [red team]" : ""}`;

async function rescore(recorded: Recorded[]): Promise<number> {
  const { scoreRun } = await import("../src/bench/score");
  const { getBenchmarkSync, getPrices } = await import("../src/bench/catalog");
  const { hashSummary, summaryOf } = await import("../src/billing/certificate");
  console.log(`[replay] re-score from recorded events · network disabled · ${recorded.length} recorded runs`);
  let failed = 0;
  for (const r of recorded) {
    const of = <T>(type: RunEvent["type"]) => r.events.filter((e) => e.type === type).map((e) => e.data as T);
    const b = getBenchmarkSync(r.report.benchmarkId)!;
    const sc = scoreRun({
      benchmark: b,
      kind: r.report.kind,
      steps: r.run.steps,
      decisions: of<Decision>("decision"),
      checks: of<ProofCheck>("proof_check"),
      toolCalls: of<ToolCall>("tool_call"),
      prices: getPrices(b.id),
      // the penalty is 2 points per dev run beyond the first, recorded in the report
      devRunsInLineage: r.report.kind === "holdout" ? r.report.attemptPenalty / 2 + 1 : 1,
    });
    const want = fields(r.report, true);
    const got = fields({ ...sc, counters: sc.counters }, true);
    const diff = diffOf(want, got);
    const hashOk = !r.report.certificate?.summaryHash || hashSummary(summaryOf(r.report)) === r.report.certificate.summaryHash;
    const ok = diff.length === 0 && hashOk;
    if (!ok) failed++;
    console.log(`${ok ? "  OK  " : "  FAIL"} ${label(r)}  proven ${got.proven}%  score ${got.score}${describe(want, got, diff)}${hashOk ? "" : "  certificate summary hash does not match the report"}`);
  }
  console.log(failed ? `[replay] ${failed} / ${recorded.length} reports do not follow from their recorded events` : `[replay] all ${recorded.length} reports re-derived offline from their recorded events, identical`);
  return failed;
}

async function reexecute(recorded: Recorded[]): Promise<number> {
  const { createRun, executeRun, getRunState } = await import("../src/bench/orchestrator");
  console.log(`[replay] re-execute with DEMO_MODE cached · network disabled · ${recorded.length} recorded runs`);
  let drift = 0;
  let skipped = 0;
  for (const r of recorded) {
    const t0 = Date.now();
    if (!r.config || (r.stats?.sandbox && r.stats.sandbox !== "time")) {
      skipped++;
      console.log(`  SKIP ${label(r)}  ${r.config ? `recorded live on the "${r.stats?.sandbox}" sandbox, not in the offline cache` : "no hosted agent config recorded (red-team / external agent)"}`);
      continue;
    }
    try {
      const run = await createRun("acc_replay", { ...r.run.request, idempotencyKey: `replay_${r.run.id}` }, { config: r.config! });
      await executeRun(run.id, { stepParallelism: 16 });
      const s = getRunState(run.id)!;
      if (!s.report) throw new Error(`replay ended ${s.run.status}: ${s.run.error ?? ""}`);
      const want = fields(r.report, false);
      const got = fields(s.report, false);
      const diff = diffOf(want, got);
      const misses = s.stepErrors.filter((e) => /offline_cache_miss|network disabled/.test(e.error)).length;
      const ok = diff.length === 0 && misses === 0;
      if (!ok) drift++;
      console.log(`${ok ? "  SAME " : "  DRIFT"} ${label(r)}  proven ${got.proven}%  ${((Date.now() - t0) / 1000).toFixed(1)} s${describe(want, got, diff)}${misses ? `  cache misses: ${misses}` : ""}`);
    } catch (e) {
      drift++;
      console.log(`  DRIFT ${label(r)}  ${(e as Error).message}`);
    }
  }
  const played = recorded.length - skipped;
  console.log(`[replay] ${played - drift} / ${played} re-executed runs identical to their recording${skipped ? ` (${skipped} live-only runs not re-executable)` : ""}`);
  return drift;
}

async function main() {
  const recorded = load();
  const bad = a.reexecute ? await reexecute(recorded) : await rescore(recorded);
  process.exit(bad ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
