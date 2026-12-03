/**
 * Run service (owner: MONEY): the only way a run is started, billed and finalized. Used by POST /api/v1/runs,
 * the MCP server and the autopilot. ARCHITECTURE §6.1, §6.3, §9.3.
 *
 *   validate (benchmark live, holdout rules) → orchestrator.createRun (HARNESS) → reserve credits (402 if short)
 *   → execute in the background (src/exec executor → orchestrator.executeRun)
 *   → on the orchestrator's "report" event: settle credits, sign the certificate, publish the final report, end stream.
 *
 * Until HARNESS lands, a clearly-labeled SAMPLE runner stands in (status events carry `sample: true`), so the
 * billing path and the UI can be tested end to end. It produces no market numbers: equity stays at the starting capital.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Account, Benchmark, Report, Run, RunRequest } from "@/contracts/types";
import * as catalog from "@/bench/catalog";
import * as orchestrator from "@/bench/orchestrator";
import { stepDates as harnessStepDates } from "@/bench/dates";
import { getAccount } from "@/billing/accounts";
import { certify } from "@/billing/certificate";
import { estimateCredits, existingRun, getBalance, reserve, settle, type ReserveResult } from "@/billing/credits";
import { billingDb, nowIso } from "@/billing/store";
import { getConfig } from "@/agents/autopilot/configs";
import { endRunStream, publishRunEvent, runHistory, subscribeRun, type RunEvent } from "./events";
import { getRecorded } from "./recorded";

const isTodo = (e: unknown) => e instanceof Error && /^TODO/.test(e.message);

// ---------- Benchmarks (HARNESS catalog, with a file fallback) ----------

function readBenchmarkFiles(): Benchmark[] {
  const dir = path.join(process.cwd(), "data/benchmarks");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, "benchmark.json")))
    .map((d) => JSON.parse(fs.readFileSync(path.join(dir, d.name, "benchmark.json"), "utf8")) as Benchmark);
}

/** Sample benchmark used only while data/benchmarks is empty (labeled as sample in the catalog). */
const SAMPLE_MINI: Benchmark = {
  id: "mini",
  name: "Mini (sample)",
  kind: "markets",
  status: "live",
  tier: "free",
  description: "SAMPLE — placeholder until the real Mini benchmark lands: 5 assets, 4 weekly steps.",
  universe: ["NVDA", "AMD", "TSM", "MSFT", "COIN"].map((id) => ({ id, label: id })),
  dev: { from: "2025-07-01", to: "2025-07-22" },
  holdout: { from: "2025-10-01", to: "2025-10-22" },
  stepDays: 7,
  creditsPerStepItem: 1,
  startingCapitalUsd: 10000,
};

export async function listBenchmarks(): Promise<Benchmark[]> {
  try {
    return await catalog.listBenchmarks();
  } catch (e) {
    if (!isTodo(e)) throw e;
    const files = readBenchmarkFiles();
    return files.length ? files : [SAMPLE_MINI];
  }
}

export async function getBenchmark(id: string): Promise<Benchmark | null> {
  try {
    return await catalog.getBenchmark(id);
  } catch (e) {
    if (!isTodo(e)) throw e;
    return (await listBenchmarks()).find((b) => b.id === id) ?? null;
  }
}

/** Public view: no holdout dates (the agent must never see the hidden period). */
export function publicBenchmark(b: Benchmark) {
  const { holdout: _hidden, ...rest } = b;
  return { ...rest, holdout: null };
}

export function stepDates(from: string, to: string, stepDays: number): string[] {
  // Same calendar as the orchestrator (HARNESS src/bench/dates.ts): a step D is played if D + stepDays ≤ to.
  return harnessStepDates({ from, to }, stepDays);
}

// ---------- Run store (API side, fed by the event stream) ----------

function ensureTable() {
  const db = billingDb();
  db.exec(`CREATE TABLE IF NOT EXISTS api_runs (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    agent_id TEXT NOT NULL,
    benchmark_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    config_version INTEGER,
    status TEXT NOT NULL,
    sample INTEGER NOT NULL DEFAULT 0,
    run TEXT NOT NULL,
    report TEXT,
    created_at TEXT NOT NULL,
    finished_at TEXT
  )`);
  return db;
}

interface RunRow {
  id: string;
  account_id: string;
  agent_id: string;
  benchmark_id: string;
  kind: string;
  config_version: number | null;
  status: string;
  sample: number;
  run: string;
  report: string | null;
}

export function getRunRecord(runId: string): { run: Run; report?: Report; accountId: string; sample: boolean } | null {
  const r = ensureTable().prepare(`SELECT * FROM api_runs WHERE id = ?`).get(runId) as RunRow | undefined;
  if (!r) return null;
  return { run: JSON.parse(r.run), report: r.report ? JSON.parse(r.report) : undefined, accountId: r.account_id, sample: !!r.sample };
}

function saveRun(run: Run, patch: { sample?: boolean; report?: Report } = {}) {
  const db = ensureTable();
  const agentId = run.request.agent.agentId;
  const cv = run.request.agent.mode === "hosted" ? (run.request.agent.configVersion ?? null) : null;
  db.prepare(
    `INSERT INTO api_runs (id, account_id, agent_id, benchmark_id, kind, config_version, status, sample, run, report, created_at, finished_at)
     VALUES (@id, @account_id, @agent_id, @benchmark_id, @kind, @cv, @status, @sample, @run, @report, @created_at, @finished_at)
     ON CONFLICT(id) DO UPDATE SET status=excluded.status, run=excluded.run, report=COALESCE(excluded.report, api_runs.report),
       finished_at=excluded.finished_at, sample=MAX(api_runs.sample, excluded.sample)`,
  ).run({
    id: run.id,
    account_id: run.accountId,
    agent_id: agentId,
    benchmark_id: run.request.benchmarkId,
    kind: run.request.kind,
    cv,
    status: run.status,
    sample: patch.sample ? 1 : 0,
    run: JSON.stringify(run),
    report: patch.report ? JSON.stringify(patch.report) : null,
    created_at: run.createdAt,
    finished_at: run.finishedAt ?? null,
  });
}

/** Dev runs of a lineage (agentId × benchmark), for the attempt penalty and the holdout rule. */
export function lineage(accountId: string, agentId: string, benchmarkId: string) {
  // Scoped by account: external agent names and shared agents (demo, baseline) are not unique across accounts.
  return ensureTable()
    .prepare(`SELECT id, kind, config_version, status FROM api_runs WHERE account_id = ? AND agent_id = ? AND benchmark_id = ? ORDER BY created_at`)
    .all(accountId, agentId, benchmarkId) as { id: string; kind: string; config_version: number | null; status: string }[];
}

export function runsOfAccount(accountId: string, limit = 50) {
  return (
    ensureTable().prepare(`SELECT run, report, sample FROM api_runs WHERE account_id = ? ORDER BY created_at DESC LIMIT ?`).all(accountId, limit) as {
      run: string;
      report: string | null;
      sample: number;
    }[]
  ).map((r) => ({ run: JSON.parse(r.run) as Run, score: r.report ? (JSON.parse(r.report) as Report).score : undefined, sample: !!r.sample }));
}

// ---------- Start ----------

export type StartResult =
  | { status: 202; runId: string; reserved: number; existing: boolean; sample: boolean }
  | { status: 402; body: Extract<ReserveResult, { ok: false; payment: unknown }>["payment"] }
  | { status: 400 | 404 | 409 | 429; body: { error: string; detail?: unknown } };

export async function startRun(account: Account, req: RunRequest): Promise<StartResult> {
  // Same caller key = same run, never charged twice.
  const prior = existingRun(account.id, req.idempotencyKey);
  if (prior) return { status: 202, runId: prior, reserved: 0, existing: true, sample: !!getRunRecord(prior)?.sample };

  const b = await getBenchmark(req.benchmarkId);
  if (!b) return { status: 404, body: { error: "unknown_benchmark" } };
  if (b.status !== "live") return { status: 409, body: { error: "benchmark_not_live" } };
  if (b.kind === "sources") return { status: 409, body: { error: "benchmark_recorded_only", detail: "Trend-sources runs are recorded by HINDSIGHT (npm run sources) and replayed at /sources/<runId>; hosted runs are not open yet." } };

  if (req.agent.mode === "hosted") {
    const cfg = getConfig(req.agent.agentId, req.agent.configVersion);
    if (!cfg) return { status: 404, body: { error: "unknown_agent_config" } };
    req = { ...req, agent: { ...req.agent, configVersion: cfg.version } };
  }

  const runs = lineage(account.id, req.agent.agentId, b.id);
  const cv = req.agent.mode === "hosted" ? req.agent.configVersion : undefined;
  if (req.kind === "holdout") {
    const existingHoldout = runs.find((r) => r.kind === "holdout" && (r.config_version ?? undefined) === cv && r.status !== "failed");
    if (existingHoldout) return { status: 202, runId: existingHoldout.id, reserved: 0, existing: true, sample: !!getRunRecord(existingHoldout.id)?.sample };
    const devDone = runs.some((r) => r.kind === "dev" && (r.config_version ?? undefined) === cv && r.status === "done");
    if (!devDone) return { status: 409, body: { error: "holdout_requires_finished_dev_run" } };
  }

  const period = req.kind === "holdout" ? b.holdout : b.dev;
  const steps = stepDates(period.from, period.to, b.stepDays);
  const credits = estimateCredits(b, steps.length);

  let run: Run;
  let sample = false;
  try {
    run = await orchestrator.createRun(account.id, req);
    // The orchestrator returns an existing run for a repeated holdout (once per version) or idempotency key:
    // never reserve credits twice for it, and never hand another account's run.
    const known = getRunRecord(run.id);
    if (known || run.accountId !== account.id) {
      if (known && known.accountId === account.id) return { status: 202, runId: run.id, reserved: 0, existing: true, sample: known.sample };
      return { status: 409, body: { error: "run_conflict", detail: "the orchestrator returned a run of another account" } };
    }
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "unknown_benchmark" || code === "unknown_agent_config") return { status: 404, body: { error: code } };
    if (code === "benchmark_not_live" || code === "holdout_requires_finished_dev_run") return { status: 409, body: { error: code } };
    if (code === "bad_request") return { status: 400, body: { error: code, detail: (e as Error).message } };
    if (!isTodo(e)) throw e;
    sample = true;
    run = {
      id: `run_${crypto.randomBytes(6).toString("hex")}`,
      accountId: account.id,
      request: req,
      status: "reserved",
      period,
      steps,
      currentStep: 0,
      creditsReserved: 0,
      creditsCharged: 0,
      attempt: runs.filter((r) => r.kind === "dev").length + (req.kind === "dev" ? 1 : 0),
      createdAt: nowIso(),
    };
  }

  const r = await reserve(account, req.idempotencyKey, run.id, credits);
  if (!r.ok) {
    if ("payment" in r) return { status: 402, body: r.payment };
    return { status: 429, body: { error: "daily_cap_reached", detail: r.dailyCap } };
  }
  run = { ...run, creditsReserved: r.reserved };
  saveRun(run, { sample });
  publishRunEvent(run.id, { type: "billing", data: { reserved: r.reserved, balance: await getBalance(account).catch(() => undefined) } });
  watchRun(run.id, b);
  void execute(run, b, sample);
  return { status: 202, runId: run.id, reserved: r.reserved, existing: false, sample };
}

// ---------- Execute and finalize ----------

async function execute(run: Run, b: Benchmark, sample: boolean) {
  try {
    if (sample) return await sampleRunner(run, b);
    let started = false;
    try {
      const { getExecutor } = await import("@/exec");
      await getExecutor().startRun(run.id);
      started = true;
    } catch (e) {
      if (!isTodo(e)) throw e;
    }
    if (!started) await orchestrator.executeRun(run.id);
  } catch (e) {
    publishRunEvent(run.id, { type: "status", data: { status: "failed", currentStep: run.currentStep, error: String((e as Error).message ?? e) } });
  }
}

/**
 * HARNESS emits on its own bus (src/bench/events.ts, re-exported by the orchestrator): forward every event of this run
 * to the API bus (SSE + billing). History first, so nothing emitted before the bridge is lost. Stops at the report.
 */
function bridgeHarnessEvents(runId: string) {
  const o = orchestrator as unknown as {
    onEvent?: (id: string, l: (e: HarnessEvent) => void) => () => void;
    history?: (id: string, afterSeq?: number) => HarnessEvent[];
  };
  if (!o.onEvent) return;
  let lastSeq = 0;
  let off = () => {};
  const forward = (e: HarnessEvent) => {
    if (e.seq !== undefined) {
      if (e.seq <= lastSeq) return;
      lastSeq = e.seq;
    }
    // "done" is published by finalize() once credits are settled and the report is signed: not before.
    if (!(e.type === "status" && (e.data as { status?: string }).status === "done")) publishRunEvent(runId, { type: e.type, data: e.data } as RunEvent);
    if (e.type === "report" || (e.type === "status" && (e.data as { status?: string }).status === "failed")) off();
  };
  off = o.onEvent(runId, forward);
  for (const e of o.history?.(runId) ?? []) forward(e);
}
type HarnessEvent = { type: RunEvent["type"]; data: unknown; seq?: number };

/** Follows the stream: keeps the stored run up to date, settles and signs once on report / failure. */
function watchRun(runId: string, b: Benchmark) {
  bridgeHarnessEvents(runId);
  let finalized = false;
  const unsub = subscribeRun(
    runId,
    (e: RunEvent) => {
      const rec = getRunRecord(runId);
      if (!rec) return;
      let run = rec.run;
      if (e.type === "status") {
        run = { ...run, status: e.data.status, currentStep: e.data.currentStep ?? run.currentStep, error: e.data.error ?? run.error };
        saveRun(run);
        if (e.data.status === "failed" && !finalized) {
          finalized = true;
          void finalize(runId, b, undefined).finally(() => unsub());
        }
      } else if (e.type === "report" && !finalized && !e.data.certificate?.signature) {
        finalized = true;
        void finalize(runId, b, e.data).finally(() => unsub());
      }
    },
    () => {},
  );
}

/** CREEM calls (settle) are idempotent: retrying after a network error is safe. */
async function retry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((r) => setTimeout(r, 500 * 2 ** i));
    }
  }
}

async function finalize(runId: string, b: Benchmark, report: Report | undefined) {
  const rec = getRunRecord(runId);
  if (!rec) return;
  const account = getAccount(rec.accountId);
  let run = rec.run;
  try {
    if (!account) throw new Error("account vanished");
    const stepsPlayed = report ? run.steps.length : run.currentStep;
    const s = await retry(() => settle(account, { id: run.id, status: report ? "done" : "failed", currentStep: stepsPlayed }, b, stepsPlayed));
    run = { ...run, status: report ? "done" : "failed", currentStep: stepsPlayed, creditsCharged: s.charged, finishedAt: nowIso() };
    publishRunEvent(runId, {
      type: "billing",
      data: { reserved: run.creditsReserved, charged: s.charged, refunded: s.refunded, balance: await getBalance(account).catch(() => undefined) },
    });
    if (report) {
      const { certificate: _c, ...body } = report;
      const unsigned = { ...body, creditsCharged: s.charged };
      // signed, or explicitly unsigned with the reason (e.g. RUN_SIGNING_SECRET missing): never lose a paid run's report
      const certificate = certify(unsigned);
      if (certificate.unsigned) console.error("[runs] report not signed", runId, certificate.unsigned);
      const final: Report = { ...unsigned, certificate };
      saveRun(run, { report: final });
      publishRunEvent(runId, { type: "report", data: final });
    } else {
      saveRun(run);
    }
    publishRunEvent(runId, { type: "status", data: { status: run.status, currentStep: run.currentStep, sample: rec.sample || undefined } });
  } catch (e) {
    console.error("[runs] finalize failed", runId, e);
  } finally {
    endRunStream(runId);
    saveEvents(runId);
  }
}

// ---------- Sample runner (until HARNESS lands) ----------

async function sampleRunner(run: Run, b: Benchmark) {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  publishRunEvent(run.id, { type: "status", data: { status: "running", currentStep: 0, simDate: run.steps[0], sample: true } });
  for (let i = 0; i < run.steps.length; i++) {
    await sleep(400);
    publishRunEvent(run.id, { type: "status", data: { status: "running", currentStep: i + 1, simDate: run.steps[i], sample: true } });
    publishRunEvent(run.id, { type: "equity", data: { simDate: run.steps[i], rawUsd: b.startingCapitalUsd, provenUsd: b.startingCapitalUsd } });
  }
  publishRunEvent(run.id, { type: "status", data: { status: "scoring", currentStep: run.steps.length, sample: true } });
  const report: Report = {
    runId: run.id,
    benchmarkId: b.id,
    kind: run.request.kind,
    agentId: run.request.agent.agentId,
    configVersion: run.request.agent.mode === "hosted" ? run.request.agent.configVersion : undefined,
    period: run.period,
    equity: run.steps.map((d) => ({ simDate: d, rawUsd: b.startingCapitalUsd, provenUsd: b.startingCapitalUsd })),
    rawReturnPct: 0,
    provenReturnPct: 0,
    score: 0,
    attemptPenalty: 0,
    counters: { decisions: 0, hits: 0, provenDecisions: 0, lookedIntoFuture: 0, cheated: 0, memoryOnly: 0, invented: 0 },
    bySource: [],
    calibration: [],
    diagnosis: [],
    recommendations: [],
    cost: { keenableUsd: 0, llmUsd: 0, totalUsd: 0 },
    creditsCharged: 0,
    certificate: { runId: run.id, summaryHash: "", signature: "", issuedAt: "" },
  };
  publishRunEvent(run.id, { type: "report", data: report });
}

// ---------- Restart recovery (called once at server start, src/instrumentation.ts) ----------

/**
 * After a restart: resume the orchestrator's persisted runs (HARNESS resumeRuns), then re-attach billing to every run
 * whose credits are still only reserved. A run the orchestrator already finished is settled and signed now; a run it
 * no longer knows (or a sample run whose in-process runner died) is settled as failed: played steps are charged,
 * the rest is refunded.
 */
export async function bootRuns(): Promise<{ resumed: string[]; reattached: string[]; settled: string[] }> {
  const out = { resumed: [] as string[], reattached: [] as string[], settled: [] as string[] };
  const o = orchestrator as unknown as {
    resumeRuns?: () => Promise<string[]>;
    getRun?: (id: string) => Run | undefined;
    getReport?: (id: string) => Report | undefined;
  };
  try {
    out.resumed = (await o.resumeRuns?.()) ?? [];
  } catch (e) {
    console.error("[runs] resumeRuns failed", e);
  }
  const pending = billingDb().prepare(`SELECT run_id FROM billing_reservations WHERE status = 'reserved'`).all() as { run_id: string }[];
  for (const { run_id: runId } of pending) {
    const rec = getRunRecord(runId);
    if (!rec) continue;
    const b = await getBenchmark(rec.run.request.benchmarkId);
    if (!b) continue;
    const h = rec.sample ? undefined : o.getRun?.(runId);
    const report = h ? o.getReport?.(runId) : undefined;
    if (h && h.status === "done" && report) {
      void finalize(runId, b, report);
      out.settled.push(runId);
    } else if (h && h.status !== "failed") {
      watchRun(runId, b); // still running (resumed above) or an external run waiting for its agent
      out.reattached.push(runId);
    } else {
      saveRun({ ...rec.run, currentStep: h?.currentStep ?? rec.run.currentStep });
      void finalize(runId, b, undefined);
      out.settled.push(runId);
    }
  }
  return out;
}

// ---------- Full event list of a finished run (replay in the UI) ----------

function eventsTable() {
  const db = billingDb();
  db.exec(`CREATE TABLE IF NOT EXISTS api_run_events (run_id TEXT PRIMARY KEY, events TEXT NOT NULL, saved_at TEXT NOT NULL)`);
  return db;
}

/** Called once the stream ends: keeps the whole event list (tool calls, decisions, checks, equity, billing, report). */
function saveEvents(runId: string) {
  const events = runHistory(runId);
  if (!events.length) return;
  eventsTable()
    .prepare(`INSERT INTO api_run_events (run_id, events, saved_at) VALUES (?, ?, ?) ON CONFLICT(run_id) DO UPDATE SET events=excluded.events, saved_at=excluded.saved_at`)
    .run(runId, JSON.stringify(events), nowIso());
}

/** Events of a run, in order: live history, else saved at the end of an API run, else a recorded file. */
export function runEvents(runId: string): { type: string; data: unknown }[] | null {
  const live = runHistory(runId);
  const rec = getRunRecord(runId);
  if (rec && rec.run.status !== "done" && rec.run.status !== "failed") return live.length ? live : null;
  const row = eventsTable().prepare(`SELECT events FROM api_run_events WHERE run_id = ?`).get(runId) as { events: string } | undefined;
  if (row) return JSON.parse(row.events);
  if (live.length) return live;
  const file = getRecorded(runId);
  return file ? file.events.map((e) => ({ type: e.type, data: e.data })) : null;
}
