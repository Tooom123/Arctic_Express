/**
 * TIME: turn a finished run's persisted state (data/runs/<runId>.json) into a replayable recorded run
 * (data/demo/runs/<runId>.json, same format as orchestrator.recordRun). Used for runs driven by an external
 * agent through the HTTP API, whose in-memory event history is gone once the server stops.
 * Every event is rebuilt from recorded data (tool calls, decisions, proof checks, report): nothing is invented.
 * Usage: tsx scripts/record-from-state.ts <runId> [--red-team]   (--red-team → data/demo/redteam/, tagged, off leaderboards)
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Decision, ProofCheck, Report, Run, ToolCall } from "../src/contracts/types";
import { config } from "../src/lib/config";

const runId = process.argv[2];
if (!runId) throw new Error("usage: tsx scripts/record-from-state.ts <runId>");
const state = JSON.parse(readFileSync(join(config.HARNESS_RUNS_DIR, runId + ".json"), "utf8")) as {
  run: Run;
  config?: unknown;
  decisions: Decision[];
  checks: ProofCheck[];
  toolCalls: ToolCall[];
  stepErrors: { simDate: string; error: string }[];
  stats?: Record<string, unknown>;
  report?: Report;
};
if (!state.report) throw new Error("run has no report: not finished");

type Ev = { type: string; data: unknown; at: string };
const events: Ev[] = [];
const iso = (t: number) => new Date(t).toISOString();
const t0 = Date.parse(state.run.createdAt ?? state.toolCalls[0]?.at ?? state.decisions[0]?.at ?? new Date().toISOString());
events.push({ type: "status", data: { status: "reserved", currentStep: 0, simDate: state.run.steps[0] }, at: iso(t0) });
state.run.steps.forEach((D, i) => {
  const calls = state.toolCalls.filter((c) => c.simDate === D);
  const decisions = state.decisions.filter((d) => d.simDate === D);
  const start = Math.min(...[...calls, ...decisions].map((x) => Date.parse(x.at)).filter(Number.isFinite), t0 + i);
  events.push({ type: "status", data: { status: "running", currentStep: i, simDate: D }, at: iso(start) });
  const step: Ev[] = [
    ...calls.map((c) => ({ type: "tool_call", data: c, at: c.at })),
    ...decisions.flatMap((d) => [
      { type: "decision", data: d, at: d.at },
      ...state.checks.filter((c) => c.decisionId === d.id).map((c) => ({ type: "proof_check", data: c, at: iso(Date.parse(d.at) + 1) })),
    ]),
    ...state.stepErrors.filter((e) => e.simDate === D).map((e) => ({ type: "step_error", data: e, at: iso(start) })),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  events.push(...step);
  const last = step.length ? step[step.length - 1]!.at : iso(start);
  const point = state.report!.equity.find((p) => p.simDate === D);
  if (point) events.push({ type: "equity", data: point, at: last });
});
const end = events[events.length - 1]!.at;
events.push({ type: "status", data: { status: "scoring", currentStep: state.run.steps.length, simDate: state.run.steps.at(-1) }, at: end });
const tail = state.report.equity.at(-1);
if (tail && !state.run.steps.includes(tail.simDate)) events.push({ type: "equity", data: tail, at: end });
events.push({ type: "report", data: state.report, at: end });
events.push({ type: "status", data: { status: "done", currentStep: state.run.steps.length, simDate: state.run.steps.at(-1) }, at: end });

const redTeam = process.argv.includes("--red-team");
const dir = redTeam ? "data/demo/redteam" : "data/demo/runs";
const out = join(dir, runId + ".json");
mkdirSync(dir, { recursive: true });
writeFileSync(
  out,
  JSON.stringify(
    {
      recorded: true,
      ...(redTeam
        ? { redTeam: true, purpose: "Red-team agent built by the Creemable.ai team to cheat on purpose (not a customer agent, excluded from leaderboards)." }
        : {}),
      note: "Recorded real run (Creemable.ai). Events rebuilt by scripts/record-from-state.ts from the persisted run state; every number comes from this run.",
      run: state.run,
      config: state.config ?? null,
      stats: state.stats ?? {},
      stepErrors: state.stepErrors,
      report: state.report,
      events: events.map((e, i) => ({ type: e.type, data: e.data, runId, seq: i + 1, at: e.at })),
    },
    null,
    1,
  ),
);
console.log(`${out}: ${events.length} events, raw ${state.report.rawReturnPct}% proven ${state.report.provenReturnPct}% cheated ${state.report.counters.cheated}`);
