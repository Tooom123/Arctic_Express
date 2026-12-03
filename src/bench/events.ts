/**
 * Run event bus (owner: track HARNESS). Every ToolCall, Decision, ProofCheck, EquityPoint, status change and
 * failed step of a run goes through `emit`, gets a per-run `seq` and is kept in a per-run history so a late SSE
 * subscriber (or a reconnect with Last-Event-ID) can replay what it missed.
 *
 *   const off = onEvent(runId, (ev) => res.write(`id: ${ev.seq}\nevent: ${ev.type}\ndata: ${JSON.stringify(ev.data)}\n\n`));
 *   history(runId, lastSeq)  // events with seq > lastSeq
 *
 * In-process only (one Node process serves the API and runs the orchestrator). Uses globalThis so Next.js dev
 * hot reloads and route bundles share the same bus.
 */
import type { RunEvent } from "@/contracts/types";

export type EmittedEvent = RunEvent & { runId: string; seq: number; at: string };
export type RunEventListener = (ev: EmittedEvent) => void;

/** Distributive Omit so each union member keeps its `type` / `data` pairing. */
export type RunEventInput = RunEvent extends infer E ? (E extends RunEvent ? Omit<E, "runId" | "seq" | "at"> : never) : never;

interface Bus {
  listeners: Map<string, Set<RunEventListener>>; // runId or "*" (every run)
  history: Map<string, EmittedEvent[]>;
  seq: Map<string, number>;
}

const g = globalThis as unknown as { __hindsightHarnessBus?: Bus };
const bus: Bus = (g.__hindsightHarnessBus ??= { listeners: new Map(), history: new Map(), seq: new Map() });

const MAX_HISTORY = 20_000;

export function emit(runId: string, ev: RunEventInput): EmittedEvent {
  const seq = (bus.seq.get(runId) ?? 0) + 1;
  bus.seq.set(runId, seq);
  const full = { ...(ev as object), runId, seq, at: new Date().toISOString() } as EmittedEvent;
  let h = bus.history.get(runId);
  if (!h) bus.history.set(runId, (h = []));
  if (h.length < MAX_HISTORY) h.push(full);
  for (const key of [runId, "*"]) {
    for (const l of bus.listeners.get(key) ?? []) {
      try {
        l(full);
      } catch (e) {
        console.error(`[events] listener failed for ${runId}:`, e);
      }
    }
  }
  return full;
}

/** Subscribe to one run ("*" = every run). Returns the unsubscribe function. */
export function onEvent(runId: string, listener: RunEventListener): () => void {
  let s = bus.listeners.get(runId);
  if (!s) bus.listeners.set(runId, (s = new Set()));
  s.add(listener);
  return () => {
    s!.delete(listener);
  };
}

/** Events already emitted for a run, optionally only those after `afterSeq` (SSE Last-Event-ID). */
export function history(runId: string, afterSeq = 0): EmittedEvent[] {
  return (bus.history.get(runId) ?? []).filter((e) => e.seq > afterSeq);
}

/** Restore a run's history (resume after a crash, replay of a recorded run). */
export function seedHistory(runId: string, events: EmittedEvent[]): void {
  bus.history.set(runId, [...events]);
  bus.seq.set(runId, events.reduce((m, e) => Math.max(m, e.seq), 0));
}

export function clearRun(runId: string): void {
  bus.history.delete(runId);
  bus.seq.delete(runId);
  bus.listeners.delete(runId);
}
