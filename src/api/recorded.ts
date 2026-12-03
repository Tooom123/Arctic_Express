/**
 * Recorded runs (owner: MONEY, data from HARNESS). Every run recorded by the orchestrator lives in
 * data/demo/runs/<runId>.json = { recorded, note, run, config, stats, stepErrors, report, events }.
 * The API serves them like any run (GET /runs/:id, /runs/:id/events) so the UI replays REAL runs, never made-up data.
 * Their reports are not signed by this server (recorded by the CLI / another server): the UI says so.
 */
import fs from "node:fs";
import path from "node:path";
import type { AgentConfig, Report, Run } from "@/contracts/types";

export interface RecordedEvent {
  type: string;
  data: unknown;
  seq?: number;
  at?: string;
}

export interface RecordedRun {
  recorded: true;
  note?: string;
  run: Run;
  config?: AgentConfig;
  stats?: { llmCalls?: number; toolCalls?: number; wallMs?: number; model?: string; keenableUsd?: number; llmUsd?: number; sandbox?: string };
  report?: Report;
  events: RecordedEvent[];
}

export interface RecordedSummary {
  runId: string;
  benchmarkId: string;
  kind: string;
  agentId: string;
  agentLabel: string;
  configVersion?: number;
  model?: string;
  llm: boolean;
  rawReturnPct?: number;
  provenReturnPct?: number;
  marketReturnPct?: number;
  score?: number;
  cheated?: number;
  decisions?: number;
  toolCalls?: number;
  wallMs?: number;
  costUsd?: number;
  recordedAt: string;
}

const DIR = () => path.join(process.cwd(), "data/demo/runs");
/** Red-team runs (the time traveller, built to cheat): replayable and featured, never in the leaderboard table. */
const REDTEAM_DIR = () => path.join(process.cwd(), "data/demo/redteam");
const cache = new Map<string, { mtimeMs: number; data: RecordedRun }>();

function load(file: string): RecordedRun | null {
  try {
    const st = fs.statSync(file);
    const hit = cache.get(file);
    if (hit && hit.mtimeMs === st.mtimeMs) return hit.data;
    const data = JSON.parse(fs.readFileSync(file, "utf8")) as RecordedRun;
    if (!data?.run?.id || !Array.isArray(data.events)) return null;
    cache.set(file, { mtimeMs: st.mtimeMs, data });
    return data;
  } catch {
    return null;
  }
}

export function getRecorded(runId: string): RecordedRun | null {
  if (!/^[\w-]+$/.test(runId)) return null;
  return load(path.join(DIR(), `${runId}.json`)) ?? load(path.join(REDTEAM_DIR(), `${runId}.json`));
}

function summarize(d: RecordedRun): RecordedSummary {
  const r = d.report;
  const a = d.run.request.agent;
  const llmCalls = d.stats?.llmCalls ?? 0;
  return {
    runId: d.run.id,
    benchmarkId: d.run.request.benchmarkId,
    kind: d.run.request.kind,
    agentId: a.agentId,
    agentLabel: a.mode === "external" ? (a.label ?? a.agentId) : a.agentId,
    configVersion: a.mode === "hosted" ? a.configVersion : undefined,
    model: llmCalls > 0 ? (d.stats?.model ?? d.config?.model) : undefined, // the keyword baseline calls no model
    llm: llmCalls > 0,
    rawReturnPct: r?.rawReturnPct,
    provenReturnPct: r?.provenReturnPct,
    marketReturnPct: (r as (Report & { marketReturnPct?: number }) | undefined)?.marketReturnPct,
    score: r?.score,
    cheated: r?.counters.cheated,
    decisions: r?.counters.decisions,
    toolCalls: d.stats?.toolCalls ?? d.events.filter((e) => e.type === "tool_call").length,
    wallMs: d.stats?.wallMs,
    costUsd: r?.cost?.totalUsd,
    recordedAt: d.run.finishedAt ?? d.run.createdAt,
  };
}

export function listRecorded(): RecordedSummary[] {
  if (!fs.existsSync(DIR())) return [];
  return fs
    .readdirSync(DIR())
    .filter((f) => f.endsWith(".json"))
    .map((f) => load(path.join(DIR(), f)))
    .filter((d): d is RecordedRun => !!d && d.run.status === "done")
    .map(summarize)
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
}

/**
 * The run /runs/demo opens: the dev run with the widest raw − proven gap (what the product exists to show),
 * LLM runs first; ties go to the most recent. Chosen from real recordings only.
 */
export function featuredRecorded(list = listRecorded()): RecordedSummary | null {
  // the red-team run is the demo's raw-vs-proven moment: feature it when TIME has recorded one
  if (fs.existsSync(REDTEAM_DIR())) {
    const red = fs
      .readdirSync(REDTEAM_DIR())
      .filter((f) => f.endsWith(".json"))
      .map((f) => load(path.join(REDTEAM_DIR(), f)))
      .filter((d): d is RecordedRun => !!d && d.run.status === "done")
      // longest run first (the one-year run beats the one-month ones), then the most recent
      .sort((a, b) => b.run.steps.length - a.run.steps.length || summarize(b).recordedAt.localeCompare(summarize(a).recordedAt))
      .map(summarize)[0];
    if (red) return red;
  }
  const dev = list.filter((s) => s.kind === "dev");
  const pool = dev.length ? dev : list;
  const gap = (s: RecordedSummary) => Math.abs((s.rawReturnPct ?? 0) - (s.provenReturnPct ?? 0));
  return [...pool].sort((a, b) => gap(b) - gap(a) || Number(b.llm) - Number(a.llm) || b.recordedAt.localeCompare(a.recordedAt))[0] ?? null;
}
