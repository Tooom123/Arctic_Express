/**
 * boat executor (owner: track SHOW). ARCHITECTURE §16. One VM per run from BOAT_BASE_SNAPSHOT_ID; the VM's worker
 * (scripts/worker.ts) drives the run against our API in pull mode. Outbound traffic limited to APP_URL and
 * VERDA_BASE_URL (infra/boat). Fork = parallel branches. At most BOAT_MAX_PARALLEL_VMS VMs; stop at the end.
 * REST https://boat.dev/api/v1, bearer BOAT_API_KEY, TS SDK available. Native outbound network policy (allow list),
 * enforced on the host. Docs: https://docs.boat.dev/llms.txt
 */
import type { Executor } from "./index";

export const boatExecutor: Executor = {
  async startRun(_runId) {
    throw new Error("TODO(SHOW): create VM from snapshot, pass runId + worker token, start worker");
  },
  async forkRun(_handle, _n) {
    throw new Error("TODO(SHOW): boat fork");
  },
  async stop(_handle) {
    throw new Error("TODO(SHOW): stop VM");
  },
};
