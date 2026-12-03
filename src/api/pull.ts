/**
 * External agents in pull mode (MONEY routes, HARNESS logic). ARCHITECTURE §6.2.
 * The routes delegate to these orchestrator exports when HARNESS provides them:
 *   nextStep(runId) → { simDate, universe, remainingToolCalls } | { done: true }
 *   callTool(runId, tool, args, keenableKey?) → tool result (sandbox, track TIME)
 *   endStep(runId) → { ok: true }
 * Until then the routes answer 501 not_ready.
 */
import * as orchestrator from "@/bench/orchestrator";
import type { Account } from "@/contracts/types";
import { getRunRecord } from "./runs";
import { err, json } from "./http";

type Fn = (...args: unknown[]) => Promise<unknown>;
const fn = (name: string): Fn | undefined => (orchestrator as unknown as Record<string, unknown>)[name] as Fn | undefined;

export async function delegate(account: Account, runId: string, name: "nextStep" | "callTool" | "endStep", ...args: unknown[]) {
  const rec = getRunRecord(runId);
  if (!rec) return err(404, "unknown_run");
  if (rec.accountId !== account.id) return err(403, "not_your_run");
  if (rec.run.request.agent.mode !== "external") return err(409, "run_is_hosted");
  const f = fn(name);
  if (!f) return err(501, "not_ready", `orchestrator.${name} is not implemented yet`);
  try {
    const out = (await f(runId, ...args)) as Record<string, unknown> | undefined;
    // Run over: hand back the signed report (billing settled) instead of the orchestrator's unsigned one, if ready.
    if (out && out.done === true) {
      const signed = getRunRecord(runId)?.report;
      if (signed) return json({ ...out, report: signed });
    }
    return json(out);
  } catch (e) {
    const m = (e as Error).message ?? String(e);
    if (/^TODO/.test(m)) return err(501, "not_ready", m);
    if (/budget/i.test(m)) return err(429, "step_budget_exhausted", m);
    return err(400, "tool_error", m);
  }
}
