/**
 * boat executor (owner: M4). ARCHITECTURE §16. One VM per run from BOAT_BASE_SNAPSHOT_ID; the VM's worker
 * (scripts/worker.ts) drives the run against our API in pull mode. Outbound traffic limited to APP_URL and
 * VERDA_BASE_URL (infra/boat). Fork = parallel branches. At most BOAT_MAX_PARALLEL_VMS VMs; stop at the end.
 * [TO VERIFY] boat REST base URL, auth header, fork/snapshot endpoints, native egress rules.
 */
import type { Executor } from "./index";

export const boatExecutor: Executor = {
  async startRun(_runId) {
    throw new Error("TODO(M4): create VM from snapshot, pass runId + worker token, start worker");
  },
  async forkRun(_handle, _n) {
    throw new Error("TODO(M4): boat fork");
  },
  async stop(_handle) {
    throw new Error("TODO(M4): stop VM");
  },
};
