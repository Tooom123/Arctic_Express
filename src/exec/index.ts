/**
 * Executor (owner: track SHOW). Where a run executes. ARCHITECTURE §16.2.
 * EXECUTOR=local (default, always works) | boat (one isolated VM per run, forks for parallel branches).
 */
import { config } from "@/lib/config";
import { localExecutor } from "./local";
import { boatExecutor } from "./boat";

export interface Executor {
  startRun(runId: string): Promise<{ handle: string }>;
  forkRun(handle: string, n: number): Promise<{ handles: string[] }>;
  stop(handle: string): Promise<void>;
}

export function getExecutor(): Executor {
  return config.EXECUTOR === "boat" ? boatExecutor : localExecutor;
}
