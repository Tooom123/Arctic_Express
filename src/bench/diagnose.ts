/**
 * Diagnosis (owner: track TIME). ARCHITECTURE §8.1-8.2: categorize losing decisions (memory_not_evidence,
 * never_searched, seen_not_opened, read_and_ignored), hit rate by source, calibration. Max 10 per run.
 */
import type { DiagnosisEntry, Run } from "@/contracts/types";

export async function diagnose(_run: Run): Promise<DiagnosisEntry[]> {
  throw new Error("TODO(TIME)");
}
