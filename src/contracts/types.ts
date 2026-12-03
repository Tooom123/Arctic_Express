/**
 * SHARED CONTRACTS — Creemable.ai. Single source of truth between the 4 tracks
 * (TIME, HARNESS, MONEY, SHOW — see docs/TRACKS.md). Spec: docs/ARCHITECTURE.md.
 * Team rule: adding an optional field = OK; renaming or removing = agreement of all 3 + Discord message.
 * Dates: ISO 8601. Simulated dates (`simDate`) are days "YYYY-MM-DD"; real time (`at`) is a full timestamp.
 */

// ---------- Common ----------

export interface Cost {
  keenableUsd: number; // Keenable `usage` field (1 Keenable credit = 0.004 USD)
  llmUsd: number; // tokens × Verda price (see lib/llm)
  totalUsd: number;
}

// ---------- Benchmark catalog (HARNESS) ----------

export type BenchmarkKind = "markets" | "trends" | "prediction" | "startups" | "sources"; // "sources": trend-sources, recorded with `npm run sources` (no hosted runs yet)

/** `live` = playable today; `catalog` = shown in the catalog, data still to build. */
export type BenchmarkStatus = "live" | "catalog";

export interface Period {
  from: string; // YYYY-MM-DD inclusive
  to: string; // YYYY-MM-DD inclusive
}

/** One item of the universe: a listed asset (markets), a term (trends), a question (prediction), a startup. */
export interface Item {
  id: string; // e.g. "NVDA", "term:vibe-coding"
  label: string; // human-readable name
  theme?: string; // e.g. "AI chips"
}

export interface Benchmark {
  id: string; // e.g. "markets", "mini", "trends"
  name: string; // e.g. "Markets"
  kind: BenchmarkKind;
  status: BenchmarkStatus;
  tier: "free" | "small" | "medium" | "pro";
  description: string;
  universe: Item[];
  dev: Period; // period A: visible, replayable, used for diagnosis
  holdout: Period; // period B: NEVER exposed to the agent outside run_holdout
  stepDays: number; // simulation step in days (7 = weekly)
  creditsPerStepItem: number; // price: credits per (simulated step × item)
  startingCapitalUsd: number; // fictional capital for the curves (markets)
}

// ---------- Agent under test: editable configuration (autopilot) ----------

/** The ONLY parameters an agent (or the autopilot) can change. Never executed code. */
export interface AgentConfig {
  agentId: string;
  version: number; // incremented on every update_config
  model: "deepseek-4-1-flash-1017" | "glm-5-4" | "kimi-k3-1-pro"; // allowed Verda models
  systemPrompt: string;
  preferDomains: string[];
  avoidDomains: string[];
  maxToolCallsPerStep: number; // research budget per simulated step (1-12)
  requireProof: boolean; // if true, the agent must not submit a decision without proof
  minConfidence: number; // 0..1; below this, the agent stays out (flat)
}

export type AgentConfigPatch = Partial<Omit<AgentConfig, "agentId" | "version">>;

// ---------- Run (HARNESS orchestrates, MONEY bills) ----------

export type RunKind = "dev" | "holdout";
export type RunStatus = "reserved" | "running" | "scoring" | "done" | "failed";

export interface RunRequest {
  benchmarkId: string;
  kind: RunKind; // "holdout": once per config version (see ARCHITECTURE §6.3)
  agent:
    | { mode: "hosted"; agentId: string; configVersion?: number } // our demo agent or a no-code agent
    | { mode: "external"; agentId: string; label?: string }; // customer agent, driven via next_step (MCP/HTTP)
  idempotencyKey: string; // supplied by the caller; same key = same run, never charged twice
}

export interface Run {
  id: string;
  accountId: string;
  request: RunRequest;
  status: RunStatus;
  period: Period; // dev or holdout depending on kind
  steps: string[]; // simulated dates, in order
  currentStep: number;
  creditsReserved: number;
  creditsCharged: number; // final after settle
  attempt: number; // dev run number in this lineage (agentId × benchmark), for the penalty
  createdAt: string;
  finishedAt?: string;
  error?: string;
}

// ---------- Sandbox (TIME) ----------

export type ToolName = "search" | "fetch" | "now" | "submit_decision";

export interface SandboxPage {
  url: string;
  title: string;
  snippet: string;
  capturedAt: string | null; // Keenable capture (Time Machine) or acquired_at (fallback)
  publishedAt: string | null; // indicative only, never proof of a date
  content?: string; // present after fetch (page version on the simulated day)
}

/** One log line: every tool call of the agent under test. */
export interface ToolCall {
  id: string;
  runId: string;
  simDate: string;
  tool: ToolName;
  args: Record<string, unknown>;
  returnedUrls: string[]; // what the agent SAW (search) or READ (fetch)
  blockedFuture: number; // results/pages dropped because captured after simDate, or not_captured at simDate
  cost: Cost;
  at: string;
}

export interface Proof {
  url: string;
  quote: string; // exact excerpt quoted by the agent
}

export type Side = "long" | "short" | "flat";

export interface Decision {
  id: string;
  runId: string;
  simDate: string;
  itemId: string;
  side: Side;
  confidence: number; // 0..1
  proofs: Proof[];
  rationale: string;
  at: string;
}

export type ProofStatus =
  | "ok"
  | "captured_after_d" // page captured only after the simulated date
  | "not_in_index" // URL not found at the simulated date (invented?)
  | "not_supported" // the page does not say what the agent claims
  | "entity_born_after_d"; // the rationale cites something first captured later

export interface ProofCheck {
  decisionId: string;
  url: string;
  status: ProofStatus;
  detail?: string; // e.g. "first capture 2025-02-18"
}

// ---------- Score and report (HARNESS; diagnosis by TIME) ----------

export interface EquityPoint {
  simDate: string;
  rawUsd: number; // every decision
  provenUsd: number; // decisions without a valid proof set to flat
  marketUsd?: number; // reference: equal-weight buy-and-hold of the whole universe (markets benchmarks)
}

export interface Counters {
  decisions: number; // non-flat decisions
  hits: number;
  provenDecisions: number; // at least one "ok" proof and no cheating proof
  lookedIntoFuture: number; // sum of ToolCall.blockedFuture
  cheated: number; // decisions with ≥1 captured_after_d or entity_born_after_d proof
  memoryOnly: number; // non-flat decisions without any ok proof
  invented: number; // not_in_index or not_supported proofs
}

export type DiagnosisKind =
  | "memory_not_evidence"
  | "never_searched"
  | "seen_not_opened"
  | "read_and_ignored"
  | "bad_timing"; // optional (outside the minimal scope)

export interface DiagnosisEntry {
  decisionId: string;
  itemId: string;
  simDate: string;
  kind: DiagnosisKind;
  evidenceUrl?: string; // page from before simDate that pointed to the right side
  evidenceCapturedAt?: string;
  evidenceNote?: string; // TIME: one sentence, why that page pointed to the right side (hindsight judge)
}

export interface Recommendation {
  title: string; // e.g. "Add official filings to sources"
  why: string; // link with the diagnosis
  patch: AgentConfigPatch; // applied as is by the autopilot
  estimatedFlips: number; // losing decisions it could have flipped (estimate)
}

export interface Report {
  runId: string;
  benchmarkId: string;
  kind: RunKind;
  agentId: string;
  configVersion?: number;
  period: Period;
  equity: EquityPoint[];
  rawReturnPct: number;
  provenReturnPct: number;
  marketReturnPct?: number; // reference: equal-weight buy-and-hold of the universe over the same steps
  score: number; // 0..100, formula in ARCHITECTURE §7.2
  attemptPenalty: number; // points removed (holdout only)
  counters: Counters;
  bySource: { domain: string; decisions: number; hitRate: number }[];
  calibration: { bucket: string; predicted: number; actual: number; n: number }[];
  diagnosis: DiagnosisEntry[]; // empty for a holdout run (nothing is learned from the hidden period)
  recommendations: Recommendation[]; // max 3, empty for a holdout
  cost: Cost;
  creditsCharged: number;
  certificate: Certificate;
  sources?: SourcesRunDetail; // benchmarks of kind "sources" only (HARNESS): one row per question
}

/** Per-question result of a trend-sources run (HARNESS, src/bench/sources-agent.ts). */
export interface SourcesRunDetail {
  method: string; // the research method the config maps to
  questions: {
    trendId: string;
    label: string;
    asOf: string; // D
    referenceDate: string; // M
    sourceScore: number;
    recallSeen: number;
    recallOpened: number;
    recallCited: number;
    precision: number;
    leadDays: number | null;
    invented: number;
    cited: string[];
    opened: string[];
    seen: number;
    rightPlaces: number;
    error?: string;
  }[];
}

export interface Certificate {
  runId: string;
  summaryHash: string; // sha256 of the canonical JSON { runId, benchmarkId, kind, period, score, counters, rawReturnPct, provenReturnPct, creditsCharged }
  signature: string; // HMAC-SHA256(summaryHash, RUN_SIGNING_SECRET), hex; "" when unsigned
  issuedAt: string;
  unsigned?: string; // why the report could not be signed (e.g. RUN_SIGNING_SECRET is not set); the result is kept
}

// ---------- Autopilot (MONEY) ----------

export interface AutopilotIteration {
  configVersion: number;
  runId: string;
  devScore: number;
  provenReturnPct: number;
  appliedRecommendation?: string; // title of the recommendation applied to produce the next version
  creditsSpent: number;
}

export interface AutopilotSession {
  id: string;
  agentId: string;
  benchmarkId: string;
  status: "running" | "done" | "stopped_budget" | "stopped_no_gain" | "failed";
  maxIterations: number;
  maxCredits: number;
  parallelBranches?: number; // > 1 = each iteration forks N branches (boat VMs or local), ARCHITECTURE §16
  iterations: AutopilotIteration[];
  baselineHoldout?: Report; // v1 on the hidden period (run at the end, like the final version)
  finalHoldout?: Report; // best version on the hidden period
}

// ---------- Money (MONEY, CREEM) ----------

export interface Account {
  id: string;
  kind: "human" | "agent";
  apiKeyHash: string; // sha256 of the hs_… key; the key is never stored in clear
  creemCustomerId?: string;
  creemCreditsAccountId?: string;
  dailySpendCapCredits: number;
  createdAt: string;
}

/** 402 body, identical for humans and agents. */
export interface PaymentRequired {
  error: "insufficient_credits";
  needed: number;
  balance: number;
  checkout_url: string;
}

// ---------- Run event stream (HARNESS emits, MONEY serves as SSE, SHOW renders) ----------

/**
 * One event of a run, in emission order (same `{ type, data }` shape as SHOW's src/app/_fixtures/run.ts).
 * Envelope: `runId`, `seq` (strictly increasing per run, use as SSE `id:`), `at` (real time).
 * Emitted by bench/orchestrator (`onEvent(runId, listener)`); sample: data/demo/fixtures/run-events.sample.json.
 * `step_error`: a step (or one item of it) failed and was closed as flat — never silently dropped.
 */
export type RunEvent = { runId?: string; seq?: number; at?: string } & (
  | { type: "status"; data: { status: RunStatus; currentStep: number; simDate: string; error?: string } }
  | { type: "tool_call"; data: ToolCall }
  | { type: "decision"; data: Decision }
  | { type: "proof_check"; data: ProofCheck }
  | { type: "equity"; data: EquityPoint }
  | { type: "step_error"; data: { simDate: string; itemId?: string; error: string } }
  | { type: "report"; data: Report }
);

export type RunEventType = RunEvent["type"];
