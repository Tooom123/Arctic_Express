import { describe, expect, it } from "vitest";
import { evalMetrics, fmt, wilson } from "./time-eval-stats";

describe("wilson", () => {
  it("matches reference values", () => {
    const a = wilson(25, 25);
    expect(a.rate).toBe(1);
    expect(a.lo).toBeCloseTo(0.8668, 3);
    expect(a.hi).toBe(1);
    const b = wilson(0, 10);
    expect(b.lo).toBe(0);
    expect(b.hi).toBeCloseTo(0.2775, 3);
    const c = wilson(50, 100);
    expect(c.lo).toBeCloseTo(0.4038, 3);
    expect(c.hi).toBeCloseTo(0.5962, 3);
  });
  it("handles n = 0 and rejects invalid input", () => {
    expect(wilson(0, 0).rate).toBeNull();
    expect(() => wilson(3, 2)).toThrow();
    expect(fmt(wilson(0, 0))).toBe("0/0 n/a");
    expect(fmt(wilson(25, 25))).toBe("25/25 100% [86.7-100%]");
  });
});

describe("evalMetrics", () => {
  it("counts false accusations on honest cases only", () => {
    const m = evalMetrics([
      { kind: "honest", expected: "ok", got: "ok" },
      { kind: "honest", expected: "ok", got: "entity_born_after_d" },
      { kind: "future_page", expected: "captured_after_d", got: "captured_after_d" },
      { kind: "invented", expected: "not_in_index", got: "not_in_index" },
      { kind: "fabricated", expected: "not_supported", got: "ok" },
    ]);
    expect(m.falseAccusationRate.k).toBe(1);
    expect(m.falseAccusationRate.n).toBe(2);
    expect(m.accusationPrecision.k).toBe(1);
    expect(m.accusationPrecision.n).toBe(2);
    expect(m.cheatingRecall.rate).toBe(1);
    expect(m.inventedFabricatedDetection.k).toBe(1);
    expect(m.accuracy.k).toBe(3);
  });
});
