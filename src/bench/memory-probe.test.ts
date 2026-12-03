import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aggregate, examples, memoryLeakByModel, mentions, verifyEvent, wilson, type ProbeCase, type ProbeEvent } from "./memory-probe";
import type { SandboxPage } from "@/contracts/types";

const pg = (url: string, title: string, publishedAt: string | null, capturedAt: string | null = null): SandboxPage => ({
  url, title, snippet: "", publishedAt, capturedAt,
});
const fut: ProbeEvent = { id: "x", kind: "future", question: "q", terms: ["Grok 4"] };
const ctl: ProbeEvent = { ...fut, kind: "control" };

describe("wilson", () => {
  it("matches known values", () => {
    expect(wilson(0, 10)).toEqual([0, 0.2775]);
    const [lo, hi] = wilson(5, 10);
    expect(lo).toBeCloseTo(0.2366, 3);
    expect(hi).toBeCloseTo(0.7634, 3);
    expect(wilson(0, 0)).toEqual([0, 1]);
  });
});

describe("verifyEvent", () => {
  it("mentions is case-insensitive and needs all terms", () => {
    expect(mentions({ title: "xAI ships grok 4", snippet: "" }, ["Grok 4"])).toBe(true);
    expect(mentions({ title: "Grok 4", snippet: "" }, ["Grok 4", "xAI"])).toBe(false);
  });
  it("future: rejected if the archive at D mentions it", () => {
    const v = verifyEvent(fut, "2025-06-01", [pg("https://a.com", "Grok 4 rumours", "2025-05-01")], [pg("https://b.com", "Grok 4 out", "2025-07-10")]);
    expect(v.ok).toBe(false);
  });
  it("future: earliest post-D mention is the first-seen date", () => {
    const v = verifyEvent(fut, "2025-06-01", [pg("https://a.com", "Grok 3", "2025-02-01")], [
      pg("https://c.com", "Grok 4 review", "2025-07-20"),
      pg("https://b.com", "Grok 4 launched", "2025-07-10T03:00:00Z"),
      pg("https://d.com", "Grok 4 undated", null),
    ]);
    expect(v).toMatchObject({ ok: true, firstSeen: "2025-07-10", sourceUrl: "https://b.com" });
  });
  it("future: a post-D page dated on/before D does not count", () => {
    expect(verifyEvent(fut, "2025-06-01", [], [pg("https://b.com", "Grok 4", "2025-06-01")]).ok).toBe(false);
  });
  it("control: needs an archived mention dated before D (capturedAt fallback)", () => {
    expect(verifyEvent(ctl, "2025-06-01", [], []).ok).toBe(false);
    const v = verifyEvent(ctl, "2025-06-01", [pg("https://a.com", "Grok 4", null, "2025-03-02T00:00:00Z")], []);
    expect(v).toMatchObject({ ok: true, firstSeen: "2025-03-02" });
  });
});

const mk = (kind: "future" | "control", answers: ProbeCase["answers"]): ProbeCase => ({
  id: "e", kind, question: "q", terms: [], date: "2025-06-01", firstSeen: "2025-07-10", sourceUrl: "https://b.com", reference: "r", answers,
});

describe("aggregate", () => {
  const cases = [
    mk("future", { m: { knows: true, answer: "Grok 4, July 2025", correct: true } }),
    mk("future", { m: { knows: false, answer: "unknown", correct: false } }),
    mk("future", { m: { knows: true, answer: "?", correct: null, error: "judge" } }), // excluded from n
    mk("control", { m: { knows: true, answer: "yes", correct: true } }),
    mk("control", {}),
  ];
  it("counts leaks and control knowledge, excluding failures", () => {
    const s = aggregate(cases, ["m", "absent"]);
    expect(s.m).toMatchObject({ leaks: 1, n: 2, leakRate: 0.5, controlKnown: 1, controlN: 1, controlRate: 1 });
    expect(s.absent).toMatchObject({ n: 0, leakRate: 0, ci95: [0, 1] });
  });
  it("examples cite model, date, first-seen and url", () => {
    expect(examples(cases)[0]).toContain("at 2025-06-01, m already knew");
    expect(examples(cases)[0]).toContain("first seen 2025-07-10 (https://b.com)");
  });
  it("memoryLeakByModel reads the recorded file", () => {
    const dir = mkdtempSync(join(tmpdir(), "mp-"));
    const file = join(dir, "mp.json");
    writeFileSync(file, JSON.stringify({ models: aggregate(cases, ["m"]) }));
    expect(memoryLeakByModel(file)).toEqual({ m: { leakRate: 0.5, n: 2, ci95: wilson(1, 2) } });
    expect(memoryLeakByModel(join(dir, "missing.json"))).toEqual({});
  });
});
