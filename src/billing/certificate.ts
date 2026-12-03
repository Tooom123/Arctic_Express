/**
 * Signed run certificate (owner: MONEY). ARCHITECTURE §9.4:
 * summaryHash = sha256(canonical JSON of the summary, keys sorted); signature = HMAC-SHA256(summaryHash, RUN_SIGNING_SECRET).
 * Public check: GET /api/v1/certificates/:runId → { valid, summary }.
 */
import crypto from "node:crypto";
import type { Certificate, Report } from "@/contracts/types";
import { config } from "@/lib/config";
import { billingDb, nowIso } from "./store";

export type CertSummary = Pick<
  Report,
  "runId" | "benchmarkId" | "kind" | "period" | "score" | "counters" | "rawReturnPct" | "provenReturnPct" | "creditsCharged"
>;

/** JSON with object keys sorted at every level (stable across machines). */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

export function summaryOf(r: Omit<Report, "certificate">): CertSummary {
  const { runId, benchmarkId, kind, period, score, counters, rawReturnPct, provenReturnPct, creditsCharged } = r;
  return { runId, benchmarkId, kind, period, score, counters, rawReturnPct, provenReturnPct, creditsCharged };
}

function secret(): string {
  if (!config.RUN_SIGNING_SECRET) throw new Error("RUN_SIGNING_SECRET is not set");
  return config.RUN_SIGNING_SECRET;
}

export function hashSummary(s: CertSummary): string {
  return crypto.createHash("sha256").update(canonicalJson(s)).digest("hex");
}

export function signHash(summaryHash: string): string {
  return crypto.createHmac("sha256", secret()).update(summaryHash).digest("hex");
}

/** Signs and stores the certificate of a finished run. */
export function signReport(r: Omit<Report, "certificate">): Certificate {
  const summary = summaryOf(r);
  const summaryHash = hashSummary(summary);
  const cert: Certificate = { runId: r.runId, summaryHash, signature: signHash(summaryHash), issuedAt: nowIso() };
  billingDb()
    .prepare(
      `INSERT OR REPLACE INTO billing_certificates (run_id, summary, summary_hash, signature, issued_at) VALUES (?, ?, ?, ?, ?)`,
    )
    .run(cert.runId, canonicalJson(summary), cert.summaryHash, cert.signature, cert.issuedAt);
  return cert;
}

/**
 * Signs if it can; otherwise returns an explicitly unsigned certificate with the reason. A missing RUN_SIGNING_SECRET
 * must never block or lose a finished run (it used to leave runs in "scoring").
 */
export function certify(r: Omit<Report, "certificate">): Certificate {
  try {
    return signReport(r);
  } catch (e) {
    return { runId: r.runId, summaryHash: hashSummary(summaryOf(r)), signature: "", issuedAt: nowIso(), unsigned: (e as Error).message };
  }
}

/** Verifies a stored certificate: the hash matches the summary and the signature matches the hash. */
export function verifyCertificate(runId: string): { valid: boolean; summary?: CertSummary; certificate?: Certificate } {
  const row = billingDb().prepare(`SELECT * FROM billing_certificates WHERE run_id = ?`).get(runId) as
    | { run_id: string; summary: string; summary_hash: string; signature: string; issued_at: string }
    | undefined;
  if (!row) return { valid: false };
  const summary = JSON.parse(row.summary) as CertSummary;
  const hashOk = hashSummary(summary) === row.summary_hash;
  const expected = signHash(row.summary_hash);
  const sigOk =
    expected.length === row.signature.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(row.signature));
  return {
    valid: hashOk && sigOk,
    summary,
    certificate: { runId: row.run_id, summaryHash: row.summary_hash, signature: row.signature, issuedAt: row.issued_at },
  };
}
