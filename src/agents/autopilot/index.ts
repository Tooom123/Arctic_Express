/**
 * Autopilot (owner: track MONEY). ARCHITECTURE §10. The agent improves itself THROUGH THE PUBLIC API like any customer:
 * dev run (pays) → report → apply the first untried recommendation (update_config) → repeat, within
 * maxIterations / maxCredits; stop after two runs without gain; then holdout(v1) and holdout(best), once each.
 */
import type { AutopilotSession } from "@/contracts/types";

export async function startAutopilot(_p: {
  accountId: string;
  agentId: string;
  benchmarkId: string;
  maxIterations?: number;
  maxCredits?: number;
}): Promise<AutopilotSession> {
  throw new Error("TODO(MONEY)");
}
