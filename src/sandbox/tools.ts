/**
 * Sandbox tools (owner: track TIME). ARCHITECTURE §4.1-4.3. What the agent under test is allowed to call.
 * Every call writes a ToolCall (log + SSE). The step budget (maxToolCallsPerStep) is enforced here.
 * Time Machine mode vs fallback mode: KEENABLE_TIME_MACHINE_ENABLED. Defense in depth: drop capturedAt > simDate.
 */
import type { Decision, Proof, SandboxPage, Side } from "@/contracts/types";

export interface RunContext {
  runId: string;
  simDate: string; // YYYY-MM-DD
  universe: string[]; // allowed itemIds
  remainingToolCalls: number;
  keenableKey?: string; // external agent's own key (never stored)
}

export async function now(ctx: RunContext): Promise<{ simDate: string }> {
  return { simDate: ctx.simDate };
}

export async function search(_ctx: RunContext, _query: string, _maxResults = 10): Promise<SandboxPage[]> {
  throw new Error("TODO(TIME)");
}

export async function fetch(_ctx: RunContext, _url: string): Promise<SandboxPage> {
  throw new Error("TODO(TIME)");
}

export async function submitDecision(
  _ctx: RunContext,
  _d: { itemId: string; side: Side; confidence: number; proofs: Proof[]; rationale: string },
): Promise<Pick<Decision, "id">> {
  throw new Error("TODO(TIME)");
}
