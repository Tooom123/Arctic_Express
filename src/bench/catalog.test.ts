import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getBenchmarkSync, listPublicBenchmarks, getPrices, estimateCredits } from "./catalog";
import { stepDates } from "./dates";
import { reportSchema, runEventSchema } from "./schemas";

describe("catalog", () => {
  it("loads and validates every benchmark; the public listing hides the holdout", async () => {
    const list = await listPublicBenchmarks();
    const ids = list.map((b) => b.id);
    expect(ids).toEqual(expect.arrayContaining(["mini", "markets", "markets-pro", "prediction-markets", "startups"]));
    expect(list[0]!.status).toBe("live");
    for (const b of list) {
      expect(JSON.stringify(b.holdout)).not.toMatch(/\d{4}-\d{2}-\d{2}/);
      expect(b.holdout.hidden).toBe(true);
    }
  });

  it("step counts match the spec (markets 13 dev / 8 holdout, mini 4 / 4)", () => {
    const m = getBenchmarkSync("markets")!;
    expect(stepDates(m.dev, 7)).toHaveLength(13);
    expect(stepDates(m.holdout, 7)).toHaveLength(8);
    const mini = getBenchmarkSync("mini")!;
    expect(stepDates(mini.dev, 7)).toHaveLength(4);
    expect(stepDates(mini.holdout, 7)).toHaveLength(4);
    expect(estimateCredits(mini, "dev")).toBe(20);
    expect(estimateCredits(m, "dev")).toBe(260);
  });

  it("trends is live: 12 terms, 8 dev and 4 holdout two-week steps, attention for every grid date", () => {
    const t = getBenchmarkSync("trends")!;
    expect(t.status).toBe("live");
    expect(t.universe).toHaveLength(12);
    expect(stepDates(t.dev, t.stepDays)).toHaveLength(8);
    expect(stepDates(t.holdout, t.stepDays)).toHaveLength(4);
    expect(getPrices("trends").get("2025-03-01")!.get("term:labubu")).toBeGreaterThan(0);
  });

  it("has a positive price for every grid date", () => {
    const p = getPrices("markets");
    expect(p.get("2025-07-01")!.get("NVDA")).toBeGreaterThan(0);
    expect(p.get("2025-11-26")!.get("ETH-USD")).toBeGreaterThan(0);
  });
});

describe("demo fixtures", () => {
  it("report.sample.json is a valid Report", () => {
    reportSchema.parse(JSON.parse(readFileSync("data/demo/fixtures/report.sample.json", "utf8")));
  });
  it("run-events.sample.json holds valid events with increasing seq", () => {
    const f = JSON.parse(readFileSync("data/demo/fixtures/run-events.sample.json", "utf8"));
    let last = 0;
    for (const e of f.events) {
      runEventSchema.parse(e);
      expect(e.seq).toBeGreaterThan(last);
      last = e.seq;
    }
    const types = new Set(f.events.map((e: { type: string }) => e.type));
    for (const t of ["status", "tool_call", "decision", "proof_check", "equity", "report"]) expect(types.has(t)).toBe(true);
  });
});
