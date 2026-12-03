/**
 * boat challenge numbers (owner: track SHOW). ARCHITECTURE §16.5. One replayable command, prints a table:
 *
 *   npx tsx --env-file=.env scripts/boat-bench.ts --url https://<public APP_URL> [--n 4] [--benchmark mini]
 *
 *  1. VM start from the saved snapshot (create → ready) and isolation proof from inside that VM:
 *     curl https://www.google.com must FAIL, curl $APP_URL/api/health must SUCCEED (native outbound allow list);
 *  2. wall time of N branches: sequential (worker on this machine, one run after the other) vs parallel
 *     (N boat forks of the worker VM, one run each, all at once); fork latency (fork request → ready).
 * Every branch is a real paid pull-mode run on our API (one new agent account per branch: 30 welcome credits).
 * Without a Verda key the worker submits labeled flat decisions (no LLM); the table says which workload ran.
 * Anything that cannot be measured prints "n/a (reason)". Results also go to infra/boat/bench-results.json.
 * Every sandbox created here is deleted at the end, also on error.
 */
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { config } from "@/lib/config";
import { boat, createWorkerVm, forkWorkerVm, runWorker, workerPolicy } from "@/exec/boat";

const argv = process.argv.slice(2);
const arg = (k: string, d?: string) => {
  const i = argv.indexOf(`--${k}`);
  return i >= 0 ? argv[i + 1] : d;
};
const N = Number(arg("n", "4"));
const benchmarkId = arg("benchmark", "mini")!;
const appUrl = (arg("url") ?? config.APP_URL).replace(/\/$/, "");
const llm = !argv.includes("--no-llm") && !!config.VERDA_INFERENCE_API_KEY;
const log = (...a: unknown[]) => console.log(`[boat-bench ${new Date().toISOString().slice(11, 19)}]`, ...a);
const H = { "Content-Type": "application/json", "ngrok-skip-browser-warning": "1" };
const created: string[] = [];
/** fetch with retries on network errors (the laptop's DNS / tunnel hiccups); HTTP answers are returned as is. */
async function rfetch(url: string, init?: RequestInit): Promise<Response> {
  for (let i = 0; ; i++) {
    try {
      return await fetch(url, init);
    } catch (e) {
      if (i >= 4) throw e;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** i));
    }
  }
}
const s = (ms: number | null | undefined) => (ms == null ? "n/a" : `${(ms / 1000).toFixed(1)} s`);

async function newRun(i: string): Promise<{ key: string; runId: string }> {
  const a = await rfetch(`${appUrl}/api/v1/accounts`, { method: "POST", headers: H, body: JSON.stringify({ kind: "agent", label: `boat-bench-${i}` }) });
  const acc = (await a.json()) as { apiKey?: string };
  if (!acc.apiKey) throw new Error(`POST /accounts: HTTP ${a.status} ${JSON.stringify(acc).slice(0, 200)}`);
  const r = await rfetch(`${appUrl}/api/v1/runs`, {
    method: "POST",
    headers: { ...H, Authorization: `Bearer ${acc.apiKey}` },
    body: JSON.stringify({ benchmarkId, kind: "dev", idempotencyKey: `boat-bench-${i}-${Date.now()}`, agent: { mode: "external", agentId: `boat-bench-${i}` } }),
  });
  const run = (await r.json()) as { runId?: string };
  if (!run.runId) throw new Error(`POST /runs: HTTP ${r.status} ${JSON.stringify(run).slice(0, 200)}`);
  return { key: acc.apiKey, runId: run.runId };
}

async function runStatus(key: string, runId: string): Promise<string> {
  for (let i = 0; i < 60; i++) {
    const r = await rfetch(`${appUrl}/api/v1/runs/${runId}`, { headers: { ...H, Authorization: `Bearer ${key}` } });
    const d = (await r.json()) as { run?: { status: string } };
    if (d.run && (d.run.status === "done" || d.run.status === "failed")) return d.run.status;
    await new Promise((res) => setTimeout(res, 1000));
  }
  return "scoring";
}

/** Worker on this machine (same code as in the VM), as a child process. */
function localWorker(key: string, runId: string): Promise<{ ok: boolean; result: Record<string, unknown> | null }> {
  return new Promise((resolve) => {
    const p = spawn("npx", ["tsx", "scripts/worker.ts", "--run", runId, "--url", appUrl, "--key-stdin", ...(llm ? [] : ["--no-llm"])], { stdio: ["pipe", "pipe", "inherit"] });
    let out = "";
    p.stdout.on("data", (c) => (out += c));
    p.stdin.end(`${key}\n`);
    p.on("close", (code) => {
      const line = out.split("\n").reverse().find((l) => l.startsWith("WORKER_RESULT "));
      let result: Record<string, unknown> | null = null;
      try {
        result = line ? JSON.parse(line.slice(14)) : null;
      } catch {
        /* none */
      }
      resolve({ ok: code === 0 && !!result && !("error" in result), result });
    });
  });
}

async function main() {
  const rows: [string, string][] = [];
  const raw: Record<string, unknown> = { at: new Date().toISOString(), benchmarkId, n: N, appUrl, snapshot: config.BOAT_BASE_SNAPSHOT_ID, llm };
  if (!config.BOAT_API_KEY || !config.BOAT_BASE_SNAPSHOT_ID) throw new Error("BOAT_API_KEY and BOAT_BASE_SNAPSHOT_ID are required (infra/boat/setup.ts)");
  const health = await rfetch(`${appUrl}/api/health`, { headers: H }).then((r) => r.ok).catch(() => false);
  if (!health) throw new Error(`${appUrl}/api/health does not answer from here: start the app and a tunnel (infra/boat/README.md)`);
  const policy = workerPolicy(appUrl);
  log(`APP_URL ${appUrl} · snapshot ${config.BOAT_BASE_SNAPSHOT_ID} · allow ${policy.allow?.join(", ")} · N=${N} · ${benchmarkId} · ${llm ? "LLM on" : "no LLM"}`);

  // 1. VM start from snapshot + isolation proof
  const { vm, readyMs } = await createWorkerVm({ appUrl, label: "bench" });
  created.push(vm.id);
  raw.vmStartMs = readyMs;
  rows.push(["VM start from saved snapshot (create → ready)", s(readyMs)]);
  const net = (await boat().getNetwork(vm.id)) as { network?: Record<string, unknown> };
  raw.network = net.network;
  const g = await boat().exec(vm.id, "curl -sS -m 8 -o /dev/null -w '%{http_code}' https://www.google.com", { timeoutSeconds: 30 });
  const h = await boat().exec(vm.id, `curl -sS -m 15 -H 'ngrok-skip-browser-warning: 1' ${appUrl}/api/health`, { timeoutSeconds: 40 });
  raw.isolation = { google: { exit: g.exitCode, stdout: g.stdout, stderr: g.stderr.trim() }, health: { exit: h.exitCode, stdout: h.stdout.trim() } };
  rows.push(["Isolation: curl https://www.google.com from the VM", g.exitCode !== 0 ? `FAILS as required (curl exit ${g.exitCode}: ${g.stderr.trim().replace(/^curl: /, "").slice(0, 60)})` : `REACHABLE (NOT isolated) http ${g.stdout}`]);
  rows.push(["Isolation: curl $APP_URL/api/health from the VM", h.exitCode === 0 && /"ok":true/.test(h.stdout) ? `SUCCEEDS as required (${h.stdout.trim()})` : `FAILED (exit ${h.exitCode})`]);
  rows.push(["Outbound policy (enforced by boat on the host)", `${net.network?.mode} [${(net.network?.allow as string[] | undefined)?.join(", ")}] status ${net.network?.status}`]);

  // 2a. sequential baseline on this machine
  log(`sequential: ${N} runs, worker on this machine…`);
  const seqT0 = Date.now();
  const seq: unknown[] = [];
  for (let i = 0; i < N; i++) {
    const { key, runId } = await newRun(`seq${i}`);
    const r = await localWorker(key, runId);
    seq.push({ runId, ok: r.ok, result: r.result });
    if (!r.ok) log(`sequential run ${runId} failed`, r.result);
  }
  const seqMs = Date.now() - seqT0;
  raw.sequential = { wallMs: seqMs, runs: seq };
  const seqOk = seq.filter((x) => (x as { ok: boolean }).ok).length;

  // 2b. parallel: N forks of the bench VM, one run each
  log(`parallel: ${N} boat forks of ${vm.id}…`);
  const jobs = await Promise.all(Array.from({ length: N }, (_, i) => newRun(`par${i}`)));
  const parT0 = Date.now();
  const par = await Promise.all(
    jobs.map(async (j, i) => {
      const t = Date.now();
      try {
        const f = await forkWorkerVm(vm.id, { appUrl });
        created.push(f.vm.id);
        const o = await runWorker(f.vm.id, { runId: j.runId, apiKey: j.key, appUrl, noLlm: !llm });
        return { i, vm: f.vm.id, runId: j.runId, forkReadyMs: f.readyMs, waitSnapshotMs: f.waitSnapshotMs, workerMs: o.workerMs, totalMs: Date.now() - t, ok: o.ok, result: o.result, tail: o.ok ? undefined : o.tail };
      } catch (e) {
        return { i, runId: j.runId, ok: false, error: (e as Error).message, totalMs: Date.now() - t };
      }
    }),
  );
  const parMs = Date.now() - parT0;
  raw.parallel = { wallMs: parMs, runs: par };
  const parOk = par.filter((x) => x.ok).length;
  const forkMs = par.map((x) => (x as { forkReadyMs?: number }).forkReadyMs).filter((x): x is number => typeof x === "number");
  const waitSnap = Math.max(0, ...par.map((x) => (x as { waitSnapshotMs?: number }).waitSnapshotMs ?? 0));
  const statuses = await Promise.all([...jobs].map((j) => runStatus(j.key, j.runId)));
  raw.parallelRunStatus = statuses;

  rows.push(["Fork latency (fork request → ready), per fork", forkMs.length ? forkMs.map((m) => s(m)).join(", ") : "n/a (no fork succeeded)"]);
  rows.push(["Wait for the source VM's first automatic snapshot", s(waitSnap)]);
  const workload = `${benchmarkId} pull-mode run per branch, ${llm ? `LLM ${config.LLM_MODEL_FAST}` : "no LLM: Verda key missing, labeled flat decisions + 1 real search per item"}`;
  rows.push(["Workload", workload]);
  rows.push([`${N} branches sequential (local worker, one after the other)`, `${s(seqMs)} (${seqOk}/${N} ok)`]);
  rows.push([`${N} branches parallel (${N} boat forks, incl. fork + snapshot wait)`, `${s(parMs)} (${parOk}/${N} ok; runs ${statuses.join(", ")})`]);
  rows.push(["Speed-up", seqOk === N && parOk === N ? `${(seqMs / parMs).toFixed(2)}×` : "n/a (not every branch succeeded)"]);

  const w = Math.max(...rows.map((r) => r[0].length));
  console.log(`\nboat-bench ${raw.at} · ${appUrl} · snapshot ${config.BOAT_BASE_SNAPSHOT_ID}\n`);
  console.log(`| ${"Measure".padEnd(w)} | Result |\n| ${"-".repeat(w)} | ------ |`);
  for (const [k, v] of rows) console.log(`| ${k.padEnd(w)} | ${v} |`);
  writeFileSync("infra/boat/bench-results.json", JSON.stringify({ ...raw, table: rows }, null, 2) + "\n");
  log("raw results → infra/boat/bench-results.json");
}

main()
  .catch((e) => {
    console.error("[boat-bench] FAILED:", (e as Error).message);
    process.exitCode = 1;
  })
  .finally(async () => {
    for (const id of created) await boat().destroy(id);
    if (created.length) log(`deleted ${created.length} sandboxes: ${created.join(", ")}`);
    process.exit();
  });
