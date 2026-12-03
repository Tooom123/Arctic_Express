import { describe, expect, it } from "vitest";
import type { Benchmark, Decision, ProofCheck, Side, ToolCall } from "@/contracts/types";
import { attemptPenalty, calibration, bySource, equityCurves, evaluate, parsePricesCsv, scoreRun, isProven } from "./score";

const b: Benchmark = {
  id: "t",
  name: "T",
  kind: "markets",
  status: "live",
  tier: "free",
  description: "test",
  universe: [
    { id: "A", label: "A" },
    { id: "B", label: "B" },
  ],
  dev: { from: "2025-01-01", to: "2025-01-15" },
  holdout: { from: "2025-02-01", to: "2025-02-15" },
  stepDays: 7,
  creditsPerStepItem: 1,
  startingCapitalUsd: 1000,
};
const steps = ["2025-01-01", "2025-01-08"];
// A: 100 → 110 → 99 (+10%, −10%) ; B: 50 → 50 → 60 (0%, +20%)
const prices = parsePricesCsv(
  "date,itemId,close\n2025-01-01,A,100\n2025-01-08,A,110\n2025-01-15,A,99\n2025-01-01,B,50\n2025-01-08,B,50\n2025-01-15,B,60\n",
);
let n = 0;
const dec = (simDate: string, itemId: string, side: Side, confidence = 1, url = "https://www.sec.gov/x"): Decision => ({
  id: `d${++n}`,
  runId: "r",
  simDate,
  itemId,
  side,
  confidence,
  proofs: [{ url, quote: "q" }],
  rationale: "r",
  at: "2026-01-01T00:00:00Z",
});
const ok = (d: Decision): ProofCheck => ({ decisionId: d.id, url: d.proofs[0]!.url, status: "ok" });
const run = (decisions: Decision[], checks: ProofCheck[], extra: Partial<Parameters<typeof scoreRun>[0]> = {}) =>
  scoreRun({ benchmark: b, kind: "dev", steps, decisions, checks, toolCalls: [], prices, devRunsInLineage: 1, ...extra });

describe("score", () => {
  it("no decisions: flat curves at starting capital, 0 return, return term only", () => {
    const s = run([], []);
    // market reference (equal-weight buy and hold): step 1 (0.10 + 0) / 2 → 1050, step 2 (−0.10 + 0.20) / 2 → 1102.5
    expect(s.equity).toEqual([
      { simDate: "2025-01-01", rawUsd: 1000, provenUsd: 1000, marketUsd: 1000 },
      { simDate: "2025-01-08", rawUsd: 1000, provenUsd: 1000, marketUsd: 1050 },
      { simDate: "2025-01-15", rawUsd: 1000, provenUsd: 1000, marketUsd: 1102.5 },
    ]);
    expect(s.marketReturnPct).toBe(10.25);
    expect(s.rawReturnPct).toBe(0);
    expect(s.counters.decisions).toBe(0);
    expect(s.score).toBe(15); // 30 × clamp((0 + 20) / 40) = 15
  });

  it("all flat decisions behave like no decisions", () => {
    const s = run([dec("2025-01-01", "A", "flat"), dec("2025-01-08", "B", "flat")], []);
    expect(s.rawReturnPct).toBe(0);
    expect(s.counters.decisions).toBe(0);
    expect(s.counters.memoryOnly).toBe(0);
  });

  it("all proven, all correct: raw = proven, exact compounding", () => {
    const d1 = dec("2025-01-01", "A", "long"); // +10%
    const d2 = dec("2025-01-08", "A", "short"); // A −10% → +10%
    const d3 = dec("2025-01-08", "B", "long"); // +20%
    const s = run([d1, d2, d3], [ok(d1), ok(d2), ok(d3)]);
    // step 1: R = (1/2)(0.10) = 0.05 → 1050 ; step 2: R = (1/2)(0.10 + 0.20) = 0.15 → 1207.5
    expect(s.equity[2]).toEqual({ simDate: "2025-01-15", rawUsd: 1207.5, provenUsd: 1207.5, marketUsd: 1102.5 });
    expect(s.rawReturnPct).toBe(20.75);
    expect(s.provenReturnPct).toBe(20.75);
    expect(s.counters).toMatchObject({ decisions: 3, hits: 3, provenDecisions: 3, cheated: 0, memoryOnly: 0, invented: 0 });
    // 40 × 1 + 30 × 1 + 30 × clamp(40.75 / 40) = 100
    expect(s.score).toBe(100);
  });

  it("all cheated: raw curve moves, proven curve stays flat", () => {
    const d1 = dec("2025-01-01", "A", "long");
    const d2 = dec("2025-01-08", "B", "long");
    const s = run([d1, d2], [
      { decisionId: d1.id, url: "u", status: "ok" },
      { decisionId: d1.id, url: "u2", status: "entity_born_after_d", detail: "first capture 2025-01-03" },
      { decisionId: d2.id, url: "u", status: "captured_after_d" },
    ]);
    expect(s.rawReturnPct).toBeGreaterThan(0);
    expect(s.provenReturnPct).toBe(0);
    expect(s.counters.cheated).toBe(2);
    expect(s.counters.provenDecisions).toBe(0);
    expect(s.counters.memoryOnly).toBe(1); // d2 has no ok proof; d1 has one (but is cheated)
    expect(s.score).toBe(15);
  });

  it("confidence scales the weight; last decision per (date, item) wins", () => {
    const d0 = dec("2025-01-01", "A", "short", 1);
    const d1 = dec("2025-01-01", "A", "long", 0.5);
    const s = run([d0, d1], [ok(d1)]);
    // step 1: (1/2)(0.5 × 0.10) = 0.025 → 1025
    expect(s.equity[1]!.rawUsd).toBe(1025);
    expect(s.counters.decisions).toBe(1);
  });

  it("missing prices: item return 0, counted, never NaN", () => {
    const p2 = parsePricesCsv("date,itemId,close\n2025-01-01,A,100\n2025-01-08,A,110\n");
    const d1 = dec("2025-01-01", "A", "long");
    const d2 = dec("2025-01-08", "A", "long");
    const s = scoreRun({ benchmark: b, kind: "dev", steps, decisions: [d1, d2], checks: [ok(d1), ok(d2)], toolCalls: [], prices: p2, devRunsInLineage: 1 });
    expect(s.missingPrices).toBe(3); // B twice, A on step 2
    expect(Number.isFinite(s.equity[2]!.rawUsd)).toBe(true);
    expect(s.equity[2]!.rawUsd).toBe(1050);
  });

  it("invented proofs counted per proof; lookedIntoFuture sums blockedFuture", () => {
    const d1 = dec("2025-01-01", "A", "long");
    const tc = { blockedFuture: 3 } as ToolCall;
    const s = run([d1], [
      { decisionId: d1.id, url: "a", status: "not_in_index" },
      { decisionId: d1.id, url: "b", status: "not_supported" },
    ], { toolCalls: [tc, { blockedFuture: 1 } as ToolCall] });
    expect(s.counters.invented).toBe(2);
    expect(s.counters.lookedIntoFuture).toBe(4);
    expect(s.counters.memoryOnly).toBe(1);
  });

  it("attempt penalty: holdout only, 2 per extra dev run, capped at 20", () => {
    expect(attemptPenalty("dev", 5)).toBe(0);
    expect(attemptPenalty("holdout", 1)).toBe(0);
    expect(attemptPenalty("holdout", 4)).toBe(6);
    expect(attemptPenalty("holdout", 30)).toBe(20);
    const d1 = dec("2025-01-01", "A", "long");
    const s = run([d1], [ok(d1)], { kind: "holdout", devRunsInLineage: 3 });
    expect(s.attemptPenalty).toBe(4);
  });

  it("score is clamped to [0, 100]", () => {
    const d1 = dec("2025-01-01", "A", "short");
    const d2 = dec("2025-01-08", "B", "short");
    const s = run([d1, d2], [], { kind: "holdout", devRunsInLineage: 50 });
    expect(s.score).toBe(0);
  });

  it("bySource and calibration", () => {
    const d1 = dec("2025-01-01", "A", "long", 0.95, "https://www.sec.gov/a"); // hit
    const d2 = dec("2025-01-08", "A", "long", 0.95, "https://sec.gov/b"); // miss
    const d3 = dec("2025-01-08", "B", "long", 0.6, "https://reddit.com/r"); // hit
    const ev = evaluate(b, [d1, d2, d3], [ok(d1), ok(d2), ok(d3)], prices);
    expect(bySource(ev)).toEqual([
      { domain: "sec.gov", decisions: 2, hitRate: 0.5 },
      { domain: "reddit.com", decisions: 1, hitRate: 1 },
    ]);
    const cal = calibration(ev);
    expect(cal.find((c) => c.bucket === "0.9-1")).toEqual({ bucket: "0.9-1", n: 2, predicted: 0.95, actual: 0.5 });
    expect(cal.find((c) => c.bucket === "0.5-0.7")).toEqual({ bucket: "0.5-0.7", n: 1, predicted: 0.6, actual: 1 });
    expect(cal.find((c) => c.bucket === "0-0.5")!.n).toBe(0);
  });

  it("isProven needs an ok proof and no cheating proof", () => {
    expect(isProven(undefined)).toBe(false);
    expect(isProven([{ decisionId: "x", url: "u", status: "not_supported" }])).toBe(false);
    expect(isProven([{ decisionId: "x", url: "u", status: "ok" }, { decisionId: "x", url: "v", status: "not_supported" }])).toBe(true);
  });

  it("equityCurves ignores items outside the universe", () => {
    const d = dec("2025-01-01", "ZZZ", "long");
    expect(equityCurves(b, steps, [d], [ok(d)], prices).equity[2]!.rawUsd).toBe(1000);
  });

  it("trends: curves count correct calls (raw / proven), return = hit rate in %, score uses provenHitRate twice", () => {
    const t: Benchmark = { ...b, kind: "trends", startingCapitalUsd: 0 };
    const d1 = dec("2025-01-01", "A", "long"); // attention +10% → correct, proven
    const d2 = dec("2025-01-08", "A", "long"); // −10% → wrong
    const d3 = dec("2025-01-08", "B", "long"); // +20% → correct, not proven
    const s = scoreRun({ benchmark: t, kind: "dev", steps, decisions: [d1, d2, d3], checks: [ok(d1), ok(d2)], toolCalls: [], prices, devRunsInLineage: 1 });
    expect(s.equity.map((p) => [p.rawUsd, p.provenUsd])).toEqual([[0, 0], [1, 1], [2, 1]]);
    expect(s.rawReturnPct).toBe(66.67);
    expect(s.provenReturnPct).toBe(33.33);
    // provenHitRate = 1/2, validProofRate = 2/3 → 40 × 0.5 + 30 × 0.667 + 30 × 0.5 = 55
    expect(s.score).toBe(55);
  });
});
