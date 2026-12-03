/**
 * Offline replay of the recorded demo (track HARNESS), one command:
 *   npm run demo:replay [-- --only run_20261203_xxxx]
 * Re-executes every recorded run of data/demo/runs with DEMO_MODE=cached and the network switched off (any fetch
 * throws), then checks each replayed report against the recorded one: raw and proven return, score before the attempt
 * penalty, decisions, proven, cheated, invented. A cache miss fails loudly (`offline_cache_miss`), so a green replay
 * proves the whole demo runs with no Verda, no Keenable and no network. Replayed runs go to a temporary runs dir; the
 * recorded files are never modified. Runs recorded live on the direct Keenable sandbox (stats.sandbox "keenable", before
 * DEMO_MODE=record existed) have nothing in the cache: they are listed as not replayable, never silently passed.
 */
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { AgentConfig, Report, Run } from "../src/contracts/types";
import { config } from "../src/lib/config";

const { values: a } = parseArgs({ options: { only: { type: "string" }, dir: { type: "string", default: "data/demo/runs" } } });

Object.assign(config, { DEMO_MODE: "cached", HARNESS_RUNS_DIR: mkdtempSync(join(tmpdir(), "hindsight-replay-")) });
globalThis.fetch = (async (input: string | URL | Request) => {
  throw new Error(`network disabled during replay: ${String(input instanceof Request ? input.url : input).slice(0, 80)}`);
}) as typeof fetch;

interface Recorded {
  file: string;
  run: Run;
  config: AgentConfig;
  report: Report;
  stats?: { sandbox?: string };
}

type Fields = Record<string, number>;
const fields = (r: Report): Fields => ({
  raw: r.rawReturnPct,
  proven: r.provenReturnPct,
  scoreBeforePenalty: r.score + r.attemptPenalty,
  decisions: r.counters.decisions,
  provenDecisions: r.counters.provenDecisions,
  cheated: r.counters.cheated,
  invented: r.counters.invented,
});

async function main() {
  const { createRun, executeRun, getRunState } = await import("../src/bench/orchestrator");
  if (!existsSync(a.dir!)) throw new Error(`no recorded runs in ${a.dir}`);
  const recorded: Recorded[] = readdirSync(a.dir!)
    .filter((f) => f.endsWith(".json"))
    .map((f) => ({ file: f, ...(JSON.parse(readFileSync(join(a.dir!, f), "utf8")) as Omit<Recorded, "file">) }))
    .filter((r) => r.report && r.config && (!a.only || r.run.id === a.only))
    // dev before holdout: the holdout rule needs a finished dev run of the same config version in the lineage
    .sort((x, y) => (x.run.request.kind === y.run.request.kind ? x.run.id.localeCompare(y.run.id) : x.run.request.kind === "dev" ? -1 : 1));

  console.log(`[replay] DEMO_MODE cached · network disabled · ${recorded.length} recorded runs`);
  let failed = 0;
  let skipped = 0;
  for (const r of recorded) {
    const t0 = Date.now();
    const label = `${r.run.id} ${r.report.benchmarkId} ${r.report.kind} ${r.config.agentId} v${r.config.version}`;
    if (r.stats?.sandbox && r.stats.sandbox !== "time") {
      skipped++;
      console.log(`  SKIP ${label}  recorded live on the "${r.stats.sandbox}" sandbox, not in the offline cache`);
      continue;
    }
    try {
      const run = await createRun("acc_replay", { ...r.run.request, idempotencyKey: `replay_${r.run.id}` }, { config: r.config });
      await executeRun(run.id, { stepParallelism: 16 });
      const s = getRunState(run.id)!;
      if (!s.report) throw new Error(`replay ended ${s.run.status}: ${s.run.error ?? ""}`);
      const want = fields(r.report);
      const got = fields(s.report);
      const diff = Object.keys(want).filter((k) => Math.abs(want[k]! - got[k]!) > 1e-9);
      const misses = s.stepErrors.filter((e) => /offline_cache_miss|network disabled/.test(e.error)).length;
      const ok = diff.length === 0 && misses === 0;
      if (!ok) failed++;
      console.log(
        `${ok ? "  OK  " : "  FAIL"} ${label}  proven ${got.proven}%  score ${s.report.score}  ${((Date.now() - t0) / 1000).toFixed(1)} s` +
          (diff.length ? `  mismatch: ${diff.map((k) => `${k} ${want[k]} → ${got[k]}`).join(", ")}` : "") +
          (misses ? `  cache misses: ${misses}` : ""),
      );
    } catch (e) {
      failed++;
      console.log(`  FAIL ${label}  ${(e as Error).message}`);
    }
  }
  const played = recorded.length - skipped;
  const tail = skipped ? ` (${skipped} live-only runs not replayable)` : "";
  console.log(failed ? `[replay] ${failed} / ${played} runs did not replay identically${tail}` : `[replay] all ${played} replayable runs replayed offline, identical${tail}`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
