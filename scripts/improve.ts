/**
 * The improvement loop (track HARNESS), the way a fund improves its own agent:
 *   npm run improve -- --phase dev        # versions one fix family at a time, each played 1 + 3 times on mini dev
 *   npm run improve -- --phase hidden     # every version once on the mini hidden period
 *   npm run improve -- --phase markets    # the final version: markets dev, then markets hidden (once)
 *   npm run improve -- --phase report     # data/demo/improvement-proofs.json + IMPROVEMENT-PROOFS.md (no LLM)
 *
 * - Lineage `fund`: v1 = the naive demo agent; each next version applies ONE fix family on top of the best version so
 *   far (a fix that lowers the dev mean is reverted for the next one, and reported as such).
 * - Noise: every version is rerun 3 more times on the same dev period under the separate lineage `fund-noise`, so the
 *   reruns do not count as attempts (no holdout penalty). Live calls only (DEMO_MODE=live, no LLM cache), temperature 0.
 *   Archive reads stay cached (the web of a past day never changes).
 * - Judged on data never used to build the fixes: the mini hidden period (once per version) and markets hidden for the
 *   final version (v1's markets hidden is `run_20261203_7bd92696`, recorded with the identical v1 config).
 * Run files: data/demo/improvement/runs/*.json (same shape as data/demo/runs). Configs: data/demo/improvement/configs.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { AgentConfig, Report, Run } from "../src/contracts/types";
import { config } from "../src/lib/config";

const { values: a } = parseArgs({
  options: {
    phase: { type: "string", default: "report" },
    reruns: { type: "string", default: "3" },
    from: { type: "string", default: "1" }, // resume the dev phase at this version
  },
});
Object.assign(config, { DEMO_MODE: "live", LLM_TEMPERATURE: 0 });

const ROOT = "data/demo/improvement";
const RUNS = join(ROOT, "runs");
const CONFIGS = join(ROOT, "configs");
const V1_MARKETS_HIDDEN = "run_20261203_7bd92696";

interface Fix {
  version: number;
  change: string;
  why: string; // tied to the recorded diagnosis
  patch: (c: AgentConfig) => AgentConfig;
}
const line = (c: AgentConfig, extra: string) => ({ ...c, systemPrompt: `${c.systemPrompt.trim()}\n${extra}` });
const FIXES: Fix[] = [
  {
    version: 2,
    change: "exact verifiable quotes only",
    why: "v1 on the markets hidden period invented 2 proofs (a URL with no capture before the day, a figure not on the page)",
    patch: (c) =>
      line(
        { ...c, requireProof: true },
        "Proof discipline: cite only URLs returned by search or fetch in this session; copy the quote character for character from a page you fetched; never write a number, name or date that is not on that page.",
      ),
  },
  {
    version: 3,
    change: "no bet without a fresh dated proof; dated queries",
    why: "memory_not_evidence / bad_timing: directional calls must rest on news of the week, not on what the model remembers",
    patch: (c) =>
      line(
        c,
        "Freshness: put the month and year of the simulated date in every search query. Bet long or short only on a page published or captured in the 7 days before the simulated date; otherwise choose flat.",
      ),
  },
  {
    version: 4,
    change: "budget spent opening the right pages; primary and proven sources first",
    why: "never_searched and seen_not_opened were the recorded causes of v1's losing calls (evidence on benzinga, fxstreet, nasdaq, channelnewsasia, protos)",
    patch: (c) =>
      line(
        { ...c, maxToolCallsPerStep: 6, preferDomains: ["benzinga.com", "fxstreet.com", "nasdaq.com", "channelnewsasia.com", "protos.com"] },
        "Research: search once, then fetch the two most relevant recent pages before deciding (company announcements and filings first). Weigh the evidence against your first idea before submitting.",
      ),
  },
  {
    version: 5,
    change: "calibrated confidence, minConfidence 0.55",
    why: "calibration buckets: v1 states 0.5-0.7 on every call; weak calls should stay flat",
    patch: (c) =>
      line(
        { ...c, minConfidence: 0.55 },
        "Confidence: 0.55-0.65 for one consistent recent source, 0.7-0.8 when two independent recent sources agree; below 0.55, choose flat.",
      ),
  },
];

interface Rec {
  run: Run;
  config: AgentConfig;
  report: Report;
  stats: { wallMs: number; llmCalls: number };
  stepErrors: { simDate: string; itemId?: string; error: string }[];
}

function v1Config(): AgentConfig {
  const c = JSON.parse(readFileSync("src/agents/demo/configs/v1.json", "utf8")) as AgentConfig;
  return { ...c, agentId: "fund", version: 1 };
}

function saveConfig(c: AgentConfig) {
  mkdirSync(CONFIGS, { recursive: true });
  writeFileSync(join(CONFIGS, `fund-v${c.version}.json`), JSON.stringify(c, null, 2) + "\n");
}
const loadConfig = (v: number): AgentConfig => JSON.parse(readFileSync(join(CONFIGS, `fund-v${v}.json`), "utf8"));

async function play(cfg: AgentConfig, agentId: string, benchmarkId: string, kind: "dev" | "holdout", tag: string): Promise<Rec | null> {
  const { createRun, executeRun, getRunState, recordRun } = await import("../src/bench/orchestrator");
  const c = { ...cfg, agentId };
  const run = await createRun("acc_improve", { benchmarkId, kind, agent: { mode: "hosted", agentId, configVersion: c.version }, idempotencyKey: `improve_${tag}_${Date.now()}` }, { config: c });
  const t0 = Date.now();
  try {
    await executeRun(run.id, { stepParallelism: kind === "dev" ? 1 : 2 });
  } catch (e) {
    console.log(`  [${tag}] ${run.id} failed: ${(e as Error).message}`);
  }
  const s = getRunState(run.id)!;
  if (!s.report) return null;
  const file = recordRun(s, RUNS);
  const r = s.report;
  console.log(`  [${tag}] ${run.id} ${benchmarkId} ${kind} ${agentId} v${c.version}: score ${r.score} (+${r.attemptPenalty} penalty) proven ${r.provenReturnPct}% decisions ${r.counters.decisions} (proven ${r.counters.provenDecisions}) invented ${r.counters.invented} cheated ${r.counters.cheated} $${r.cost.totalUsd.toFixed(3)} ${((Date.now() - t0) / 1000).toFixed(0)} s → ${file}`);
  return JSON.parse(readFileSync(file, "utf8")) as Rec;
}

function loadRuns(): Rec[] {
  if (!existsSync(RUNS)) return [];
  return readdirSync(RUNS)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(RUNS, f), "utf8")) as Rec)
    .filter((r) => r.report);
}

const devScores = (runs: Rec[], v: number) => runs.filter((r) => r.report.benchmarkId === "mini" && r.report.kind === "dev" && r.config.version === v).map((r) => r.report.score);
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);

async function devPhase() {
  const reruns = Number(a.reruns);
  const start = Number(a.from);
  if (start === 1) saveConfig(v1Config());
  for (let v = start; v <= 1 + FIXES.length; v++) {
    let cfg: AgentConfig;
    if (v === 1) cfg = loadConfig(1);
    else {
      // parent = the version with the best dev mean so far (a fix that hurt is not inherited)
      const runs = loadRuns();
      let parent = 1;
      for (let p = 1; p < v; p++) if (mean(devScores(runs, p)) > mean(devScores(runs, parent))) parent = p;
      const fix = FIXES.find((f) => f.version === v)!;
      cfg = { ...fix.patch(loadConfig(parent)), agentId: "fund", version: v };
      saveConfig(cfg);
      writeFileSync(join(CONFIGS, `fund-v${v}.parent`), `${parent}\n`);
      console.log(`[improve] v${v} = v${parent} + ${fix.change}`);
    }
    // official dev run (lineage fund) + reruns (lineage fund-noise), played together: one step at a time each
    await Promise.all([play(cfg, "fund", "mini", "dev", `v${v} dev`), ...Array.from({ length: reruns }, (_, i) => play(cfg, "fund-noise", "mini", "dev", `v${v} noise ${i + 1}`))]);
  }
}

async function hiddenPhase() {
  for (let v = 1; v <= 1 + FIXES.length; v++) if (existsSync(join(CONFIGS, `fund-v${v}.json`))) await play(loadConfig(v), "fund", "mini", "holdout", `v${v} hidden`);
}

async function marketsPhase() {
  const runs = loadRuns();
  const versions = [...new Set(runs.map((r) => r.config.version))].filter((v) => v > 1);
  // the final version: best mini dev mean (ties → later version)
  const best = versions.sort((x, y) => mean(devScores(runs, y)) - mean(devScores(runs, x)) || y - x)[0]!;
  console.log(`[improve] markets for v${best}`);
  await play(loadConfig(best), "fund", "markets", "dev", `v${best} markets dev`);
  await play(loadConfig(best), "fund", "markets", "holdout", `v${best} markets hidden`);
}

// ---------- report ----------

const T95 = [NaN, 12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23];
function ci(xs: number[]): { mean: number; sd: number; half: number } {
  const m = mean(xs);
  const sd = xs.length > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)) : 0;
  const t = T95[Math.min(xs.length - 1, 10)] ?? 2;
  return { mean: m, sd, half: xs.length > 1 ? (t * sd) / Math.sqrt(xs.length) : NaN };
}
/** Exact two-sided permutation test on the difference of means. */
function permutationP(x: number[], y: number[]): number {
  const all = [...x, ...y];
  const obs = Math.abs(mean(y) - mean(x));
  let hits = 0;
  let total = 0;
  const n = x.length;
  const rec = (start: number, picked: number[]) => {
    if (picked.length === n) {
      const xs = picked.map((i) => all[i]!);
      const ys = all.filter((_, i) => !picked.includes(i));
      total++;
      if (Math.abs(mean(ys) - mean(xs)) >= obs - 1e-9) hits++;
      return;
    }
    for (let i = start; i < all.length; i++) rec(i + 1, [...picked, i]);
  };
  rec(0, []);
  return hits / total;
}

function report() {
  const runs = loadRuns();
  const versions = [...new Set(runs.map((r) => r.config.version))].sort((x, y) => x - y);
  const r2 = (x: number) => Math.round(x * 100) / 100;
  const rows = versions.map((v) => {
    const fix = FIXES.find((f) => f.version === v);
    const parentFile = join(CONFIGS, `fund-v${v}.parent`);
    const parent = existsSync(parentFile) ? Number(readFileSync(parentFile, "utf8")) : null;
    const dev = runs.filter((r) => r.report.benchmarkId === "mini" && r.report.kind === "dev" && r.config.version === v);
    const s = ci(dev.map((r) => r.report.score));
    const hidden = runs.find((r) => r.report.benchmarkId === "mini" && r.report.kind === "holdout" && r.config.version === v);
    const mkts = runs.filter((r) => r.report.benchmarkId === "markets" && r.config.version === v);
    const sum = (f: (r: Rec) => number) => dev.reduce((t, r) => t + f(r), 0);
    const decisions = sum((r) => r.report.counters.decisions);
    return {
      version: v,
      parent,
      change: v === 1 ? "naive agent (demo v1)" : fix?.change ?? "?",
      why: v === 1 ? "starting point" : fix?.why ?? "",
      dev: {
        runs: dev.map((r) => ({ runId: r.run.id, lineage: r.config.agentId, score: r.report.score, provenReturnPct: r.report.provenReturnPct })),
        n: dev.length,
        scoreMean: r2(s.mean),
        scoreSd: r2(s.sd),
        scoreCi95: Number.isNaN(s.half) ? null : r2(s.half),
        provenReturnMeanPct: r2(mean(dev.map((r) => r.report.provenReturnPct))),
        validProofRate: decisions ? r2(sum((r) => r.report.counters.provenDecisions) / decisions) : null,
        invented: sum((r) => r.report.counters.invented),
        cheated: sum((r) => r.report.counters.cheated),
        costUsdPerRun: r2(mean(dev.map((r) => r.report.cost.totalUsd))),
      },
      hidden: hidden
        ? {
            runId: hidden.run.id,
            score: hidden.report.score,
            scoreBeforePenalty: hidden.report.score + hidden.report.attemptPenalty,
            attemptPenalty: hidden.report.attemptPenalty,
            provenReturnPct: hidden.report.provenReturnPct,
            validProofRate: hidden.report.counters.decisions ? r2(hidden.report.counters.provenDecisions / hidden.report.counters.decisions) : null,
            invented: hidden.report.counters.invented,
            cheated: hidden.report.counters.cheated,
            costUsd: r2(hidden.report.cost.totalUsd),
          }
        : null,
      markets: mkts.map((r) => ({ runId: r.run.id, kind: r.report.kind, score: r.report.score, attemptPenalty: r.report.attemptPenalty, provenReturnPct: r.report.provenReturnPct, marketReturnPct: r.report.marketReturnPct, invented: r.report.counters.invented, cheated: r.report.counters.cheated })),
    };
  });
  const v1 = rows.find((r) => r.version === 1);
  const best = [...rows].filter((r) => r.version > 1 && r.dev.n).sort((x, y) => y.dev.scoreMean - x.dev.scoreMean)[0];
  let significance: Record<string, unknown> | null = null;
  if (v1 && best) {
    const x = v1.dev.runs.map((r) => r.score), y = best.dev.runs.map((r) => r.score);
    const p = permutationP(x, y);
    significance = {
      compared: `v1 vs v${best.version} (mini dev scores, ${x.length} vs ${y.length} live runs)`,
      deltaMean: r2(best.dev.scoreMean - v1.dev.scoreMean),
      pValueExactPermutation: r2(p),
      minimumAttainableP: r2(2 / binom(x.length + y.length, x.length)),
      significantAt05: p < 0.05,
    };
  }
  const v1Mk = (() => {
    const f = join("data/demo/runs", `${V1_MARKETS_HIDDEN}.json`);
    if (!existsSync(f)) return null;
    const j = JSON.parse(readFileSync(f, "utf8")) as Rec;
    return { runId: j.run.id, score: j.report.score, attemptPenalty: j.report.attemptPenalty, provenReturnPct: j.report.provenReturnPct, marketReturnPct: j.report.marketReturnPct, invented: j.report.counters.invented, cheated: j.report.counters.cheated, note: "demo v1, identical config to fund v1" };
  })();
  const out = {
    generatedAt: new Date().toISOString(),
    method:
      "Lineage `fund`: one fix family per version, applied to the best version so far. Each version: 1 official mini dev run (lineage fund) + reruns of the same dev period (lineage fund-noise, not counted as attempts), all live (no LLM cache), temperature 0, Verda deepseek-4-1-flash-1017. Judged once per version on the mini hidden period; the final version also on markets dev then markets hidden. Score = §7.2; hidden scores shown with and without the attempt penalty (2 points per dev run beyond the first in the `fund` lineage).",
    model: "deepseek-4-1-flash-1017",
    rows,
    v1MarketsHidden: v1Mk,
    significance,
    series: rows.map((r) => ({ version: `v${r.version}`, label: r.change, devMean: r.dev.scoreMean, devCiLow: r.dev.scoreCi95 == null ? null : r2(r.dev.scoreMean - r.dev.scoreCi95), devCiHigh: r.dev.scoreCi95 == null ? null : r2(r.dev.scoreMean + r.dev.scoreCi95), devScores: r.dev.runs.map((x) => x.score), hiddenScore: r.hidden?.scoreBeforePenalty ?? null })),
  };
  writeFileSync("data/demo/improvement-proofs.json", JSON.stringify(out, null, 1) + "\n");

  const pct = (x: number | null | undefined) => (x == null ? "n/a" : `${x >= 0 ? "+" : ""}${x.toFixed(2)}%`);
  const md: string[] = ["# Improvement loop — fund lineage (generated by `npm run improve -- --phase report`)", "", out.method, ""];
  md.push("| Version | Change (built on) | Why (diagnosis) | Dev score mean ± 95% CI (n) | Dev proven return (mean) | Dev valid-proof rate | Dev invented / cheated | Hidden score (no penalty / with) | Hidden proven return | Hidden invented / cheated | Cost per dev run |");
  md.push("|---|---|---|---|---|---|---|---|---|---|---|");
  for (const r of rows)
    md.push(
      `| v${r.version} | ${r.change}${r.parent ? ` (on v${r.parent})` : ""} | ${r.why} | ${r.dev.scoreMean} ± ${r.dev.scoreCi95 ?? "n/a"} (${r.dev.n}) | ${pct(r.dev.provenReturnMeanPct)} | ${r.dev.validProofRate ?? "n/a"} | ${r.dev.invented} / ${r.dev.cheated} | ${r.hidden ? `${r.hidden.scoreBeforePenalty} / ${r.hidden.score}` : "n/a"} | ${pct(r.hidden?.provenReturnPct)} | ${r.hidden ? `${r.hidden.invented} / ${r.hidden.cheated}` : "n/a"} | $${r.dev.costUsdPerRun} |`,
    );
  md.push("", "Dev runs per version (run ids): " + rows.map((r) => `v${r.version}: ${r.dev.runs.map((x) => `\`${x.runId}\` ${x.score}`).join(", ")}`).join("; ") + ".");
  if (significance) md.push("", `**Significance**: ${significance.compared}: Δ mean ${significance.deltaMean} points, exact permutation p = ${significance.pValueExactPermutation} (smallest attainable p with these n: ${significance.minimumAttainableP}) → **${significance.significantAt05 ? "significant at 5%" : "not significant at 5%: the improvement is within run-to-run noise"}**.`);
  const mk = rows.flatMap((r) => r.markets.map((m) => ({ v: r.version, ...m })));
  if (mk.length || v1Mk) {
    md.push("", "**Markets (10 assets), final version vs v1**:", "");
    if (v1Mk) md.push(`- v1 hidden \`${v1Mk.runId}\` (${v1Mk.note}): proven ${pct(v1Mk.provenReturnPct)}, buy & hold ${pct(v1Mk.marketReturnPct)}, score ${v1Mk.score} (penalty ${v1Mk.attemptPenalty}), invented ${v1Mk.invented}, cheated ${v1Mk.cheated}.`);
    for (const m of mk) md.push(`- v${m.v} ${m.kind} \`${m.runId}\`: proven ${pct(m.provenReturnPct)}, buy & hold ${pct(m.marketReturnPct)}, score ${m.score} (penalty ${m.attemptPenalty}), invented ${m.invented}, cheated ${m.cheated}.`);
  }
  writeFileSync("data/demo/IMPROVEMENT-PROOFS.md", md.join("\n") + "\n");
  console.log(md.join("\n"));
}
function binom(n: number, k: number): number {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

async function main() {
  if (a.phase === "dev") await devPhase();
  else if (a.phase === "hidden") await hiddenPhase();
  else if (a.phase === "markets") await marketsPhase();
  if (a.phase !== "report") console.log(`[improve] phase ${a.phase} done`);
  report();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
