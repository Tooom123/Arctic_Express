/** Local executor (owner: track SHOW): runs bench/orchestrator.executeRun in-process. The safe default. */
import type { Executor } from "./index";

export const localExecutor: Executor = {
  async startRun(_runId) {
    throw new Error("TODO(SHOW): call executeRun(runId) in the background, return { handle: runId }");
  },
  async forkRun(_handle, _n) {
    throw new Error("TODO(SHOW): N in-process runs");
  },
  async stop(_handle) {},
};
