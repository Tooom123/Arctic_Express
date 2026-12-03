import { describe, expect, it } from "vitest";
import { byMonth, changepoint, cutoffInterval, isKnown, isWrong, wilson } from "./memory-curve";

const ans = (month: string, pTrue: number, pFoil: number) => ({ eventId: month + pTrue + pFoil + Math.random(), month, eventDate: month + "-10", model: "m", condition: "plain" as const, pTrue, pFoil });

describe("memory curve statistics", () => {
  it("known and wrong are symmetric around the margin", () => {
    expect(isKnown({ pTrue: 90, pFoil: 10 })).toBe(true);
    expect(isWrong({ pTrue: 10, pFoil: 90 })).toBe(true);
    expect(isKnown({ pTrue: 55, pFoil: 50 })).toBe(false);
    expect(isWrong({ pTrue: 55, pFoil: 50 })).toBe(false);
  });
  it("wilson interval", () => {
    expect(wilson(0, 19)).toEqual([0, 16.8]);
    expect(wilson(0, 0)).toEqual([0, 100]);
  });
  it("finds the step and its interval", () => {
    const months = ["2024-01", "2024-02", "2024-03", "2024-04", "2024-05", "2024-06"];
    const xs = months.flatMap((m, i) => Array.from({ length: 10 }, (_, k) => (i < 3 && k < 8 ? ans(m, 95, 5) : ans(m, 50, 50))));
    const c = changepoint(xs);
    expect(c.cutoff).toBe("2024-03");
    expect(c.before.rate).toBeCloseTo(0.8);
    expect(c.after.rate).toBe(0);
    expect(cutoffInterval(xs, 100)).toEqual(["2024-03", "2024-03"]);
    expect(byMonth(xs)[0]).toMatchObject({ month: "2024-01", n: 10, known: 8 });
  });
  it("no drop, no cutoff", () => {
    expect(changepoint([ans("2024-01", 50, 50), ans("2024-02", 95, 5)]).cutoff).toBeNull();
  });
});
