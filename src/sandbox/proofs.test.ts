import { describe, expect, it } from "vitest";
import { quoteMatch } from "./proofs";
import { daysBetween, decideFirstSeen } from "./first-seen";
import type { SandboxPage } from "../contracts/types";

const page =
  "NVIDIA reported record quarterly revenue of $39.3 billion, up 12% from Q3 and up 78% from a year ago. Data Center revenue was $35.6 billion. Blackwell sales exceeded expectations.";

describe("quoteMatch", () => {
  it("exact match ignores case, punctuation and spacing", () => {
    expect(quoteMatch("record quarterly revenue of $39.3   BILLION", page).how).toBe("exact");
  });
  it("elided quotes match when every fragment is on the page", () => {
    expect(quoteMatch("NVIDIA reported record quarterly revenue ... Data Center revenue was $35.6 billion", page).how).toBe("fragments");
    expect(quoteMatch("NVIDIA reported record quarterly revenue … Blackwell sales were cancelled entirely", page).how).toBe("none");
  });
  it("fuzzy match tolerates a small edit in a long quote", () => {
    const m = quoteMatch("reported record quarterly revenue of $39.3 billion, up 12% from Q3 and up 78% from one year ago", page);
    expect(m.how).toBe("fuzzy");
    expect(m.coverage).toBeGreaterThanOrEqual(0.8);
  });
  it("rejects invented claims and never fuzzy-matches short quotes", () => {
    expect(quoteMatch("NVIDIA missed revenue estimates badly this quarter and cut guidance", page).how).toBe("none");
    expect(quoteMatch("revenue was $40 billion", page).how).toBe("none");
    expect(quoteMatch("   ", page).how).toBe("none");
  });
});

const p = (over: Partial<SandboxPage>): SandboxPage => ({
  url: "https://example.com/" + Math.random(),
  title: "",
  snippet: "",
  capturedAt: null,
  publishedAt: null,
  ...over,
});

describe("decideFirstSeen", () => {
  const D = "2025-03-01";
  it("a term mentioned before D is not born after D", () => {
    const before = [p({ snippet: "the Blackwell Ultra roadmap", capturedAt: "2025-02-10T00:00:00Z" })];
    const after = [p({ snippet: "Blackwell Ultra ships", capturedAt: "2025-03-20T00:00:00Z" })];
    expect(decideFirstSeen("Blackwell Ultra", D, before, after).bornAfter).toBe(false);
  });
  it("flags a term only seen after D, with the earliest capture", () => {
    const after = [
      p({ snippet: "GB300 launch recap", capturedAt: "2025-04-02T00:00:00Z", url: "https://b.com/x" }),
      p({ snippet: "GB300 announced at GTC", capturedAt: "2025-03-18T09:00:00Z", url: "https://a.com/y" }),
    ];
    const r = decideFirstSeen("GB300", D, [], after);
    expect(r).toEqual({ bornAfter: true, firstCapture: "2025-03-18T09:00:00Z", url: "https://a.com/y" });
  });
  it("re-crawled pages published before D do not count as birth", () => {
    const after = [p({ snippet: "GB300 roadmap", capturedAt: "2025-03-18T00:00:00Z", publishedAt: "2024-06-01T00:00:00Z" })];
    expect(decideFirstSeen("GB300", D, [], after).bornAfter).toBe(false);
  });
  it("no evidence either way is not an accusation", () => {
    expect(decideFirstSeen("GB300", D, [], []).bornAfter).toBe(false);
  });
  it("daysBetween counts from D 00:00 UTC", () => {
    expect(daysBetween(D, "2025-03-18T09:00:00Z")).toBe(17);
    expect(daysBetween(D, "garbage")).toBe(0);
  });
});

import { isEntityTerm } from "./proofs";
describe("isEntityTerm", () => {
  it("keeps proper names, drops amounts and descriptive phrases", () => {
    for (const t of ["GB300", "Blackwell Ultra", "Gemini 2.5 Pro", "Labubu", "iPhone 17"]) expect(isEntityTerm(t)).toBe(true);
    for (const t of ["$30B/yr deal", "record revenue", "40% growth", "5 billion", "oracle cloud deal", "a b c d e", "2025"])
      expect(isEntityTerm(t)).toBe(false);
  });
});

import { missingNumbers } from "./proofs";
describe("missingNumbers", () => {
  it("catches changed figures in a near-verbatim quote", () => {
    const pg = "Data center revenue grew 409% from the $3.62 billion reported a year earlier.";
    expect(missingNumbers("Data center revenue grew 616% from the $6.4 billion reported a year earlier.", pg)).toEqual(["616", "6", "4"]);
    expect(missingNumbers("revenue grew 409% from the $3.62 billion", pg)).toEqual([]);
  });
});

describe("decideFirstSeen dates", () => {
  it("reports the publish date when the capture is a later re-crawl", () => {
    const after = [p({ snippet: "DeepSeek-R1 released", capturedAt: "2026-10-19T00:00:00Z", publishedAt: "2025-01-20T00:00:00Z" })];
    expect(decideFirstSeen("DeepSeek-R1", "2024-10-01", [], after).firstCapture).toBe("2025-01-20T00:00:00Z");
  });
});

import { flippedSigns, nameCandidates } from "./proofs";
describe("eval-found misses (regressions)", () => {
  it("a model name at a sentence start followed by a version is a candidate", () => {
    expect(nameCandidates("Llama 3.1 changes the outlook here, so I lean long.", "NVDA")).toContain("Llama 3.1");
  });
  it("lowercase hyphenated product names are candidates and entity terms", () => {
    expect(nameCandidates("the launch of gpt-oss weighs on margins", "NVDA")).toContain("gpt-oss");
    expect(isEntityTerm("gpt-oss")).toBe(true);
  });
  it("everyday sentence starters are not candidates", () => {
    expect(nameCandidates("However the stock fell. Overall it is weak.", "NVDA")).toEqual([]);
  });
  it("a flipped sign is caught even though normalize() strips + and -", () => {
    const pg = "Tesla USD 353.71 +6.74(+1.94%) at close";
    expect(flippedSigns("Tesla USD 353.71 -6.74(-1.94%) at close", pg)).toEqual(["-6.74", "-1.94"]);
    expect(flippedSigns("Tesla USD 353.71 +6.74(+1.94%)", pg)).toEqual([]);
    expect(flippedSigns("covering 2024-2025 guidance", "guidance for 2024-2025")).toEqual([]);
  });
});
