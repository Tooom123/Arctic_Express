/**
 * boat executor (owner: track SHOW). ARCHITECTURE §16. Behind EXECUTOR=boat; `local` stays the default.
 *
 * One VM per run, created from the saved snapshot BOAT_BASE_SNAPSHOT_ID (infra/boat/setup.ts) with the native
 * outbound policy `allow` = hosts of APP_URL and VERDA_BASE_URL only (enforced on the host, even against root),
 * no account secrets in the VM (noEnv). The VM's worker (scripts/worker.ts) drives the run against our public API in
 * pull mode (§6.2), so every tool call and decision streams to the UI exactly like a local run.
 * Fork = parallel branches: the worker VM is forked N times (copy of its disk) and each fork drives a new paid run
 * cloned from the source request. At most BOAT_MAX_PARALLEL_VMS VMs at once. When its worker ends (or fails), a
 * startRun VM is stopped (not billed, still forkable; stop(handle) deletes it) and a fork VM is deleted.
 *
 * Pull mode needs the run's account key (hs_…): the API only stores its hash. Whoever creates an external run for a
 * VM passes the key with `registerWorkerKey(runId, key)` (or calls `launchWorker` directly, like boat-bench).
 * Hosted runs (the orchestrator owns their state in-process) keep executing in-process: startRun delegates them to
 * the local executor. See docs/QUESTIONS.md "boat".
 */
import { config } from "@/lib/config";
import type { Executor } from "./index";
import { localExecutor } from "./local";
import { BoatClient, workerNetworkPolicy, type BoatSandbox } from "./boat-api";

export interface WorkerJob {
  runId: string;
  apiKey: string; // hs_… of the run's account (sent on stdin, never in the command line or boat's history)
  appUrl?: string;
  configVersion?: number;
  noLlm?: boolean;
}

export interface WorkerOutcome {
  sandboxId: string;
  runId: string;
  ok: boolean;
  exitCode: number | null;
  result: Record<string, unknown> | null; // WORKER_RESULT line of the worker
  readyMs: number; // create/fork → ready
  workerMs: number; // worker command wall time
  tail: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let client: BoatClient | null = null;
export const boat = () => (client ??= new BoatClient(config.BOAT_API_KEY, config.BOAT_BASE_URL));

// ---------- VM budget: at most BOAT_MAX_PARALLEL_VMS at once ----------
let active = 0;
const waiters: (() => void)[] = [];
async function acquireVm() {
  while (active >= Math.max(1, config.BOAT_MAX_PARALLEL_VMS)) await new Promise<void>((r) => waiters.push(r));
  active++;
}
function releaseVm() {
  active = Math.max(0, active - 1);
  waiters.shift()?.();
}

const keys = new Map<string, string>(); // runId → hs_ key (memory only)
const handles = new Map<string, { sandboxId: string; job: WorkerJob; done: Promise<WorkerOutcome> }>(); // sandboxId → job

export function registerWorkerKey(runId: string, apiKey: string) {
  keys.set(runId, apiKey);
}

/** Env of the worker command: LLM settings only (passed per command, not saved in boat's command history). */
function workerEnv(): Record<string, string> {
  const e: Record<string, string> = {
    VERDA_BASE_URL: config.VERDA_BASE_URL,
    LLM_PROVIDER: config.LLM_PROVIDER,
    LLM_MODEL_FAST: config.LLM_MODEL_FAST,
    LLM_MODEL_MAIN: config.LLM_MODEL_MAIN,
    STEP_TIMEOUT_MS: String(config.STEP_TIMEOUT_MS),
  };
  if (config.VERDA_INFERENCE_API_KEY) e.VERDA_INFERENCE_API_KEY = config.VERDA_INFERENCE_API_KEY;
  return e;
}

export function workerPolicy(appUrl = config.APP_URL) {
  return workerNetworkPolicy(appUrl, config.VERDA_BASE_URL);
}

/** New VM from the base snapshot, with the worker outbound policy. Caller owns deletion. */
export async function createWorkerVm(opts: { appUrl?: string; label?: string; snapshot?: string } = {}): Promise<{ vm: BoatSandbox; readyMs: number }> {
  const from = opts.snapshot ?? config.BOAT_BASE_SNAPSHOT_ID;
  if (!from) throw new Error("BOAT_BASE_SNAPSHOT_ID is not set: run infra/boat/setup.ts first");
  const t0 = Date.now();
  const vm = await boat().create({
    from,
    ttlSeconds: 3600,
    noEnv: true,
    network: workerPolicy(opts.appUrl),
    labels: { app: "hindsight", role: opts.label ?? "worker" },
  });
  try {
    await boat().waitReady(vm.id);
  } catch (e) {
    await boat().destroy(vm.id);
    throw e;
  }
  return { vm, readyMs: Date.now() - t0 };
}

/** Fork of a worker VM (copy of its latest snapshot), same outbound policy. Waits for the source's first snapshot. */
export async function forkWorkerVm(sourceId: string, opts: { appUrl?: string } = {}): Promise<{ vm: BoatSandbox; readyMs: number; waitSnapshotMs: number }> {
  const t0 = Date.now();
  for (let i = 0; i < 150; i++) {
    const s = await boat().get(sourceId);
    if (s.snapshotAvailable && s.state !== "archiving") break; // a stop in progress: wait for its snapshot
    await sleep(2000);
  }
  const waitSnapshotMs = Date.now() - t0;
  const t1 = Date.now();
  const vm = await boat().fork(sourceId, { ttlSeconds: 3600, network: workerPolicy(opts.appUrl), labels: { app: "hindsight", role: "fork" } });
  try {
    await boat().waitReady(vm.id);
  } catch (e) {
    await boat().destroy(vm.id);
    throw e;
  }
  return { vm, readyMs: Date.now() - t1, waitSnapshotMs };
}

/** Runs the worker in a ready VM (detached command, polled). Does not delete the VM. */
export async function runWorker(sandboxId: string, job: WorkerJob): Promise<Omit<WorkerOutcome, "readyMs">> {
  const url = job.appUrl ?? config.APP_URL;
  const cmd =
    `cd ~/hindsight && npx tsx scripts/worker.ts --run ${job.runId} --url ${url} --key-stdin` +
    `${job.configVersion ? ` --config ${job.configVersion}` : ""}${job.noLlm ? " --no-llm" : ""} 2>&1`;
  const t0 = Date.now();
  const r = await boat().req<{ processId?: number | string }>("POST", `/sandboxes/${sandboxId}/commands`, {
    command: cmd,
    detached: true,
    env: workerEnv(),
    stdin: `${job.apiKey}\n`,
  });
  const pid = String(r.processId ?? "");
  let st: Record<string, unknown> = {};
  const deadline = Date.now() + 30 * 60_000;
  while (Date.now() < deadline) {
    await sleep(2000);
    st = await boat().commandStatus(sandboxId, pid);
    if (st.status === "exited" || st.status === "lost" || st.running === false) break;
  }
  const out = String(st.stdout ?? st.stdoutTail ?? "");
  const line = out.split("\n").reverse().find((l) => l.startsWith("WORKER_RESULT "));
  let result: Record<string, unknown> | null = null;
  try {
    result = line ? JSON.parse(line.slice("WORKER_RESULT ".length)) : null;
  } catch {
    result = null;
  }
  const exitCode = st.exitCode == null ? null : Number(st.exitCode);
  return { sandboxId, runId: job.runId, ok: exitCode === 0 && !!result && !("error" in result), exitCode, result, workerMs: Date.now() - t0, tail: out.slice(-1500) };
}

/** VM from snapshot → worker → delete (always). Counts against BOAT_MAX_PARALLEL_VMS. */
export async function launchWorker(job: WorkerJob, opts: { keepVm?: boolean; onReady?: (vm: BoatSandbox) => void } = {}): Promise<WorkerOutcome> {
  await acquireVm();
  let vmId: string | undefined;
  try {
    const { vm, readyMs } = await createWorkerVm({ appUrl: job.appUrl });
    vmId = vm.id;
    opts.onReady?.(vm);
    const o = await runWorker(vm.id, job);
    return { ...o, readyMs };
  } finally {
    if (vmId && !opts.keepVm) await boat().destroy(vmId);
    releaseVm();
  }
}

// ---------- Executor ----------

async function apiGetRun(appUrl: string, apiKey: string, runId: string) {
  const res = await fetch(`${appUrl.replace(/\/$/, "")}/api/v1/runs/${runId}`, {
    headers: { Authorization: `Bearer ${apiKey}`, "ngrok-skip-browser-warning": "1" },
  });
  if (!res.ok) throw new Error(`GET /runs/${runId}: HTTP ${res.status}`);
  return (await res.json()) as { run: { request: Record<string, unknown> & { idempotencyKey: string } } };
}

async function apiStartRun(appUrl: string, apiKey: string, req: Record<string, unknown>) {
  const res = await fetch(`${appUrl.replace(/\/$/, "")}/api/v1/runs`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "ngrok-skip-browser-warning": "1" },
    body: JSON.stringify(req),
  });
  const data = (await res.json().catch(() => ({}))) as { runId?: string };
  if (res.status !== 202 || !data.runId) throw new Error(`POST /runs: HTTP ${res.status} ${JSON.stringify(data).slice(0, 200)}`);
  return data.runId;
}

/** Runs the worker of a VM in the background; the VM is deleted and its slot released when it ends (or fails). */
function track(vmId: string, job: WorkerJob, after: "stop" | "delete") {
  const done: Promise<WorkerOutcome> = runWorker(vmId, job)
    .then((o) => ({ ...o, readyMs: 0 }))
    .catch((e) => ({ sandboxId: vmId, runId: job.runId, ok: false, exitCode: null, result: null, readyMs: 0, workerMs: 0, tail: String((e as Error).message ?? e) }))
    .finally(async () => {
      if (after === "stop") {
        // stopped = not billed, disk kept as a snapshot: forkRun can still branch from it; stop(handle) deletes it
        await boat().stop(vmId).catch(() => boat().destroy(vmId));
      } else {
        handles.delete(vmId);
        await boat().destroy(vmId);
      }
      releaseVm();
    });
  handles.set(vmId, { sandboxId: vmId, job, done });
}

export const boatExecutor: Executor = {
  async startRun(runId) {
    const key = keys.get(runId);
    if (!key) {
      // hosted run (or no worker key registered): the orchestrator owns its state in-process
      return localExecutor.startRun(runId);
    }
    await acquireVm();
    let vm: BoatSandbox;
    try {
      vm = (await createWorkerVm()).vm;
    } catch (e) {
      releaseVm();
      throw e;
    }
    track(vm.id, { runId, apiKey: key }, "stop");
    return { handle: vm.id };
  },

  async forkRun(handle, n) {
    if (!handles.has(handle)) return localExecutor.forkRun(handle, n); // a local handle (runId)
    const src = handles.get(handle)!;
    const appUrl = src.job.appUrl ?? config.APP_URL;
    const { run } = await apiGetRun(appUrl, src.job.apiKey, src.job.runId);
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      const runId = await apiStartRun(appUrl, src.job.apiKey, { ...run.request, idempotencyKey: `${run.request.idempotencyKey}`.slice(0, 96) + `_bf${Date.now().toString(36)}${i}` });
      await acquireVm();
      let vmId: string;
      try {
        vmId = (await forkWorkerVm(handle, { appUrl })).vm.id;
      } catch (e) {
        releaseVm();
        throw e;
      }
      track(vmId, { runId, apiKey: src.job.apiKey, appUrl }, "delete");
      out.push(vmId);
    }
    return { handles: out };
  },

  async stop(handle) {
    if (!handles.has(handle)) return localExecutor.stop(handle);
    handles.delete(handle);
    await boat().destroy(handle);
  },
};

/** Waits for a boat handle's worker (bench, tests). */
export function workerDone(handle: string): Promise<WorkerOutcome> | undefined {
  return handles.get(handle)?.done;
}
