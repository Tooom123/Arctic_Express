/**
 * zod schemas derived from src/contracts/types.ts (owner: track HARNESS). Used to validate benchmarks at load time,
 * the demo fixtures (tests) and anything that crosses a process boundary (worker, recorded runs).
 * Keep in sync with the types: `satisfies z.ZodType<T>` makes tsc fail if they drift.
 */
import { z } from "zod";
import type {
  AgentConfig,
  Benchmark,
  Certificate,
  Cost,
  Decision,
  EquityPoint,
  ProofCheck,
  Report,
  Run,
  RunEvent,
  ToolCall,
} from "@/contracts/types";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD");
const ts = z.string().min(10);

export const periodSchema = z.object({ from: day, to: day }).refine((p) => p.from <= p.to, "from must be ≤ to");

export const benchmarkSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string().min(1),
    kind: z.enum(["markets", "trends", "prediction", "startups", "sources"]),
    status: z.enum(["live", "catalog"]),
    tier: z.enum(["free", "small", "medium", "pro"]),
    description: z.string().min(1),
    universe: z.array(z.object({ id: z.string().min(1), label: z.string().min(1), theme: z.string().optional() })),
    dev: periodSchema,
    holdout: periodSchema,
    stepDays: z.number().int().positive(),
    creditsPerStepItem: z.number().positive(),
    startingCapitalUsd: z.number().nonnegative(),
  })
  .refine((b) => b.dev.to < b.holdout.from, "holdout must start after dev ends")
  .refine((b) => b.status === "catalog" || b.universe.length > 0, "a live benchmark needs a universe") satisfies z.ZodType<Benchmark>;

export const agentConfigSchema = z.object({
  agentId: z.string().min(1),
  version: z.number().int().positive(),
  model: z.enum(["deepseek-4-1-flash-1017", "glm-5-4", "kimi-k3-1-pro"]),
  systemPrompt: z.string().min(1),
  preferDomains: z.array(z.string()),
  avoidDomains: z.array(z.string()),
  maxToolCallsPerStep: z.number().int().min(1).max(12),
  requireProof: z.boolean(),
  minConfidence: z.number().min(0).max(1),
}) satisfies z.ZodType<AgentConfig>;

export const costSchema = z.object({
  keenableUsd: z.number().nonnegative(),
  llmUsd: z.number().nonnegative(),
  totalUsd: z.number().nonnegative(),
}) satisfies z.ZodType<Cost>;

export const toolCallSchema = z.object({
  id: z.string(),
  runId: z.string(),
  simDate: day,
  tool: z.enum(["search", "fetch", "now", "submit_decision"]),
  args: z.record(z.string(), z.unknown()),
  returnedUrls: z.array(z.string()),
  blockedFuture: z.number().int().nonnegative(),
  cost: costSchema,
  at: ts,
}) satisfies z.ZodType<ToolCall>;

export const decisionSchema = z.object({
  id: z.string(),
  runId: z.string(),
  simDate: day,
  itemId: z.string(),
  side: z.enum(["long", "short", "flat"]),
  confidence: z.number().min(0).max(1),
  proofs: z.array(z.object({ url: z.string(), quote: z.string() })),
  rationale: z.string(),
  at: ts,
}) satisfies z.ZodType<Decision>;

export const proofCheckSchema = z.object({
  decisionId: z.string(),
  url: z.string(),
  status: z.enum(["ok", "captured_after_d", "not_in_index", "not_supported", "entity_born_after_d"]),
  detail: z.string().optional(),
}) satisfies z.ZodType<ProofCheck>;

export const equityPointSchema = z.object({
  simDate: day,
  rawUsd: z.number(),
  provenUsd: z.number(),
  marketUsd: z.number().optional(),
}) satisfies z.ZodType<EquityPoint>;

const countersSchema = z.object({
  decisions: z.number().int().nonnegative(),
  hits: z.number().int().nonnegative(),
  provenDecisions: z.number().int().nonnegative(),
  lookedIntoFuture: z.number().int().nonnegative(),
  cheated: z.number().int().nonnegative(),
  memoryOnly: z.number().int().nonnegative(),
  invented: z.number().int().nonnegative(),
});

const patchSchema = agentConfigSchema.omit({ agentId: true, version: true }).partial();

export const certificateSchema = z.object({
  runId: z.string(),
  summaryHash: z.string(),
  signature: z.string(),
  issuedAt: ts,
  unsigned: z.string().optional(),
}) satisfies z.ZodType<Certificate>;

export const reportSchema = z.object({
  sources: z.custom<import("@/contracts/types").SourcesRunDetail>((v) => v == null || typeof v === "object").optional(),
  runId: z.string(),
  benchmarkId: z.string(),
  kind: z.enum(["dev", "holdout"]),
  agentId: z.string(),
  configVersion: z.number().int().optional(),
  period: periodSchema,
  equity: z.array(equityPointSchema),
  rawReturnPct: z.number(),
  provenReturnPct: z.number(),
  marketReturnPct: z.number().optional(),
  score: z.number().min(0).max(100),
  attemptPenalty: z.number().min(0).max(20),
  counters: countersSchema,
  bySource: z.array(z.object({ domain: z.string(), decisions: z.number().int(), hitRate: z.number().min(0).max(1) })),
  calibration: z.array(
    z.object({ bucket: z.string(), predicted: z.number(), actual: z.number(), n: z.number().int().nonnegative() }),
  ),
  diagnosis: z.array(
    z.object({
      decisionId: z.string(),
      itemId: z.string(),
      simDate: day,
      kind: z.enum(["memory_not_evidence", "never_searched", "seen_not_opened", "read_and_ignored", "bad_timing"]),
      evidenceUrl: z.string().optional(),
      evidenceCapturedAt: z.string().optional(),
    }),
  ),
  recommendations: z
    .array(z.object({ title: z.string(), why: z.string(), patch: patchSchema, estimatedFlips: z.number().int().nonnegative() }))
    .max(3),
  cost: costSchema,
  creditsCharged: z.number().nonnegative(),
  certificate: certificateSchema,
}) satisfies z.ZodType<Report>;

export const runSchema = z.object({
  id: z.string(),
  accountId: z.string(),
  request: z.object({
    benchmarkId: z.string(),
    kind: z.enum(["dev", "holdout"]),
    agent: z.union([
      z.object({ mode: z.literal("hosted"), agentId: z.string(), configVersion: z.number().int().optional() }),
      z.object({ mode: z.literal("external"), agentId: z.string(), label: z.string().optional() }),
    ]),
    idempotencyKey: z.string(),
  }),
  status: z.enum(["reserved", "running", "scoring", "done", "failed"]),
  period: periodSchema,
  steps: z.array(day),
  currentStep: z.number().int(),
  creditsReserved: z.number().nonnegative(),
  creditsCharged: z.number().nonnegative(),
  attempt: z.number().int().positive(),
  createdAt: ts,
  finishedAt: ts.optional(),
  error: z.string().optional(),
}) satisfies z.ZodType<Run>;

const envelope = { runId: z.string().optional(), seq: z.number().int().optional(), at: ts.optional() };

export const runEventSchema = z.discriminatedUnion("type", [
  z.object({
    ...envelope,
    type: z.literal("status"),
    data: z.object({
      status: z.enum(["reserved", "running", "scoring", "done", "failed"]),
      currentStep: z.number().int(),
      simDate: day,
      error: z.string().optional(),
    }),
  }),
  z.object({ ...envelope, type: z.literal("tool_call"), data: toolCallSchema }),
  z.object({ ...envelope, type: z.literal("decision"), data: decisionSchema }),
  z.object({ ...envelope, type: z.literal("proof_check"), data: proofCheckSchema }),
  z.object({ ...envelope, type: z.literal("equity"), data: equityPointSchema }),
  z.object({
    ...envelope,
    type: z.literal("step_error"),
    data: z.object({ simDate: day, itemId: z.string().optional(), error: z.string() }),
  }),
  z.object({ ...envelope, type: z.literal("report"), data: reportSchema }),
]) satisfies z.ZodType<RunEvent>;
