/** TIME debug: diagnosis of a recorded run. Usage: tsx scripts/diagnose-run.ts [runId] [benchmarkId]; default = latest run. */
import type { Decision, Run } from "../src/contracts/types";
import { diagnoseRun } from "../src/bench/diagnose";
import { runRecords } from "../src/sandbox/store";
import { database } from "../src/lib/cache";
import { measureCost } from "../src/lib/cache/cost";

const latest = database().prepare("SELECT json_extract(payload,'$.runId') AS r FROM decisions ORDER BY rowid DESC LIMIT 1").get() as { r: string };
const runId = process.argv[2] ?? latest.r;
const benchmarkId = process.argv[3] ?? "mini";
const decisions = runRecords<Decision>("decisions", runId);
if (!decisions.length) throw new Error("no decisions for " + runId);
const steps = [...new Set(decisions.map((d) => d.simDate))].sort();
const t = Date.now();
const { value: r, cost } = await measureCost(() => diagnoseRun({ id: runId, request: { kind: "dev", benchmarkId }, steps } as unknown as Run));
console.log(runId);
for (const e of r.entries) console.log(e.simDate, e.itemId.padEnd(8), e.kind.padEnd(20), e.evidenceUrl ?? "", "\n   ", e.evidenceNote ?? "");
console.log(
  `examined ${r.examined}, diagnosed ${r.entries.length}, unexplained ${r.unexplained}, failed ${r.failed.length}, $${cost.totalUsd.toFixed(4)}, ${((Date.now() - t) / 1000).toFixed(1)} s`,
);
r.failed.forEach((f) => console.log("  failed", f.error));
