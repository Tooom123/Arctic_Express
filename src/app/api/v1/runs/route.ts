/**
 * POST /api/v1/runs  RunRequest → 202 { runId } | 402 PaymentRequired | 404 | 409 | 429  (MONEY, §11)
 * GET  /api/v1/runs  → the caller's runs, newest first.
 */
import type { RunRequest } from "@/contracts/types";
import { runsOfAccount, startRun } from "@/api/runs";
import { body, err, handle, json, requireAccount } from "@/api/http";

function validate(b: Partial<RunRequest> | null): RunRequest | string {
  if (!b || typeof b !== "object") return "invalid_json";
  if (typeof b.benchmarkId !== "string") return "benchmarkId required";
  if (b.kind !== "dev" && b.kind !== "holdout") return "kind must be dev or holdout";
  if (typeof b.idempotencyKey !== "string" || b.idempotencyKey.length < 4 || b.idempotencyKey.length > 128) return "idempotencyKey required (4-128 chars)";
  const ag = b.agent as RunRequest["agent"] | undefined;
  if (!ag || typeof ag.agentId !== "string" || (ag.mode !== "hosted" && ag.mode !== "external")) return "agent { mode: hosted|external, agentId } required";
  return b as RunRequest;
}

export const POST = handle(async (req: Request) => {
  const a = await requireAccount(req);
  if (a instanceof Response) return a;
  const r = validate(await body<Partial<RunRequest>>(req));
  if (typeof r === "string") return err(400, "invalid_request", r);
  const res = await startRun(a, r);
  if (res.status === 202) return json({ runId: res.runId, reserved: res.reserved, existing: res.existing, sample: res.sample }, 202);
  return json(res.body, res.status);
});

export const GET = handle(async (req: Request) => {
  const a = await requireAccount(req);
  if (a instanceof Response) return a;
  return json(runsOfAccount(a.id));
});
