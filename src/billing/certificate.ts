/**
 * Signed run certificate (owner: M3). ARCHITECTURE §9.4: sha256 of the canonical summary JSON,
 * HMAC-SHA256 with RUN_SIGNING_SECRET. Public check: GET /api/v1/certificates/:runId.
 */
import type { Certificate, Report } from "@/contracts/types";

export function signReport(_r: Omit<Report, "certificate">): Certificate {
  throw new Error("TODO(M3)");
}
