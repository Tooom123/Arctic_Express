/**
 * Recommendations (owner: track TIME). ARCHITECTURE §8.3: Kimi K3.1 Pro → at most 3 Recommendation objects,
 * validated with zod; patches outside AgentConfigPatch or out of bounds are rejected.
 */
import type { AgentConfig, Recommendation, Report } from "@/contracts/types";

export async function recommend(_config: AgentConfig, _report: Report): Promise<Recommendation[]> {
  throw new Error("TODO(TIME)");
}
