/**
 * Regression: a missing RUN_SIGNING_SECRET used to leave finished runs stuck in "scoring". certify() must never throw:
 * it signs when it can, otherwise it returns an explicitly unsigned certificate with the reason, and the run finishes.
 */
import { afterEach, describe, expect, it } from "vitest";
import type { Report } from "@/contracts/types";
import { config } from "@/lib/config";
import { certify, hashSummary, summaryOf, verifyCertificate } from "./certificate";

const saved = config.RUN_SIGNING_SECRET;
afterEach(() => {
  config.RUN_SIGNING_SECRET = saved;
});

const report = (runId: string): Omit<Report, "certificate"> =>
  ({
    runId,
    benchmarkId: "mini",
    kind: "dev",
    agentId: "demo",
    period: { from: "2025-09-02", to: "2025-09-30" },
    equity: [],
    rawReturnPct: 4.2,
    provenReturnPct: 4.2,
    score: 68,
    attemptPenalty: 0,
    counters: { decisions: 14, hits: 9, provenDecisions: 14, lookedIntoFuture: 0, cheated: 0, memoryOnly: 0, invented: 0 },
    bySource: [],
    calibration: [],
    diagnosis: [],
    recommendations: [],
    cost: { keenableUsd: 0.16, llmUsd: 0.05, totalUsd: 0.21 },
    creditsCharged: 20,
  }) as Omit<Report, "certificate">;

describe("certify", () => {
  it("without RUN_SIGNING_SECRET: no throw, explicitly unsigned with the reason, summary hash still computed", () => {
    config.RUN_SIGNING_SECRET = "";
    const r = report("run_test_unsigned");
    const c = certify(r);
    expect(c.signature).toBe("");
    expect(c.unsigned).toMatch(/RUN_SIGNING_SECRET/);
    expect(c.summaryHash).toBe(hashSummary(summaryOf(r)));
    expect(c.issuedAt.length).toBeGreaterThanOrEqual(10);
  });

  it("with RUN_SIGNING_SECRET: signed and verifiable", () => {
    config.RUN_SIGNING_SECRET = "test-secret";
    const c = certify(report("run_test_signed"));
    expect(c.unsigned).toBeUndefined();
    expect(c.signature).toMatch(/^[0-9a-f]{64}$/);
    expect(verifyCertificate("run_test_signed").valid).toBe(true);
  });
});
