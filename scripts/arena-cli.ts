/**
 * Verda model arena from the command line (track HARNESS). ARCHITECTURE §16.4.
 *   npm run arena -- --benchmark markets --config v2 [--kind dev] [--models glm-5-4,kimi-k3-1-pro]
 * Runs the same config on the Verda models in parallel (in-process, no billing), prints the ranked table as
 * Markdown and writes data/demo/arena/<timestamp>.json + .md (the table pasted into docs/VERDA.md).
 */
import { parseArgs } from "node:util";
import { mkdirSync, writeFileSync } from "node:fs";
import type { AgentConfig } from "../src/contracts/types";
import { loadDemoConfig, recordRun, getRunState } from "../src/bench/orchestrator";
import { ARENA_MODELS, arenaMarkdown, runArenaLocal } from "../src/bench/arena";

const { values: a } = parseArgs({
  options: {
    benchmark: { type: "string", default: "markets" },
    config: { type: "string", default: "v2" },
    kind: { type: "string", default: "dev" },
    models: { type: "string" },
    "step-par": { type: "string", default: "4" },
  },
});

async function main() {
  const base = loadDemoConfig(a.config!);
  const models = (a.models ? a.models.split(",") : ARENA_MODELS) as AgentConfig["model"][];
  const t0 = Date.now();
  console.log(`[arena] ${a.benchmark} ${a.kind}, config ${base.agentId} v${base.version}, models ${models.join(", ")}`);
  const rows = await runArenaLocal(base, a.benchmark!, a.kind as "dev" | "holdout", models, { stepParallelism: Number(a["step-par"]) });
  for (const r of rows) {
    const s = getRunState(r.runId);
    if (s?.report) recordRun(s);
  }
  const title = `Verda model arena — benchmark ${a.benchmark} (${a.kind}), config demo v${base.version}, ${new Date().toISOString().slice(0, 16)}Z, total wall ${((Date.now() - t0) / 1000).toFixed(1)} s`;
  const md = arenaMarkdown(rows, title);
  console.log("\n" + md + "\n");
  mkdirSync("data/demo/arena", { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  writeFileSync(`data/demo/arena/${stamp}.json`, JSON.stringify({ benchmark: a.benchmark, kind: a.kind, config: base, rows }, null, 1));
  writeFileSync(`data/demo/arena/${stamp}.md`, md + "\n");
  console.log(`[arena] wrote data/demo/arena/${stamp}.{json,md}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
