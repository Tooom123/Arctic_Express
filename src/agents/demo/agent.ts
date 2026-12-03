/**
 * Demo agent (owner: track HARNESS). ARCHITECTURE §5. Runs one simulated step for a hosted AgentConfig:
 * system prompt + simulated date + universe, OpenAI-format tools (now, search, fetch, submit_decision) on Verda,
 * at most maxToolCallsPerStep calls, ends when every item has a decision. Also runs "no-code" agents.
 */
import type { AgentConfig } from "@/contracts/types";
import type { RunContext } from "@/sandbox/tools";

export async function runStep(_config: AgentConfig, _ctx: RunContext): Promise<void> {
  throw new Error("TODO(HARNESS)");
}
