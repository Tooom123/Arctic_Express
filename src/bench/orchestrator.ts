/**
 * Run orchestrator (owner: track HARNESS). ARCHITECTURE §6.
 *
 * Lifecycle: reserved → running → scoring → done | failed. Steps = stepDates(period) (D + stepDays ≤ period.to).
 *  - hosted agent: every item of a step runs in parallel (agents/demo.runItem, ITEM_CONCURRENCY), the step is
 *    closed after STEP_TIMEOUT_MS (120 s) and unfinished items become flat (step_error event, never dropped).
 *    Up to `stepParallelism` steps run at once (the demo agent has no memory across steps); equity points are
 *    still emitted in date order.
 *  - external agent (pull mode, §6.2): nextStep → tools (callTool) → endStep, same 120 s per step.
 *  - scoring: proof checks (as soon as each step closes) → score (bench/score) → diagnosis + recommendations
 *    (track TIME, dev runs only; harness rule-based fallback when TIME is not there) → report.
 * Every ToolCall, Decision, ProofCheck, EquityPoint, failed step and status change is an event (bench/events),
 * also forwarded to the API bus (src/api/events.publishRunEvent) so SSE, billing and certificates follow.
 * Holdout rules (§6.3): needs a finished dev run of the same config version; once per version (idempotent);
 * no diagnosis, no recommendations. Attempt penalty from the lineage's dev runs.
 * Persistence: one JSON file per run in data/runs/ (resumable after a crash: resumeRuns()); DEMO_MODE=record or
 * { record: true } also writes data/demo/runs/<runId>.json with the full event list.
 */
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type {
  AgentConfig,
  Benchmark,
  Cost,
  Decision,
  DiagnosisEntry,
  ProofCheck,
  Recommendation,
  Report,
  Run,
  RunRequest,
  SandboxPage,
  ToolCall,
  ToolName,
} from "@/contracts/types";
import { config } from "@/lib/config";
import { costFromError, measureCost } from "@/lib/cache/cost";
import { getBenchmarkSync, getPrices } from "./catalog";
import { addDays, stepDates } from "./dates";
import { emit as emitLocal, history, type EmittedEvent, type RunEventInput } from "./events";
import { scoreRun, type ScoreResult } from "./score";
import { runItem, normalizeDecision, type ItemRunResult } from "@/agents/demo/agent";
import { resolveSandbox, cost as mkCost, type Sandbox, type SandboxCtx } from "@/agents/demo/sandbox";
import { runBaselineItem } from "@/agents/demo/baseline";
import { agentConfigSchema } from "./schemas";

export { onEvent, history, emit, type EmittedEvent, type RunEventListener } from "./events";

// ---------- state ----------

export interface RunStats {
  llmCalls: number;
  llmLatencyMs: number[];
  llmUsd: number;
  keenableUsd: number;
  toolCalls: number;
  wallMs: number;
  stepWallMs: number[];
  sandbox?: string;
  model?: string;
}

export interface RunState {
  run: Run;
  config?: AgentConfig; // hosted only: the exact config used
  decisions: Decision[];
  checks: ProofCheck[];
  toolCalls: ToolCall[];
  seen: Record<string, SandboxPage>;
  stepErrors: { simDate: string; itemId?: string; error: string }[];
  stepsDone: string[];
  stats: RunStats;
  report?: Report;
  external?: { openStep: number | null; remaining: Record<string, number>; openedAt?: number };
  sources?: import("./sources-agent").QuestionRun[]; // kind "sources": one answered question per trend
}

const RUNS_DIR = () => config.HARNESS_RUNS_DIR;
const DEMO_RUNS_DIR = () => join(process.cwd(), "data/demo/runs");

const g = globalThis as unknown as { __hindsightRuns?: { runs: Map<string, RunState>; idem: Map<string, string>; loaded: boolean } };
const mem = (g.__hindsightRuns ??= { runs: new Map(), idem: new Map(), loaded: false });

/** Platform-side failures (LLM quota / 5xx / timeouts / network), as opposed to mistakes of the agent under test. */
const INFRA_ERROR = /offline_cache_miss|Verda HTTP (429|5\d\d)|(?<!step )timeout after \d+ ms|network error|empty completion/;
/** Share of (step × item) cells that hit a platform-side error. */
export function infraFailureShare(s: Pick<RunState, "run" | "stepErrors">): number {
  const items = getBenchmarkSync(s.run.request.benchmarkId)?.universe.length ?? 0;
  const cells = s.run.steps.length * items;
  if (!cells) return 0;
  const hit = new Set(s.stepErrors.filter((e) => e.itemId && INFRA_ERROR.test(e.error)).map((e) => `${e.simDate}|${e.itemId}`));
  return hit.size / cells;
}
/**
 * Run integrity: when half or more of the (step × item) cells failed on OUR side, the run measures the platform, not the
 * agent. It ends `failed` (no report, credits not settled), so it does not count as an attempt nor as the one holdout run
 * of its config version. Recorded case: markets runs on 2026-12-03 where Verda answered 429 "tenant rpm" to every call.
 */
export const INFRA_FAILURE_THRESHOLD = 0.5;

function loadPersisted() {
  if (mem.loaded) return;
  mem.loaded = true;
  const dir = RUNS_DIR();
  if (!existsSync(dir)) return;
  for (const f of readdirSync(dir)) {
    if (!f.endsWith(".json")) continue;
    try {
      const s = JSON.parse(readFileSync(join(dir, f), "utf8")) as RunState;
      // runs persisted before the integrity rule existed get the same verdict
      if (s.run.status === "done" && infraFailureShare(s) >= INFRA_FAILURE_THRESHOLD)
        s.run = { ...s.run, status: "failed", error: `infrastructure_failure: ${Math.round(infraFailureShare(s) * 100)}% of step × item cells failed on the platform side` };
      if (!mem.runs.has(s.run.id)) mem.runs.set(s.run.id, s);
      mem.idem.set(idemKey(s.run.accountId, s.run.request.idempotencyKey), s.run.id);
    } catch (e) {
      console.warn(`[orchestrator] cannot load ${f}: ${(e as Error).message}`);
    }
  }
}

function persist(s: RunState) {
  const dir = RUNS_DIR();
  mkdirSync(dir, { recursive: true });
  const tmp = join(dir, `${s.run.id}.json.tmp`);
  writeFileSync(tmp, JSON.stringify(s));
  renameSync(tmp, join(dir, `${s.run.id}.json`));
}

const idemKey = (accountId: string, key: string) => `${accountId}|${key}`;

export function getRunState(runId: string): RunState | undefined {
  loadPersisted();
  return mem.runs.get(runId);
}

export function getRun(runId: string): Run | undefined {
  return getRunState(runId)?.run;
}

export function getReport(runId: string): Report | undefined {
  return getRunState(runId)?.report;
}

export function listRuns(): Run[] {
  loadPersisted();
  return [...mem.runs.values()].map((s) => s.run);
}

/** Runs of the same lineage (agentId × benchmark), oldest first. */
export function lineage(agentId: string, benchmarkId: string): RunState[] {
  loadPersisted();
  return [...mem.runs.values()]
    .filter((s) => s.run.request.agent.agentId === agentId && s.run.request.benchmarkId === benchmarkId)
    .sort((a, b) => a.run.createdAt.localeCompare(b.run.createdAt));
}

const cfgVersion = (r: Run) => (r.request.agent.mode === "hosted" ? r.request.agent.configVersion : undefined);

// ---------- events (local bus + API bus bridge) ----------

// MONEY bridges this bus to the API bus (SSE, billing): emit once, here only (docs/MONEY-API.md).
function emit(runId: string, ev: RunEventInput): EmittedEvent {
  return emitLocal(runId, ev);
}

function setStatus(s: RunState, status: Run["status"], error?: string) {
  s.run = { ...s.run, status, ...(error ? { error } : {}), ...(status === "done" || status === "failed" ? { finishedAt: new Date().toISOString() } : {}) };
  const simDate = s.run.steps[Math.min(s.run.currentStep, s.run.steps.length - 1)] ?? s.run.period.from;
  emit(s.run.id, { type: "status", data: { status, currentStep: s.run.currentStep, simDate, ...(error ? { error } : {}) } });
  persist(s);
}

// ---------- configs ----------

/** Local config files: src/agents/demo/configs/v<N>.json (agentId "demo"). */
export function loadDemoConfig(versionOrName: number | string): AgentConfig {
  const name = typeof versionOrName === "number" ? `v${versionOrName}` : versionOrName.replace(/\.json$/, "");
  const file = existsSync(name) ? name : join(process.cwd(), "src/agents/demo/configs", `${name}.json`);
  return agentConfigSchema.parse(JSON.parse(readFileSync(file, "utf8"))) as AgentConfig;
}

export type ConfigResolver = (agentId: string, version?: number) => Promise<AgentConfig | null>;

/** Default resolver: MONEY's hosted config store (src/agents/autopilot/configs.getConfig), then local demo files. */
export const defaultConfigResolver: ConfigResolver = async (agentId, version) => {
  try {
    const m = (await import("@/agents/autopilot/configs")) as unknown as { getConfig?: (a: string, v?: number) => AgentConfig | null };
    const c = m.getConfig?.(agentId, version);
    if (c) return c;
  } catch {
    /* MONEY store not available (CLI without DB, tests) */
  }
  if (agentId === "demo") {
    try {
      return loadDemoConfig(version ?? 1);
    } catch {
      return null;
    }
  }
  return null;
};

// ---------- create ----------

export class RunError extends Error {
  constructor(
    public readonly code: "unknown_benchmark" | "benchmark_not_live" | "holdout_requires_finished_dev_run" | "unknown_agent_config" | "bad_request" | "infrastructure_failure",
    message?: string,
  ) {
    super(message ?? code);
  }
}

export interface CreateOptions {
  config?: AgentConfig; // hosted: run exactly this config (CLI, arena); otherwise resolved from the request
  resolver?: ConfigResolver;
  creditsReserved?: number;
}

export async function createRun(accountId: string, req: RunRequest, opts: CreateOptions = {}): Promise<Run> {
  loadPersisted();
  const existingId = mem.idem.get(idemKey(accountId, req.idempotencyKey));
  if (existingId && mem.runs.has(existingId)) return mem.runs.get(existingId)!.run;

  const b = getBenchmarkSync(req.benchmarkId);
  if (!b) throw new RunError("unknown_benchmark");
  if (b.status !== "live") throw new RunError("benchmark_not_live");
  if (b.kind === "sources" && req.agent.mode === "external") throw new RunError("bad_request", "trend-sources runs are hosted only (the agent's config drives the research method)");

  let cfg: AgentConfig | undefined;
  if (req.agent.mode === "hosted") {
    cfg = opts.config ?? (await (opts.resolver ?? defaultConfigResolver)(req.agent.agentId, req.agent.configVersion)) ?? undefined;
    if (!cfg) throw new RunError("unknown_agent_config");
    req = { ...req, agent: { ...req.agent, configVersion: cfg.version } };
  }

  const lin = lineage(req.agent.agentId, b.id);
  const version = cfgVersion({ request: req } as Run);
  if (req.kind === "holdout") {
    const prior = lin.find((s) => s.run.request.kind === "holdout" && cfgVersion(s.run) === version && s.run.status !== "failed");
    if (prior) return prior.run; // once per config version: the existing run / report
    const devDone = lin.some((s) => s.run.request.kind === "dev" && cfgVersion(s.run) === version && s.run.status === "done");
    if (!devDone) throw new RunError("holdout_requires_finished_dev_run");
  }

  const period = req.kind === "holdout" ? b.holdout : b.dev;
  const steps = stepDates(period, b.stepDays);
  const devRuns = lin.filter((s) => s.run.request.kind === "dev" && s.run.status !== "failed").length;
  const run: Run = {
    id: `run_${new Date().toISOString().slice(0, 10).replace(/-/g, "")}_${randomBytes(4).toString("hex")}`,
    accountId,
    request: req,
    status: "reserved",
    period,
    steps,
    currentStep: 0,
    creditsReserved: opts.creditsReserved ?? 0,
    creditsCharged: 0,
    attempt: req.kind === "dev" ? devRuns + 1 : Math.max(1, devRuns),
    createdAt: new Date().toISOString(),
  };
  const s: RunState = {
    run,
    config: cfg,
    decisions: [],
    checks: [],
    toolCalls: [],
    seen: {},
    stepErrors: [],
    stepsDone: [],
    stats: { llmCalls: 0, llmLatencyMs: [], llmUsd: 0, keenableUsd: 0, toolCalls: 0, wallMs: 0, stepWallMs: [], model: cfg?.model },
    ...(req.agent.mode === "external" ? { external: { openStep: null, remaining: {} } } : {}),
  };
  mem.runs.set(run.id, s);
  mem.idem.set(idemKey(accountId, req.idempotencyKey), run.id);
  persist(s);
  emit(run.id, { type: "status", data: { status: "reserved", currentStep: 0, simDate: steps[0] ?? period.from } });
  return run;
}

// ---------- execute (hosted) ----------

export interface ExecuteOptions {
  sandbox?: Sandbox;
  stepParallelism?: number;
  itemConcurrency?: number;
  stepTimeoutMs?: number;
  record?: boolean;
  /** Item runner: the LLM demo agent by default; the keyword baseline for agentId "baseline". */
  itemRunner?: typeof runItem;
  /** Called after each closed step (CLI progress). */
  onStep?: (s: RunState, simDate: string) => void;
}

const running = new Map<string, Promise<Report | undefined>>();

/** Executes (or resumes) a run. Idempotent: a second call while it runs returns the same promise. */
export function executeRun(runId: string, opts: ExecuteOptions = {}): Promise<Report | undefined> {
  const cur = running.get(runId);
  if (cur) return cur;
  const p = executeRunInner(runId, opts).finally(() => running.delete(runId));
  running.set(runId, p);
  return p;
}

async function mapLimit<T, R>(xs: T[], limit: number, fn: (x: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(xs.length);
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, xs.length)) }, async () => {
    while (next < xs.length) {
      const i = next++;
      out[i] = await fn(xs[i]!, i);
    }
  });
  await Promise.all(workers);
  return out;
}

function addCost(s: RunState, c: Cost) {
  s.stats.keenableUsd += c.keenableUsd;
  s.stats.llmUsd += c.llmUsd;
}

function recordToolCall(s: RunState, tc: ToolCall, alreadyEmitted = false) {
  s.toolCalls.push(tc);
  s.stats.toolCalls++;
  if (!alreadyEmitted) emit(s.run.id, { type: "tool_call", data: tc });
}

function recordDecision(
  s: RunState,
  simDate: string,
  d: { itemId: string; side: Decision["side"]; confidence: number; proofs: Decision["proofs"]; rationale: string },
  meta: { id?: string; alreadyEmitted: boolean } = { alreadyEmitted: false },
): Decision {
  const dec: Decision = { id: meta.id ?? `dec_${randomBytes(6).toString("hex")}`, runId: s.run.id, simDate, ...d, at: new Date().toISOString() };
  s.decisions.push(dec);
  if (!meta.alreadyEmitted) emit(s.run.id, { type: "decision", data: dec });
  return dec;
}

function stepError(s: RunState, simDate: string, error: string, itemId?: string) {
  const e = { simDate, error, ...(itemId ? { itemId } : {}) };
  s.stepErrors.push(e);
  emit(s.run.id, { type: "step_error", data: e });
}

async function checkStepProofs(s: RunState, sandbox: Sandbox, simDate: string) {
  const seen = new Map(Object.entries(s.seen));
  const todo = s.decisions.filter((d) => d.simDate === simDate && d.side !== "flat" && d.proofs.length > 0 && !s.checks.some((c) => c.decisionId === d.id));
  await mapLimit(todo, 8, async (d) => {
    try {
      const { checks, cost } = await sandbox.checkProofs(d, seen);
      addCost(s, cost);
      for (const c of checks) {
        s.checks.push(c);
        if (!sandbox.emitsEvents) emit(s.run.id, { type: "proof_check", data: c });
      }
    } catch (e) {
      const failedCost = costFromError(e);
      if (failedCost) addCost(s, failedCost);
      stepError(s, simDate, `proof check failed: ${(e as Error).message}`, d.itemId);
    }
  });
}

let emittedEquity = new Map<string, number>(); // runId → number of equity points already emitted

function emitEquityInOrder(s: RunState, b: Benchmark) {
  // equity can only be emitted for a prefix of consecutive closed steps
  let k = 0;
  while (k < s.run.steps.length && s.stepsDone.includes(s.run.steps[k]!)) k++;
  if (k === 0) return;
  const res = scoreRun(scoreInput(s, b, s.run.steps.slice(0, k)));
  const already = emittedEquity.get(s.run.id) ?? 0;
  for (let i = already; i < res.equity.length; i++) emit(s.run.id, { type: "equity", data: res.equity[i]! });
  emittedEquity.set(s.run.id, res.equity.length);
  const advanced = k > s.run.currentStep;
  s.run = { ...s.run, currentStep: k };
  // the simulated clock moves in date order, even when several steps run at once
  if (advanced && k < s.run.steps.length && s.run.status === "running")
    emit(s.run.id, { type: "status", data: { status: "running", currentStep: k, simDate: s.run.steps[k]! } });
}

function scoreInput(s: RunState, b: Benchmark, steps: string[]) {
  const lin = lineage(s.run.request.agent.agentId, b.id);
  const v = cfgVersion(s.run);
  // attempt penalty counts the dev runs of the lineage (every config version: that is what the agent tried)
  const devRuns = lin.filter((x) => x.run.request.kind === "dev" && x.run.status === "done").length;
  void v;
  return {
    benchmark: b,
    kind: s.run.request.kind,
    steps,
    decisions: s.decisions,
    checks: s.checks,
    toolCalls: s.toolCalls,
    prices: getPrices(b.id),
    devRunsInLineage: Math.max(1, devRuns),
  };
}

async function runHostedStep(s: RunState, b: Benchmark, cfg: AgentConfig, sandbox: Sandbox, simDate: string, opts: ExecuteOptions) {
  const t0 = Date.now();
  const ac = new AbortController();
  const timeoutMs = opts.stepTimeoutMs ?? config.STEP_TIMEOUT_MS;
  const timer = setTimeout(() => ac.abort(new Error(`step timeout after ${timeoutMs} ms`)), timeoutMs);
  // items already decided (resume) are skipped
  const decided = new Set(s.decisions.filter((d) => d.simDate === simDate).map((d) => d.itemId));
  const items = b.universe.filter((i) => !decided.has(i.id));
  const seen = new Map(Object.entries(s.seen));
  const ctx: SandboxCtx = { runId: s.run.id, simDate, universe: b.universe.map((i) => i.id), signal: ac.signal, benchmarkKind: b.kind as Exclude<typeof b.kind, "sources">, stepDays: b.stepDays };
  try {
    const runner = opts.itemRunner ?? (cfg.agentId === "baseline" ? runBaselineItem : runItem);
    const results = await mapLimit(items, opts.itemConcurrency ?? config.ITEM_CONCURRENCY, (item) =>
      runner(cfg, item, ctx, sandbox, {
        seen,
        onToolCall: (tc, emitted) => recordToolCall(s, tc, emitted),
        onToolError: (msg) => stepError(s, simDate, msg),
        onDecision: (d, meta) => {
          recordDecision(s, simDate, d, meta);
        },
      }),
    );
    results.forEach((r: ItemRunResult, i) => {
      s.stats.llmCalls += r.llmCalls;
      s.stats.llmLatencyMs.push(...r.llmLatencyMs);
      s.stats.llmUsd += r.llmUsd;
      s.stats.keenableUsd += r.keenableUsd;
      if (r.error) stepError(s, simDate, r.error, items[i]!.id);
    });
  } finally {
    clearTimeout(timer);
  }
  for (const [u, p] of seen) if (!s.seen[u]) s.seen[u] = p;
  await checkStepProofs(s, sandbox, simDate);
  s.stats.stepWallMs.push(Date.now() - t0);
  s.stepsDone.push(simDate);
  emitEquityInOrder(s, b);
  persist(s);
  opts.onStep?.(s, simDate);
}

async function executeRunInner(runId: string, opts: ExecuteOptions): Promise<Report | undefined> {
  const s = getRunState(runId);
  if (!s) throw new Error(`unknown run ${runId}`);
  if (s.run.status === "done") return s.report;
  const b = getBenchmarkSync(s.run.request.benchmarkId)!;
  if (s.run.request.agent.mode === "external") {
    if (s.run.status === "reserved") setStatus(s, "running");
    return undefined; // the external agent drives the steps (nextStep / callTool / endStep)
  }
  const t0 = Date.now();
  try {
    const cfg = s.config ?? (await defaultConfigResolver(s.run.request.agent.agentId, cfgVersion(s.run)));
    if (!cfg) throw new RunError("unknown_agent_config");
    s.config = cfg;
    if (b.kind === "sources") {
      setStatus(s, "running");
      await runSourcesQuestions(s, b, cfg);
      s.stats.wallMs += Date.now() - t0;
      return await finishSources(s, b, opts);
    }
    const sandbox = opts.sandbox ?? (await resolveSandbox());
    s.stats.sandbox = sandbox.name;
    s.stats.model = cfg.model;
    emittedEquity.set(runId, 0);
    setStatus(s, "running");
    const pending = s.run.steps.filter((d) => !s.stepsDone.includes(d));
    if (s.stepsDone.length) emitEquityInOrder(s, b);
    const par = Math.max(1, opts.stepParallelism ?? config.STEP_PARALLELISM);
    await mapLimit(pending, par, async (simDate) => {
      try {
        await runHostedStep(s, b, cfg, sandbox, simDate, opts);
      } catch (e) {
        // a whole step failed: reported, closed as flat, the run continues
        stepError(s, simDate, `step failed: ${(e as Error).message}`);
        if (!s.stepsDone.includes(simDate)) s.stepsDone.push(simDate);
        emitEquityInOrder(s, b);
        persist(s);
      }
    });
    s.stats.wallMs += Date.now() - t0;
    const share = infraFailureShare(s);
    if (share >= INFRA_FAILURE_THRESHOLD) throw new RunError("infrastructure_failure", `infrastructure_failure: ${Math.round(share * 100)}% of step × item cells failed on the platform side`);
    return await finish(s, b, opts);
  } catch (e) {
    s.stats.wallMs += Date.now() - t0;
    setStatus(s, "failed", (e as Error).message);
    throw e;
  }
}

// ---------- scoring and report ----------

const isTodo = (e: unknown) => /^TODO/.test(String((e as Error)?.message ?? e));

async function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([p, new Promise<T>((_, rej) => (t = setTimeout(() => rej(new Error(`${label} timeout`)), ms)))]);
  } finally {
    clearTimeout(t);
  }
}

/**
 * Harness fallback when track TIME's recommend() is not available: rule-based, from counters and calibration.
 * Patches stay inside AgentConfigPatch bounds. Labeled "(rule-based)" in `why`.
 */
export function ruleBasedRecommendations(cfg: AgentConfig | undefined, sc: ScoreResult): Recommendation[] {
  if (!cfg) return [];
  const out: Recommendation[] = [];
  const c = sc.counters;
  if (c.decisions > 0 && c.memoryOnly / c.decisions > 0.3 && !cfg.requireProof)
    out.push({
      title: "Require a dated proof for every call",
      why: `(rule-based) ${c.memoryOnly} of ${c.decisions} calls had no valid proof: memory, not evidence.`,
      patch: { requireProof: true },
      estimatedFlips: c.memoryOnly - Math.round(c.memoryOnly * (c.hits / Math.max(1, c.decisions))),
    });
  if (c.decisions > 0 && c.provenDecisions / c.decisions < 0.5 && cfg.maxToolCallsPerStep < 8)
    out.push({
      title: "Research more and prefer primary sources",
      why: `(rule-based) only ${c.provenDecisions} of ${c.decisions} calls were proven.`,
      patch: {
        maxToolCallsPerStep: Math.min(8, cfg.maxToolCallsPerStep + 2),
        preferDomains: [...new Set([...cfg.preferDomains, "reuters.com", "sec.gov", "cnbc.com", "coindesk.com"])].slice(0, 20),
      },
      estimatedFlips: Math.max(0, c.decisions - c.provenDecisions - c.cheated),
    });
  const over = sc.calibration.filter((k) => k.n >= 3 && k.predicted - k.actual > 0.15);
  if (over.length && cfg.minConfidence < 0.6)
    out.push({
      title: "Stay flat when unsure",
      why: `(rule-based) overconfident in ${over.map((k) => k.bucket).join(", ")}: predicted ${over[0]!.predicted}, actual ${over[0]!.actual}.`,
      patch: { minConfidence: Math.min(0.6, Math.round((cfg.minConfidence + 0.15) * 100) / 100) },
      estimatedFlips: over.reduce((n, k) => n + Math.round(k.n * (k.predicted - k.actual)), 0),
    });
  return out.slice(0, 3);
}

export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

async function finish(s: RunState, b: Benchmark, opts: ExecuteOptions): Promise<Report> {
  setStatus(s, "scoring");
  const sc = scoreRun(scoreInput(s, b, s.run.steps));
  let diagnosis: DiagnosisEntry[] = [];
  let recommendations: Recommendation[] = [];
  if (s.run.request.kind === "dev") {
    try {
      const d = await import("./diagnose");
      const measured = await measureCost(() => withTimeout(d.diagnose(s.run), 90_000, "diagnosis"));
      diagnosis = measured.value;
      addCost(s, measured.cost);
    } catch (e) {
      const failedCost = costFromError(e);
      if (failedCost) addCost(s, failedCost);
      if (!isTodo(e)) stepError(s, s.run.steps[s.run.steps.length - 1]!, `diagnosis failed: ${(e as Error).message}`);
    }
  }
  const cost: Cost = { keenableUsd: round6(s.stats.keenableUsd), llmUsd: round6(s.stats.llmUsd), totalUsd: round6(s.stats.keenableUsd + s.stats.llmUsd) };
  const body: Omit<Report, "certificate"> = {
    runId: s.run.id,
    benchmarkId: b.id,
    kind: s.run.request.kind,
    agentId: s.run.request.agent.agentId,
    ...(cfgVersion(s.run) != null ? { configVersion: cfgVersion(s.run) } : {}),
    period: s.run.period,
    equity: sc.equity,
    rawReturnPct: sc.rawReturnPct,
    provenReturnPct: sc.provenReturnPct,
    marketReturnPct: sc.marketReturnPct,
    score: sc.score,
    attemptPenalty: sc.attemptPenalty,
    counters: sc.counters,
    bySource: sc.bySource,
    calibration: sc.calibration,
    diagnosis,
    recommendations: [],
    cost,
    creditsCharged: s.run.creditsReserved,
  };
  if (s.run.request.kind === "dev") {
    try {
      const r = await import("./recommend");
      const measured = await measureCost(() => withTimeout(r.recommend(s.config!, { ...body, certificate: emptyCert(s.run.id) }), 90_000, "recommendations"));
      recommendations = measured.value;
      addCost(s, measured.cost);
    } catch (e) {
      const failedCost = costFromError(e);
      if (failedCost) addCost(s, failedCost);
      if (!isTodo(e)) stepError(s, s.run.steps[s.run.steps.length - 1]!, `recommendations failed: ${(e as Error).message}`);
      recommendations = ruleBasedRecommendations(s.config, sc);
    }
  }
  body.recommendations = recommendations.slice(0, 3);
  body.cost = { keenableUsd: round6(s.stats.keenableUsd), llmUsd: round6(s.stats.llmUsd), totalUsd: round6(s.stats.keenableUsd + s.stats.llmUsd) };
  return publishReport(s, body, opts);
}

/** Certificate hash (unsigned: MONEY settles and signs on the report event), report event, done, optional recording. */
function publishReport(s: RunState, body: Omit<Report, "certificate">, opts: ExecuteOptions): Report {
  const summary = {
    runId: body.runId,
    benchmarkId: body.benchmarkId,
    kind: body.kind,
    period: body.period,
    score: body.score,
    counters: body.counters,
    rawReturnPct: body.rawReturnPct,
    provenReturnPct: body.provenReturnPct,
    creditsCharged: body.creditsCharged,
  };
  // Unsigned: the billing layer (MONEY) settles credits and signs (RUN_SIGNING_SECRET) on this report event.
  const report: Report = {
    ...body,
    certificate: { runId: s.run.id, summaryHash: createHash("sha256").update(canonicalJson(summary)).digest("hex"), signature: "", issuedAt: "" },
  };
  s.report = report;
  emit(s.run.id, { type: "report", data: report });
  setStatus(s, "done");
  if (opts.record || config.DEMO_MODE === "record") recordRun(s);
  return report;
}

const emptyCert = (runId: string) => ({ runId, summaryHash: "", signature: "", issuedAt: "" });

// ---------- benchmarks of kind "sources" (trend-sources): hosted research agent, one question per trend ----------

/** Hidden questions of a sources benchmark: data/benchmarks/<id>/holdout.json (trend ids), never listed publicly. */
function sourcesHoldoutIds(b: Benchmark): string[] {
  const f = join(process.cwd(), "data/benchmarks", b.id, "holdout.json");
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as string[]) : [];
}

async function runSourcesQuestions(s: RunState, b: Benchmark, cfg: AgentConfig) {
  const sa = await import("./sources-agent");
  const { loadTrendSources } = await import("./trend-sources-data");
  const { trends, places } = loadTrendSources();
  const byId = new Map(trends.map((t) => [t.id, t]));
  const ids = s.run.request.kind === "holdout" ? sourcesHoldoutIds(b) : b.universe.map((i) => i.id);
  const qs = ids.map((id) => byId.get(id)).filter((t): t is NonNullable<typeof t> => !!t);
  if (!qs.length) throw new RunError("bad_request", `no ${s.run.request.kind} questions for ${b.id}`);
  const v = sa.versionFromConfig(cfg);
  const simDate = s.run.steps[0] ?? s.run.period.from;
  const out: import("./sources-agent").QuestionRun[] = [];
  await mapLimit(qs, 5, async (t) => {
    const m = t.mainstreamDate ?? t.referenceDate;
    const q = await sa.askQuestion(v, t as unknown as import("./sources-agent").Trend, places, { m, d: addDays(m, -sa.LEAD_DAYS) }, (c) =>
      recordToolCall(s, { id: `tc_${randomBytes(5).toString("hex")}`, runId: s.run.id, simDate: c.d, tool: c.tool as ToolName, args: { ...c.args, trendId: c.trendId }, returnedUrls: c.urls, blockedFuture: 0, cost: mkCost(0, 0), at: new Date().toISOString() }),
    );
    s.stats.llmCalls += q.llmCalls;
    s.stats.llmUsd += q.llmUsd;
    s.stats.keenableUsd += q.keenableUsd;
    if (q.error) stepError(s, simDate, `question ${t.id}: ${q.error}`, t.id);
    out.push(q);
    emit(s.run.id, { type: "status", data: { status: "running", currentStep: 0, simDate } });
  });
  s.sources = ids.map((id) => out.find((q) => q.trendId === id)).filter((q): q is NonNullable<typeof q> => !!q);
  persist(s);
  const infra = s.sources.filter((q) => q.error && sa.INFRA.test(q.error)).length;
  if (infra / s.sources.length >= INFRA_FAILURE_THRESHOLD) throw new RunError("infrastructure_failure", `infrastructure_failure: ${infra} of ${s.sources.length} questions failed on the platform side`);
}

async function finishSources(s: RunState, b: Benchmark, opts: ExecuteOptions): Promise<Report> {
  setStatus(s, "scoring");
  const sa = await import("./sources-agent");
  const { loadTrendSources } = await import("./trend-sources-data");
  const { trends, places } = loadTrendSources();
  const label = new Map(trends.map((t) => [t.id, t.label]));
  const qs = s.sources ?? [];
  const mean = (xs: number[]) => xs.reduce((x, y) => x + y, 0) / Math.max(1, xs.length);
  const dev = s.run.request.kind === "dev";
  const penalty = dev ? 0 : Math.min(20, 2 * Math.max(0, s.run.attempt - 1));
  const raw = Math.round(mean(qs.map((q) => q.score.sourceScore)));
  const diagnosis = dev ? sa.sourcesDiagnosis(s.run.id, qs, places) : [];
  const recommendations = dev && s.config ? sa.sourcesRecommendations(s.config, qs, diagnosis) : [];
  const byDomain = new Map<string, { n: number; ok: number }>();
  for (const q of qs) {
    const truthDomains = new Set(places.filter((p) => p.trendId === q.trendId).map((p) => new URL(p.url).hostname.replace(/^www\./, "")));
    for (const u of q.cited) {
      let d = "";
      try {
        d = new URL(u).hostname.replace(/^www\./, "");
      } catch {
        continue;
      }
      const e = byDomain.get(d) ?? { n: 0, ok: 0 };
      e.n++;
      if (truthDomains.has(d)) e.ok++;
      byDomain.set(d, e);
    }
  }
  const body: Omit<Report, "certificate"> = {
    runId: s.run.id,
    benchmarkId: b.id,
    kind: s.run.request.kind,
    agentId: s.run.request.agent.agentId,
    ...(cfgVersion(s.run) != null ? { configVersion: cfgVersion(s.run) } : {}),
    period: s.run.period,
    equity: [],
    rawReturnPct: 0,
    provenReturnPct: 0,
    score: Math.max(0, raw - penalty),
    attemptPenalty: penalty,
    counters: {
      decisions: qs.length,
      hits: qs.filter((q) => q.score.validCited > 0).length,
      provenDecisions: qs.filter((q) => q.score.leadDays != null).length,
      lookedIntoFuture: 0,
      cheated: 0,
      memoryOnly: qs.filter((q) => q.score.validCited === 0).length,
      invented: qs.reduce((t, q) => t + q.score.invented, 0),
    },
    bySource: [...byDomain].sort((x, y) => y[1].n - x[1].n).slice(0, 15).map(([domain, e]) => ({ domain, decisions: e.n, hitRate: Math.round((e.ok / e.n) * 100) / 100 })),
    calibration: [],
    diagnosis: diagnosis.slice(0, 60),
    recommendations,
    cost: { keenableUsd: round6(s.stats.keenableUsd), llmUsd: round6(s.stats.llmUsd), totalUsd: round6(s.stats.keenableUsd + s.stats.llmUsd) },
    creditsCharged: s.run.creditsReserved,
    sources: {
      method: s.config ? describeSourcesMethod(s.config) : "",
      questions: qs.map((q) => ({
        trendId: q.trendId,
        label: label.get(q.trendId) ?? q.trendId,
        asOf: q.d,
        referenceDate: q.m,
        sourceScore: q.score.sourceScore,
        recallSeen: q.score.recallSeen,
        recallOpened: q.score.recallOpened,
        recallCited: q.score.recallCited,
        precision: q.score.precision,
        leadDays: q.score.leadDays,
        invented: q.score.invented,
        cited: q.cited,
        opened: q.opened ?? [],
        seen: q.seen?.length ?? 0,
        rightPlaces: q.score.truth,
        ...(q.error ? { error: q.error } : {}),
      })),
    },
  };
  return publishReport(s, body, opts);
}

function describeSourcesMethod(cfg: AgentConfig): string {
  const parts = [`${cfg.model}, ${cfg.maxToolCallsPerStep} tool calls per question`];
  if (cfg.preferDomains.some((d) => ["reddit.com", "news.ycombinator.com", "github.com"].includes(d))) parts.push("dated community queries");
  if (cfg.maxToolCallsPerStep >= 12) parts.push("research depth (fan-out, ≥ 5 fetches, cite every early page)");
  else if (cfg.maxToolCallsPerStep >= 8) parts.push("opens the earliest results and follows their links");
  if (cfg.requireProof) parts.push("grounded citations");
  return parts.join(" · ");
}
const round6 = (x: number) => Math.round(x * 1e6) / 1e6;

/** Writes data/demo/runs/<runId>.json: run, config, stats, report and the full event list (replayable). */
export function recordRun(s: RunState, dir = DEMO_RUNS_DIR()): string {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${s.run.id}.json`);
  writeFileSync(
    file,
    JSON.stringify(
      {
        recorded: true,
        note: "Recorded real run (Creemable.ai harness). Every number below comes from this run.",
        run: s.run,
        config: s.config,
        stats: { ...s.stats, llmLatencyMs: undefined, llmLatencyP50: pct(s.stats.llmLatencyMs, 0.5), llmLatencyP95: pct(s.stats.llmLatencyMs, 0.95) },
        stepErrors: s.stepErrors,
        report: s.report,
        events: history(s.run.id),
      },
      null,
      1,
    ),
  );
  return file;
}

export function pct(xs: number[], q: number): number {
  if (!xs.length) return 0;
  const a = [...xs].sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor(q * a.length))]!;
}

/** Resume every persisted run left in "running" (after a crash / restart). */
export async function resumeRuns(opts: ExecuteOptions = {}): Promise<string[]> {
  loadPersisted();
  const ids = [...mem.runs.values()].filter((s) => s.run.status === "running" && s.run.request.agent.mode === "hosted").map((s) => s.run.id);
  for (const id of ids) void executeRun(id, opts).catch((e) => console.error(`[orchestrator] resume ${id} failed`, e));
  return ids;
}

// ---------- external agents: pull mode (§6.2) ----------

const stepTimers = new Map<string, ReturnType<typeof setTimeout>>();
const stepControllers = new Map<string, AbortController>();
const closingSteps = new Map<string, Promise<{ ok: true; closedStep: string; done: boolean }>>();

function externalState(runId: string): RunState {
  const s = getRunState(runId);
  if (!s) throw new Error(`unknown run ${runId}`);
  if (s.run.request.agent.mode !== "external" || !s.external) throw new Error("run_is_hosted");
  return s;
}

export async function nextStep(
  runId: string,
): Promise<{ simDate: string; universe: { id: string; label: string; theme?: string }[]; remainingToolCalls: number; stepIndex: number; totalSteps: number } | { done: true; report?: Report }> {
  const closing = closingSteps.get(runId);
  if (closing) await closing;
  const s = externalState(runId);
  const b = getBenchmarkSync(s.run.request.benchmarkId)!;
  if (s.run.status === "done" || s.run.status === "scoring") return { done: true, report: s.report };
  if (s.run.status === "reserved") setStatus(s, "running");
  const ext = s.external!;
  if (ext.openStep == null) {
    const idx = s.stepsDone.length;
    if (idx >= s.run.steps.length) {
      await finish(s, b, {});
      return { done: true, report: s.report };
    }
    ext.openStep = idx;
    stepControllers.set(runId, new AbortController());
    ext.openedAt = Date.now();
    ext.remaining = Object.fromEntries(b.universe.map((i) => [i.id, EXTERNAL_BUDGET]));
    s.run = { ...s.run, currentStep: idx };
    emit(runId, { type: "status", data: { status: "running", currentStep: idx, simDate: s.run.steps[idx]! } });
    const timeoutMs = config.STEP_TIMEOUT_MS;
    stepTimers.set(
      runId,
      setTimeout(() => {
        stepError(s, s.run.steps[idx]!, `step timeout after ${timeoutMs} ms: remaining items closed as flat`);
        void endStep(runId).catch(() => {});
      }, timeoutMs),
    );
    persist(s);
  }
  const simDate = s.run.steps[ext.openStep!]!;
  return {
    simDate,
    universe: b.universe,
    remainingToolCalls: Object.values(ext.remaining).reduce((a, x) => a + x, 0),
    stepIndex: ext.openStep!,
    totalSteps: s.run.steps.length,
  };
}

/** Research budget of an external agent: per item per step (search / fetch / now), like the hosted agent. */
export const EXTERNAL_BUDGET = 6;

export async function callTool(runId: string, tool: string, args: Record<string, unknown> = {}, keenableKey?: string): Promise<unknown> {
  const s = externalState(runId);
  const ext = s.external!;
  if (ext.openStep == null) throw new Error("no open step: call next_step first");
  const b = getBenchmarkSync(s.run.request.benchmarkId)!;
  const openStep = ext.openStep;
  const simDate = s.run.steps[openStep]!;
  const controller = stepControllers.get(runId) ?? new AbortController();
  stepControllers.set(runId, controller);
  const assertActive = () => {
    controller.signal.throwIfAborted();
    if (ext.openStep !== openStep || s.run.status !== "running") throw new Error("step_closed");
  };
  const ctx: SandboxCtx = { runId, simDate, universe: b.universe.map((i) => i.id), signal: controller.signal, assertActive, ...(keenableKey ? { keenableKey } : {}) };
  const sandbox = await resolveSandbox();
  assertActive();
  const total = () => Object.values(ext.remaining).reduce((a, x) => a + x, 0);
  const spend = () => {
    // budget is pooled over the items of the step for external agents
    const k = Object.keys(ext.remaining).find((x) => ext.remaining[x]! > 0);
    if (!k) throw new Error("step_budget_exhausted");
    ext.remaining[k]!--;
  };
  const log = (t: ToolName, a: Record<string, unknown>, urls: string[], blocked: number, c: Cost) =>
    recordToolCall(s, { id: `tc_${randomBytes(6).toString("hex")}`, runId, simDate, tool: t, args: a, returnedUrls: urls, blockedFuture: blocked, cost: c, at: new Date().toISOString() });

  switch (tool) {
    case "now":
      spend();
      log("now", {}, [], 0, mkCost(0));
      persist(s);
      return { simDate, remainingToolCalls: total() };
    case "search": {
      spend();
      const q = String(args.query ?? "");
      if (!q) throw new Error("query is required");
      persist(s);
      const out = await sandbox.search({ ...ctx, remainingToolCalls: total() + 1 }, q, Math.min(10, Math.max(1, Number(args.maxResults) || 10)));
      assertActive();
      for (const p of out.pages) if (!s.seen[p.url]) s.seen[p.url] = p;
      addCost(s, out.cost);
      if (out.toolCall) recordToolCall(s, out.toolCall, true);
      else log("search", { query: q }, out.pages.map((p) => p.url), out.blockedFuture, out.cost);
      return { results: out.pages, remainingToolCalls: total() };
    }
    case "fetch": {
      spend();
      const url = String(args.url ?? "");
      persist(s);
      const out = await sandbox.fetch({ ...ctx, remainingToolCalls: total() + 1 }, url);
      assertActive();
      addCost(s, out.cost);
      if (out.page) s.seen[url] = out.page;
      if (out.toolCall) recordToolCall(s, out.toolCall, true);
      else log("fetch", { url }, out.page ? [url] : [], out.blockedFuture, out.cost);
      if (!out.page) return { error: "not_captured", url, simDate };
      return { ...out.page, remainingToolCalls: total() };
    }
    case "submit_decision": {
      const itemId = String(args.itemId ?? "");
      if (!b.universe.some((i) => i.id === itemId)) throw new Error(`itemId ${itemId} is outside the universe`);
      const n = normalizeDecision(
        { agentId: "external", version: 1, model: "deepseek-4-1-flash-1017", systemPrompt: "-", preferDomains: [], avoidDomains: [], maxToolCallsPerStep: EXTERNAL_BUDGET, requireProof: false, minConfidence: 0 },
        itemId,
        args,
      );
      if (!n.ok) throw new Error(n.error);
      if (s.decisions.some((x) => x.simDate === simDate && x.itemId === itemId)) throw new Error("decision_already_submitted for this item and step");
      const sub = await sandbox.submit({ ...ctx, remainingToolCalls: 1 }, n.d);
      assertActive();
      if (sub.toolCall) recordToolCall(s, sub.toolCall, true);
      else log("submit_decision", { itemId, side: n.d.side, confidence: n.d.confidence }, [], 0, mkCost(0));
      const d = recordDecision(s, simDate, n.d, { id: sub.id, alreadyEmitted: sandbox.emitsEvents });
      persist(s);
      return { decisionId: d.id };
    }
    default:
      throw new Error(`unknown tool ${tool}`);
  }
}

export function endStep(runId: string): Promise<{ ok: true; closedStep: string; done: boolean }> {
  const existing = closingSteps.get(runId);
  if (existing) return existing;
  const closing = closeStep(runId).finally(() => closingSteps.delete(runId));
  closingSteps.set(runId, closing);
  return closing;
}

async function closeStep(runId: string): Promise<{ ok: true; closedStep: string; done: boolean }> {
  const s = externalState(runId);
  const ext = s.external!;
  if (ext.openStep == null) throw new Error("no open step");
  const b = getBenchmarkSync(s.run.request.benchmarkId)!;
  const simDate = s.run.steps[ext.openStep]!;
  ext.openStep = null;
  stepControllers.get(runId)?.abort(new Error("step_closed"));
  stepControllers.delete(runId);
  clearTimeout(stepTimers.get(runId));
  stepTimers.delete(runId);
  const sandbox = await resolveSandbox();
  await checkStepProofs(s, sandbox, simDate);
  s.stepsDone.push(simDate);
  if (!emittedEquity.has(runId)) emittedEquity.set(runId, 0);
  emitEquityInOrder(s, b);
  persist(s);
  const done = s.stepsDone.length >= s.run.steps.length;
  if (done) await finish(s, b, {});
  return { ok: true, closedStep: simDate, done };
}

/** Tests only. `reload` = forget memory and reload persisted runs from disk (simulates a process restart). */
export function __resetForTests(reload = false) {
  for (const controller of stepControllers.values()) controller.abort(new Error("reset"));
  for (const timer of stepTimers.values()) clearTimeout(timer);
  stepControllers.clear();
  stepTimers.clear();
  closingSteps.clear();
  mem.runs.clear();
  mem.idem.clear();
  mem.loaded = !reload;
  emittedEquity = new Map();
}
