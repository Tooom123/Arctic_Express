/**
 * Run and autopilot event bus (owner: MONEY). The orchestrator (HARNESS), the sandbox (TIME) and the autopilot
 * PUBLISH here; the SSE routes and the run store SUBSCRIBE. In-process (one Next.js server), with a replay buffer
 * so a client that connects late still sees the whole run.
 *
 * HARNESS / TIME: emit on src/bench/events.ts (`emit(runId, …)`): the run service bridges it here (bridgeHarnessEvents
 * in src/api/runs.ts). Calling `publishRunEvent` directly also works. The API persists the run status and the
 * report from these events, then settles credits and signs the report.
 */
import { EventEmitter } from "node:events";
import type { AutopilotIteration, AutopilotSession, Decision, EquityPoint, ProofCheck, Report, RunStatus, ToolCall } from "@/contracts/types";

export type RunEvent =
  | { type: "tool_call"; data: ToolCall }
  | { type: "decision"; data: Decision }
  | { type: "proof_check"; data: ProofCheck }
  | { type: "equity"; data: EquityPoint }
  | { type: "status"; data: { status: RunStatus; currentStep: number; simDate?: string; error?: string; sample?: boolean } }
  | { type: "step_error"; data: { simDate: string; itemId?: string; error: string } }
  | { type: "billing"; data: { reserved: number; charged?: number; refunded?: number; balance?: number } }
  | { type: "report"; data: Report };

export type AutopilotEvent =
  | { type: "iteration"; data: AutopilotIteration }
  | { type: "status"; data: Pick<AutopilotSession, "status"> & { message?: string } }
  | { type: "session"; data: AutopilotSession };

interface Channel<E> {
  history: E[];
  done: boolean;
}

// Distinct global key: src/bench/events.ts (HARNESS) owns globalThis.__hindsightBus with another shape.
const g = globalThis as unknown as { __hindsightApiBus?: { emitter: EventEmitter; channels: Map<string, Channel<unknown>> } };
const bus = (g.__hindsightApiBus ??= { emitter: new EventEmitter().setMaxListeners(0), channels: new Map() });

function channel<E>(key: string): Channel<E> {
  let c = bus.channels.get(key) as Channel<E> | undefined;
  if (!c) {
    c = { history: [], done: false };
    bus.channels.set(key, c as Channel<unknown>);
  }
  return c;
}

/** A finished stream's history stays in memory for 30 min (late viewers), then the routes replay from SQLite. */
const KEEP_FINISHED_MS = 30 * 60_000;
function forgetLater(key: string) {
  const t = setTimeout(() => {
    const c = bus.channels.get(key);
    if (c?.done) bus.channels.delete(key);
  }, KEEP_FINISHED_MS);
  (t as { unref?: () => void }).unref?.();
}

function publish<E>(key: string, e: E, final = false) {
  const c = channel<E>(key);
  c.history.push(e);
  if (final) c.done = true;
  bus.emitter.emit(key, e);
  if (final) {
    bus.emitter.emit(`${key}:end`);
    forgetLater(key);
  }
}

/** Replays the history then streams live events. Returns an unsubscribe function. */
function subscribe<E>(key: string, onEvent: (e: E) => void, onEnd: () => void): () => void {
  const c = channel<E>(key);
  for (const e of c.history) onEvent(e);
  if (c.done) {
    onEnd();
    return () => {};
  }
  const h = (e: E) => onEvent(e);
  const end = () => onEnd();
  bus.emitter.on(key, h);
  bus.emitter.once(`${key}:end`, end);
  return () => {
    bus.emitter.off(key, h);
    bus.emitter.off(`${key}:end`, end);
  };
}

export function publishRunEvent(runId: string, e: RunEvent) {
  // The run service (src/api/runs.ts) ends the stream with endRunStream() once billing is settled and the
  // certificate is signed; a "report" event may come twice (orchestrator, then the final signed one).
  publish(`run:${runId}`, e, false);
}

/** Marks the run stream finished (after the report or a failure). */
export function endRunStream(runId: string) {
  const c = channel(`run:${runId}`);
  if (!c.done) {
    c.done = true;
    bus.emitter.emit(`run:${runId}:end`);
    forgetLater(`run:${runId}`);
  }
}

export function subscribeRun(runId: string, onEvent: (e: RunEvent) => void, onEnd: () => void) {
  return subscribe<RunEvent>(`run:${runId}`, onEvent, onEnd);
}

export function runHistory(runId: string): RunEvent[] {
  return channel<RunEvent>(`run:${runId}`).history;
}

export function publishAutopilotEvent(sessionId: string, e: AutopilotEvent, final = false) {
  publish(`autopilot:${sessionId}`, e, final);
}

export function subscribeAutopilot(sessionId: string, onEvent: (e: AutopilotEvent) => void, onEnd: () => void) {
  return subscribe<AutopilotEvent>(`autopilot:${sessionId}`, onEvent, onEnd);
}

/** Server-Sent Events response from a subscribe function. Heartbeat every 15 s. */
export function sseResponse<E extends { type: string; data: unknown }>(
  sub: (onEvent: (e: E) => void, onEnd: () => void) => () => void,
): Response {
  const enc = new TextEncoder();
  let unsub = () => {};
  let hb: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        if (hb) clearInterval(hb);
        unsub();
        try {
          controller.close();
        } catch {}
      };
      const send = (e: E) => {
        if (closed) return;
        controller.enqueue(enc.encode(`event: ${e.type}\ndata: ${JSON.stringify({ type: e.type, ...((e.data as object) ?? {}), data: e.data })}\n\n`));
      };
      hb = setInterval(() => !closed && controller.enqueue(enc.encode(`: ping\n\n`)), 15000);
      unsub = sub(send, () => {
        if (!closed) controller.enqueue(enc.encode(`event: end\ndata: {}\n\n`));
        close();
      });
    },
    cancel() {
      if (hb) clearInterval(hb);
      unsub();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
  });
}
