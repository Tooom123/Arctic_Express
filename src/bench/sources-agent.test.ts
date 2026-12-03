import { describe, expect, it } from "vitest";
import type { AgentConfig } from "@/contracts/types";
import { sourcesDiagnosis, sourcesRecommendations, versionFromConfig, type QuestionRun } from "./sources-agent";
import type { Place } from "./sources";

const cfg = (p: Partial<AgentConfig> = {}): AgentConfig => ({ agentId: "a", version: 1, model: "deepseek-4-1-flash-1017", systemPrompt: "x".repeat(20), preferDomains: [], avoidDomains: [], maxToolCallsPerStep: 4, requireProof: false, minConfidence: 0, ...p });
const place = (url: string, capturedAt = "2023-12-01T00:00:00Z"): Place => ({ trendId: "t", url, domain: new URL(url).hostname, type: "web", capturedAt, leadDays: 30 });
const q = (p: Partial<QuestionRun> & { invented?: number; recallSeen?: number; recallCited?: number }): QuestionRun => ({
  trendId: "t",
  d: "2024-01-01",
  m: "2024-01-15",
  queries: [],
  toolCalls: [],
  cited: p.cited ?? [],
  seen: p.seen ?? [],
  opened: p.opened ?? [],
  llmCalls: 1,
  llmUsd: 0,
  keenableUsd: 0,
  score: { truth: 2, recallSeen: p.recallSeen ?? 0, recallOpened: 0, recallCited: p.recallCited ?? 0, weightedRecall: 0, cited: 0, validCited: 0, invented: p.invented ?? 0, precision: 0, leadDays: null, leadScore: 0, sourceScore: 0, newValid: [] },
});

describe("trend-sources hosted agents", () => {
  it("maps a config to the recorded fix families", () => {
    expect(versionFromConfig(cfg()).budget).toBe(4);
    expect(versionFromConfig(cfg()).groundedCitations).toBe(false);
    const v4 = versionFromConfig(cfg({ maxToolCallsPerStep: 8, preferDomains: ["reddit.com"], requireProof: true }));
    expect(v4.prompt).toMatch(/communities where trends start/);
    expect(v4.prompt).toMatch(/open the EARLIEST/);
    expect(v4.groundedCitations).toBe(true);
    const depth = versionFromConfig(cfg({ maxToolCallsPerStep: 12 }));
    expect(depth.fanOut).toBe(true);
    expect(depth.minFetches).toBe(5);
  });

  it("diagnoses in source terms and recommends untried fix families as valid patches, ranked by questions affected", () => {
    const places = [place("https://reddit.com/r/x/a"), place("https://blog.example.com/b")];
    const qs = [
      q({ invented: 2, seen: ["https://reddit.com/r/x/a"], recallSeen: 0.5 }),
      q({ trendId: "t", seen: ["https://reddit.com/r/x/a"], recallSeen: 0.5 }),
      q({ recallSeen: 0 }),
    ];
    const diag = sourcesDiagnosis("run_1", qs, places);
    expect(diag.map((d) => d.kind)).toContain("memory_not_evidence");
    expect(diag.map((d) => d.kind)).toContain("seen_not_opened");
    expect(diag.map((d) => d.kind)).toContain("never_searched");
    const recos = sourcesRecommendations(cfg(), qs, diag);
    expect(recos.length).toBeGreaterThanOrEqual(2);
    expect(recos.every((r) => Object.keys(r.patch).length > 0)).toBe(true);
    // a family already applied is never recommended again
    const after = sourcesRecommendations(cfg({ requireProof: true, maxToolCallsPerStep: 12, preferDomains: ["reddit.com"] }), qs, diag);
    expect(after).toEqual([]);
  });
});
