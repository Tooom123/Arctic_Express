/**
 * Run orchestrator (owner: track HARNESS). ARCHITECTURE §6. Steps from period.from to period.to every stepDays;
 * hosted agent → agents/demo.runStep; external agent → wait for next_step / tools / end_step (120 s per step).
 * Then scoring: proofs (sandbox/proofs) → score → diagnosis + recommendations (dev runs only).
 */
import type { Run, RunRequest } from "@/contracts/types";

export { onEvent, history, emit, type EmittedEvent, type RunEventListener } from "./events";

export async function createRun(_accountId: string, _req: RunRequest): Promise<Run> {
  throw new Error("TODO(HARNESS)");
}

export async function executeRun(_runId: string): Promise<void> {
  throw new Error("TODO(HARNESS)");
}
