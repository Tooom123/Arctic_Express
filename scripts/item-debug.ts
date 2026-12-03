/**
 * Debug one (item × step) of the demo agent with full tool-call logging (track HARNESS).
 *   npx tsx --env-file-if-exists=.env scripts/item-debug.ts --item NVDA --date 2025-09-09 --config v2 [--sandbox time]
 */
import { parseArgs } from "node:util";
import { runItem } from "../src/agents/demo/agent";
import { resolveSandbox, type Sandbox } from "../src/agents/demo/sandbox";
import { loadDemoConfig } from "../src/bench/orchestrator";
import { getBenchmarkSync } from "../src/bench/catalog";

const { values: a } = parseArgs({
  options: {
    item: { type: "string", default: "NVDA" },
    date: { type: "string", default: "2025-09-09" },
    config: { type: "string", default: "v2" },
    sandbox: { type: "string" },
    benchmark: { type: "string", default: "markets" },
  },
});

async function main() {
  const b = getBenchmarkSync(a.benchmark!)!;
  const item = b.universe.find((i) => i.id === a.item)!;
  const sb = await resolveSandbox(a.sandbox as Sandbox["name"] | undefined);
  const cfg = loadDemoConfig(a.config!);
  const t0 = Date.now();
  const r = await runItem(cfg, item, { runId: `debug_${Date.now()}`, simDate: a.date!, universe: b.universe.map((i) => i.id) }, sb, {
    seen: new Map(),
    onToolCall: (tc) => console.log(`  tool ${tc.tool} ${JSON.stringify(tc.args).slice(0, 140)} → ${tc.returnedUrls.length} urls, blocked ${tc.blockedFuture}, $${tc.cost.keenableUsd}`),
    onDecision: (d) => console.log(`  DECISION ${JSON.stringify(d).slice(0, 400)}`),
    onToolError: (m) => console.log(`  TOOL ERROR ${m}`),
  });
  console.log(`sandbox ${sb.name} · ${((Date.now() - t0) / 1000).toFixed(1)} s · llm calls ${r.llmCalls} · $${r.llmUsd.toFixed(5)} llm · $${r.keenableUsd.toFixed(4)} keenable · error ${r.error ?? "-"}`);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
