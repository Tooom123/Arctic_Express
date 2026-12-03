"use client";
/** Recorded runs (GET /api/v1/demo/runs) and the picks the screens need: best honest run, red-team run (owner: SHOW). */
import { useEffect, useState } from "react";
import { getDemoRuns, type RecordedSummary } from "./api";
import { isRedTeam } from "./format";

export interface DemoRuns {
  featured: string | null;
  runs: RecordedSummary[];
}

export function useDemoRuns(): DemoRuns | null {
  const [data, setData] = useState<DemoRuns | null>(null);
  useEffect(() => {
    void getDemoRuns().then((r) => setData(r.ok ? r.data : { featured: null, runs: [] }));
  }, []);
  return data;
}

/** The honest run that shows the most: dev period, most decisions, then best score. */
export function bestHonest(runs: RecordedSummary[], benchmarkId?: string): RecordedSummary | undefined {
  return runs
    .filter((r) => !isRedTeam(r.agentId) && r.kind === "dev" && (!benchmarkId || r.benchmarkId === benchmarkId))
    .sort((a, b) => (b.decisions ?? 0) - (a.decisions ?? 0) || (b.score ?? 0) - (a.score ?? 0))[0];
}

export function redTeamRun(runs: RecordedSummary[], benchmarkId?: string): RecordedSummary | undefined {
  return runs
    .filter((r) => isRedTeam(r.agentId) && (!benchmarkId || r.benchmarkId === benchmarkId))
    .sort((a, b) => (b.decisions ?? 0) - (a.decisions ?? 0))[0];
}
