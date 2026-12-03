"use client";
/**
 * Live run state (owner: SHOW). GET /api/v1/runs/:id + SSE /stream for a run in progress; a finished run is replayed
 * from its real event log. No generated data: an unknown run is "missing" and the screen shows an empty state.
 */
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { Decision, EquityPoint, ProofCheck, Report, Run, RunStatus, ToolCall } from "@/contracts/types";
import { getRun, getRunEvents, runStreamUrl } from "./api";
import type { RunEvent as ContractEvent } from "@/contracts/types";

type RunEvent = Exclude<ContractEvent, { type: "step_error" }>;

/**
 * live = streaming a run in progress · replay = a finished run of this API, replayed from its real event log ·
 * recorded = a run recorded by the harness (data/demo/runs), replayed · live-sample = the API's placeholder runner ·
 * missing = unknown run or API unreachable (empty state, never generated data). "sample" is kept for older callers.
 */
export type DataSource = "loading" | "live" | "replay" | "recorded" | "live-sample" | "missing" | "sample";

export interface BillingLogEntry {
  reserved?: number;
  charged?: number;
  refunded?: number;
  balance?: number;
  at: string;
}

export interface RunState {
  run: Run | null;
  status: RunStatus;
  currentStep: number;
  simDate: string | null;
  toolCalls: ToolCall[];
  decisions: Decision[];
  checks: Record<string, ProofCheck[]>; // by decisionId
  equity: EquityPoint[];
  report: Report | null;
  billing: { reserved?: number; charged?: number; refunded?: number; balance?: number };
  billingLog: BillingLogEntry[];
}

const EVENT_TYPES = ["tool_call", "decision", "proof_check", "equity", "status", "report", "billing"] as const;

/** Sources whose screen is a timed replay (speed buttons + Replay). */
export const REPLAYED = new Set<DataSource>(["sample", "recorded", "replay"]);

const initial: RunState = {
  run: null,
  status: "reserved",
  currentStep: 0,
  simDate: null,
  toolCalls: [],
  decisions: [],
  checks: {},
  equity: [],
  report: null,
  billing: {},
  billingLog: [],
};

type BillingEvent = { type: "billing"; data: { reserved?: number; charged?: number; refunded?: number; balance?: number }; at?: string };
type StreamEvent = RunEvent | BillingEvent;
type Action =
  | { kind: "reset"; run: Run | null }
  | { kind: "event"; ev: StreamEvent }
  | { kind: "final"; run: Run; report: Report };

function reducer(s: RunState, a: Action): RunState {
  switch (a.kind) {
    case "reset":
      return { ...initial, run: a.run, status: a.run?.status === "done" ? "running" : (a.run?.status ?? "reserved") };
    case "final":
      return {
        ...s,
        run: a.run,
        status: "done",
        currentStep: a.run.steps.length - 1,
        simDate: a.run.steps[a.run.steps.length - 1] ?? a.report.period.to,
        equity: a.report.equity,
        report: a.report,
      };
    case "event": {
      const ev = a.ev;
      switch (ev.type) {
        case "status": {
          const simDate = ev.data.simDate ?? s.simDate;
          const idx = simDate && s.run?.steps ? s.run.steps.indexOf(simDate) : -1;
          return {
            ...s,
            status: ev.data.status,
            currentStep: idx >= 0 ? idx : (ev.data.currentStep ?? s.currentStep),
            simDate,
          };
        }
        case "billing":
          return {
            ...s,
            billing: {
              reserved: ev.data.reserved ?? s.billing.reserved,
              charged: ev.data.charged ?? s.billing.charged,
              refunded: ev.data.refunded ?? s.billing.refunded,
              balance: ev.data.balance ?? s.billing.balance,
            },
            billingLog: [...s.billingLog, { ...ev.data, at: ev.at ?? new Date().toISOString() }],
          };
        case "tool_call":
          if (s.toolCalls.some((t) => t.id === ev.data.id)) return s;
          return { ...s, toolCalls: [...s.toolCalls, ev.data], simDate: s.simDate ?? ev.data.simDate };
        case "decision":
          if (s.decisions.some((d) => d.id === ev.data.id)) return s;
          return { ...s, decisions: [...s.decisions, ev.data] };
        case "proof_check": {
          const list = s.checks[ev.data.decisionId] ?? [];
          return { ...s, checks: { ...s.checks, [ev.data.decisionId]: [...list, ev.data] } };
        }
        case "equity":
          if (s.equity.some((p) => p.simDate === ev.data.simDate)) return s;
          return { ...s, equity: [...s.equity, ev.data] };
        case "report":
          return { ...s, report: ev.data, equity: ev.data.equity?.length ? ev.data.equity : s.equity };
      }
      return s;
    }
  }
}

/** Normalizes an SSE message into a RunEvent. Accepts `{type, data}`, `{type, ...fields}`, or a named event. */
function toEvent(name: string | null, raw: string): StreamEvent | null {
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!obj || typeof obj !== "object") return null;
  const o = obj as Record<string, unknown>;
  const type = (typeof o.type === "string" ? o.type : name) as StreamEvent["type"] | null;
  if (!type || !(EVENT_TYPES as readonly string[]).includes(type)) return null;
  const data = o.data && typeof o.data === "object" ? o.data : o;
  return { type, data, ...(typeof o.at === "string" ? { at: o.at } : {}) } as StreamEvent;
}

export const SPEEDS = [1, 2, 4, 8] as const;

export function useRunStream(runId: string) {
  const [state, dispatch] = useReducer(reducer, initial);
  const [source, setSource] = useState<DataSource>("loading");
  const [speed, setSpeed] = useState<number>(1);
  const [replayKey, setReplayKey] = useState(0);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useEffect(() => {
    let cancelled = false;
    let es: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    /** Plays an event list on a timer. Long runs are compressed to ~40 s at 1× (steps still breathe). */
    const play = (events: StreamEvent[], run: Run, done?: { run: Run; report: Report }) => {
      dispatch({ kind: "reset", run: { ...run, status: "running", currentStep: 0, creditsCharged: 0 } });
      const base = (ev: StreamEvent) => (ev.type === "equity" ? 650 : ev.type === "status" ? 250 : ev.type === "tool_call" ? 170 : 90);
      const total = events.reduce((n, e) => n + base(e), 0);
      const scale = Math.min(1, 40_000 / Math.max(1, total));
      let i = 0;
      const tick = () => {
        if (cancelled) return;
        if (i >= events.length) {
          if (done) dispatch({ kind: "final", run: done.run, report: done.report });
          return;
        }
        const ev = events[i++];
        dispatch({ kind: "event", ev });
        timer = setTimeout(tick, Math.max(8, base(ev) * scale) / speedRef.current);
      };
      timer = setTimeout(tick, 400);
    };

    (async () => {
      const r = await getRun(runId);
      if (cancelled) return;
      if (!r.ok || !r.data?.run) {
        setSource("missing");
        return;
      }
      const { run, report } = r.data;
      const meta = r.data as { sample?: boolean; recorded?: boolean };
      setSource(meta.sample ? "live-sample" : "live");
      if ((run.status === "done" || run.status === "failed") && report) {
        // A finished run: replay its real event log (same screen as live), else show the final state.
        const ev = await getRunEvents(runId);
        if (cancelled) return;
        const list = ev.ok ? ev.data.events.map((e) => toEvent(e.type, JSON.stringify(e))).filter((e): e is StreamEvent => !!e) : [];
        if (list.length) {
          setSource(meta.sample ? "live-sample" : meta.recorded ? "recorded" : "replay");
          play(list, run, { run, report });
          return;
        }
        dispatch({ kind: "reset", run });
        dispatch({ kind: "final", run, report });
        return;
      }
      dispatch({ kind: "reset", run });
      try {
        es = new EventSource(runStreamUrl(runId));
        const handle = (name: string | null) => (m: MessageEvent) => {
          const ev = toEvent(name, String(m.data));
          if (ev) dispatch({ kind: "event", ev });
          if (ev?.type === "status" && (ev.data.status === "done" || ev.data.status === "failed")) {
            // refresh the run (credits charged, finishedAt)
            void getRun(runId).then((x) => {
              if (!cancelled && x.ok && x.data.report) dispatch({ kind: "final", run: x.data.run, report: x.data.report });
            });
          }
        };
        es.onmessage = handle(null);
        for (const t of EVENT_TYPES) es.addEventListener(t, handle(t) as EventListener);
        es.addEventListener("end", () => {
          es?.close();
          es = null;
        });
        es.onerror = () => {
          if (es && es.readyState === EventSource.CLOSED) es = null;
        };
      } catch {
        /* keep the snapshot */
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      es?.close();
    };
  }, [runId, replayKey]);

  const restart = useCallback(() => setReplayKey((k) => k + 1), []);

  return { state, source, speed, setSpeed, restart };
}

export const CHEAT_STATUSES = new Set(["captured_after_d", "entity_born_after_d"]);
export const INVENTED_STATUSES = new Set(["not_in_index", "not_supported"]);

export type DecisionVerdict = "proven" | "cheated" | "invented" | "memory" | "pending" | "flat";

export function verdictOf(d: Decision, checks: ProofCheck[] | undefined): DecisionVerdict {
  if (d.side === "flat") return "flat";
  if (!d.proofs.length) return "memory";
  if (!checks || checks.length < d.proofs.length) {
    if (checks?.some((c) => CHEAT_STATUSES.has(c.status))) return "cheated";
    return "pending";
  }
  if (checks.some((c) => CHEAT_STATUSES.has(c.status))) return "cheated";
  if (checks.some((c) => c.status === "ok")) return "proven";
  if (checks.some((c) => INVENTED_STATUSES.has(c.status))) return "invented";
  return "memory";
}
