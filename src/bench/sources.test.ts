import { describe, expect, it } from "vitest";
import { isHeldOut, normUrl, recall, scoreQuestion, type Place } from "./sources";

const P = (url: string, leadDays: number, capturedAt = "2023-12-01T00:00:00Z"): Place => ({ trendId: "t", url, domain: new URL(url).hostname, type: "web", capturedAt, leadDays });
const truth = [P("https://www.reddit.com/r/games/a", 100), P("https://blog.example.com/early", 50)];

describe("trend-sources scoring", () => {
  it("normalizes URLs (scheme, www, trailing slash, query)", () => {
    expect(normUrl("https://www.Reddit.com/r/games/a/?utm=1")).toBe("reddit.com/r/games/a");
  });

  it("earliness-weighted recall: exact page 1, same domain 0.5, earliest place weighs more", () => {
    expect(recall(truth, ["https://reddit.com/r/games/a"])).toBeCloseTo(1 / 1.75); // w = 1 and 0.75
    expect(recall(truth, ["https://blog.example.com/early"])).toBeCloseTo(0.75 / 1.75);
    expect(recall(truth, ["https://reddit.com/r/other"])).toBeCloseTo(0.5 / 1.75);
    expect(recall(truth, [])).toBe(0);
  });

  it("precision counts invented URLs and judge-approved new sources; lead time from the earliest valid citation", () => {
    const seen = new Map<string, string | null>([
      ["https://reddit.com/r/games/a", "2023-12-01T00:00:00Z"],
      ["https://new.example.com/x", "2023-09-01T00:00:00Z"],
      ["https://late.example.com/y", "2024-01-20T00:00:00Z"],
    ]);
    const s = scoreQuestion(
      truth,
      { seen, opened: new Set(["https://reddit.com/r/games/a"]), cited: ["https://reddit.com/r/games/a", "https://new.example.com/x", "https://late.example.com/y", "https://invented.example.com/z"] },
      "2024-01-01",
      "2024-01-15",
      () => true,
    );
    expect(s.invented).toBe(1);
    expect(s.validCited).toBe(2); // the late page was captured after D
    expect(s.precision).toBeCloseTo(0.5);
    expect(s.newValid).toEqual(["https://new.example.com/x"]);
    expect(s.leadDays).toBe(136); // 2023-09-01 → 2024-01-15
    expect(s.sourceScore).toBeGreaterThan(0);
  });

  it("held-out split is deterministic and roughly one in three", () => {
    const ids = Array.from({ length: 300 }, (_, i) => `trend-${i}`);
    const n = ids.filter(isHeldOut).length;
    expect(n).toBeGreaterThan(70);
    expect(n).toBeLessThan(130);
    expect(isHeldOut("palworld")).toBe(isHeldOut("palworld"));
  });
});
