/**
 * Proof checking (owner: track TIME). ARCHITECTURE §4.4: exists at D → captured ≤ D → content supports the quote
 * (normalized match, then Flash judge) → no entity born after D (first-seen.ts).
 */
import type { Decision, ProofCheck } from "@/contracts/types";

export async function checkDecision(_d: Decision): Promise<ProofCheck[]> {
  throw new Error("TODO(TIME)");
}
