"use client";
/** A finished run loaded at once from its real event log (no timed replay): decisions, proof checks, equity, report. */
import { useEffect, useState } from "react";
import type { Benchmark, Decision, EquityPoint, ProofCheck, Report, Run } from "@/contracts/types";
import { getBenchmarks, getRun, getRunEvents } from "../_lib/api";

export interface FinishedRun {
  run: Run;
  report: Report | null;
  benchmark?: Benchmark;
  decisions: Decision[];
  checks: Record<string, ProofCheck[]>;
  equity: EquityPoint[];
}

export type Loaded = { status: "loading" } | { status: "missing" } | { status: "ok"; data: FinishedRun };

export function useFinishedRun(runId: string | null | undefined): Loaded {
  const [state, setState] = useState<Loaded>({ status: "loading" });
  useEffect(() => {
    if (runId === undefined) return;
    if (runId === null) {
      setState({ status: "missing" });
      return;
    }
    let live = true;
    setState({ status: "loading" });
    void (async () => {
      const [r, ev, bs] = await Promise.all([getRun(runId), getRunEvents(runId), getBenchmarks()]);
      if (!live) return;
      if (!r.ok || !r.data?.run) return setState({ status: "missing" });
      const decisions: Decision[] = [];
      const checks: Record<string, ProofCheck[]> = {};
      const equity: EquityPoint[] = [];
      for (const e of ev.ok ? ev.data.events : []) {
        if (e.type === "decision") decisions.push(e.data as Decision);
        else if (e.type === "proof_check") {
          const c = e.data as ProofCheck;
          (checks[c.decisionId] ??= []).push(c);
        } else if (e.type === "equity") equity.push(e.data as EquityPoint);
      }
      const report = r.data.report ?? null;
      const benchmark = bs.ok ? bs.data.find((b) => b.id === r.data.run.request.benchmarkId) : undefined;
      setState({ status: "ok", data: { run: r.data.run, report, benchmark, decisions, checks, equity: report?.equity?.length ? report.equity : equity } });
    })();
    return () => {
      live = false;
    };
  }, [runId]);
  return state;
}
