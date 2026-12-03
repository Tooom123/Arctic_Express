/**
 * Track SOURCES: runs scripts/build-trend-sources.ts unchanged, inside the cost meter (src/lib/cache/cost), and writes
 * the measured Keenable + Verda cost to <out-dir>/cost.json. Same arguments as the builder:
 *   npx tsx --env-file-if-exists=.env scripts/sources-build.ts --rpm 10 --year 2023 --candidates <file> --out-dir <shard>
 */
import { writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { measureCost } from "../src/lib/cache/cost";

const outDir = process.argv[process.argv.indexOf("--out-dir") + 1]!;
const started = Date.now();
// the builder runs main() only when it is the entry point
process.argv[1] = process.argv[1]!.replace(/sources-build\.ts$/, "build-trend-sources.ts");
let done: () => void = () => {};
const finished = new Promise<void>((r) => (done = r));
const origLog = console.log;
console.log = (...xs: unknown[]) => {
  origLog(...xs);
  if (typeof xs[0] === "string" && xs[0].startsWith("trend-sources:")) done(); // the builder's final line
};

async function run() {
  const { cost } = await measureCost(async () => {
    await import("./build-trend-sources");
    await finished;
  });
  if (existsSync(join(outDir, "trends.json")))
    writeFileSync(
      join(outDir, "cost.json"),
      JSON.stringify({ ...cost, seconds: Math.round((Date.now() - started) / 1000), meter: "src/lib/cache/cost measureCost (Keenable usage.cost + Verda token prices)" }, null, 1) + "\n",
    );
  origLog(`cost: $${cost.totalUsd.toFixed(4)} (keenable $${cost.keenableUsd.toFixed(4)}, verda $${cost.llmUsd.toFixed(4)})`);
}
void run();
