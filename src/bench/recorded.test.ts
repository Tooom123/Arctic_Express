/**
 * Every recorded run in data/demo/runs must follow from its own events: the report is rebuilt from the recorded
 * decisions, proof verdicts and tool calls with the scoring engine and must be identical, and the certificate's
 * summary hash must match the report (no number edited by hand). Same check as `npm run demo:replay`.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Decision, ProofCheck, Report, Run, RunEvent, ToolCall } from "@/contracts/types";
import { hashSummary, summaryOf } from "@/billing/certificate";
import { getBenchmarkSync, getPrices } from "./catalog";
import { scoreRun } from "./score";

// agent runs and TIME's red-team runs (the ones shown on stage)
const DIRS = ["data/demo/runs", "data/demo/redteam"].map((d) => join(process.cwd(), d));
const files = DIRS.flatMap((d) => (existsSync(d) ? readdirSync(d).filter((f) => f.endsWith(".json")).map((f) => join(d, f)) : []));

describe("recorded runs re-derive from their events", () => {
  it.each(files)("%s", (f) => {
    const r = JSON.parse(readFileSync(f, "utf8")) as { run: Run; report: Report; events: RunEvent[] };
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
      devRunsInLineage: r.report.kind === "holdout" ? r.report.attemptPenalty / 2 + 1 : 1,
    });
    expect({ raw: sc.rawReturnPct, proven: sc.provenReturnPct, score: sc.score, counters: sc.counters }).toEqual({
      raw: r.report.rawReturnPct,
      proven: r.report.provenReturnPct,
      score: r.report.score,
      counters: r.report.counters,
    });
    if (r.report.certificate?.summaryHash) expect(hashSummary(summaryOf(r.report))).toBe(r.report.certificate.summaryHash);
  });
});
