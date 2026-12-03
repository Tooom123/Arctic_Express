/**
 * Local executor (owner: track SHOW): runs bench/orchestrator.executeRun in-process. The safe default.
 *  - startRun: starts executeRun in the background and returns at once (never blocks the API request).
 *  - forkRun:  N new runs cloning the source request (new idempotency keys). They go through the MONEY run service
 *              (src/api/runs.startRun) so every branch is a paid run like any other; if the account cannot be found
 *              (CLI runs), they fall back to orchestrator.createRun + executeRun directly.
 *  - stop:     no-op (an in-process run ends on its own; the step timeout bounds it).
 */
import { randomBytes } from "node:crypto";
import type { Executor } from "./index";

export const localExecutor: Executor = {
  async startRun(runId) {
    const o = await import("@/bench/orchestrator");
    void o.executeRun(runId).catch((e) => console.error(`[exec:local] run ${runId} failed:`, (e as Error).message ?? e));
    return { handle: runId };
  },

  async forkRun(handle, n) {
    const o = await import("@/bench/orchestrator");
    const src = o.getRun(handle);
    if (!src) throw new Error(`unknown run ${handle}`);
    const handles: string[] = [];
    const tag = randomBytes(3).toString("hex");
    for (let i = 0; i < n; i++) {
      const req = { ...src.request, idempotencyKey: `${src.request.idempotencyKey}`.slice(0, 96) + `_fork${tag}_${i}` };
      const { getAccount } = await import("@/billing/accounts");
      const account = getAccount(src.accountId);
      if (account) {
        // Paid branch through the run service: reserves credits, then calls getExecutor().startRun (this file).
        const { startRun } = await import("@/api/runs");
        const r = await startRun(account, req);
        if (r.status !== 202) throw new Error(`fork ${i} refused: HTTP ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
        handles.push(r.runId);
      } else {
        const run = await o.createRun(src.accountId, req);
        void o.executeRun(run.id).catch((e) => console.error(`[exec:local] fork ${run.id} failed:`, (e as Error).message ?? e));
        handles.push(run.id);
      }
    }
    return { handles };
  },

  async stop(_handle) {},
};
