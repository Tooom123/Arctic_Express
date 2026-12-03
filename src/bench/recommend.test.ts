import { describe, expect, it } from "vitest";
import { estimateFlips, ruleRecommendations, sanitizePatch } from "./recommend";
import type { AgentConfig, DiagnosisEntry } from "../contracts/types";

const agent: AgentConfig = {
  agentId: "a",
  version: 1,
  model: "deepseek-4-1-flash-1017",
  systemPrompt: "You are a careful analyst. Search the web of the day before every decision and cite pages.",
  preferDomains: ["reuters.com"],
  avoidDomains: ["spam.com"],
  maxToolCallsPerStep: 6,
  requireProof: false,
  minConfidence: 0.3,
};
const e = (kind: DiagnosisEntry["kind"], evidenceUrl?: string): DiagnosisEntry => ({ decisionId: kind + Math.random(), itemId: "NVDA", simDate: "2025-03-01", kind, evidenceUrl });
const report = {
  diagnosis: [e("memory_not_evidence"), e("never_searched", "https://www.sec.gov/x"), e("never_searched", "https://sec.gov/y"), e("read_and_ignored")],
  calibration: [{ bucket: "0.9-1", n: 4, predicted: 0.95, actual: 0.25 }],
};

describe("sanitizePatch", () => {
  it("normalizes and merges domains, drops no-ops, rejects out-of-bounds", () => {
    expect(sanitizePatch({ preferDomains: ["https://www.SEC.gov/filings", "spam.com"], requireProof: false }, agent)).toEqual({
      preferDomains: ["reuters.com", "sec.gov", "spam.com"],
      avoidDomains: [],
    });
    expect(sanitizePatch({ maxToolCallsPerStep: 40 }, agent)).toBeNull();
    expect(sanitizePatch({ temperature: 1 }, agent)).toBeNull();
    expect(sanitizePatch({ model: "deepseek-4-1-flash-1017" }, agent)).toBeNull();
  });
  it("a short prompt is appended, a full prompt replaces", () => {
    expect(sanitizePatch({ systemPrompt: "Open results." }, agent)!.systemPrompt).toBe(agent.systemPrompt + "\n\nOpen results.");
    const full = agent.systemPrompt + " Always open the top two results.";
    expect(sanitizePatch({ systemPrompt: full }, agent)!.systemPrompt).toBe(full);
  });
});

describe("rules and flips", () => {
  it("flips are counted from the diagnosis categories the patch targets", () => {
    expect(estimateFlips({ requireProof: true }, report, agent)).toBe(1);
    expect(estimateFlips({ preferDomains: ["sec.gov"] }, report, agent)).toBe(2);
    expect(estimateFlips({ minConfidence: 0.5 }, report, agent)).toBe(3);
  });
  it("never_searched points at the hindsight evidence domains", () => {
    const recs = ruleRecommendations(agent, report);
    const ns = recs.find((r) => r.title.includes("sec.gov"))!;
    expect(ns.patch.preferDomains).toEqual(["reuters.com", "sec.gov"]);
    expect(ns.estimatedFlips).toBe(2);
    expect(recs.find((r) => r.patch.model)?.patch.model).toBe("kimi-k3-1-pro");
  });
});

import { benchmarkContext } from "./recommend";
it("the recommender is told what the benchmark predicts (trends ≠ markets)", () => {
  const t = benchmarkContext("trends");
  expect(t).toMatchObject({ kind: "trends", stepDays: 14 });
  expect(t.predicts).toMatch(/attention/);
  expect(benchmarkContext("mini").predicts).toMatch(/price/);
  expect(benchmarkContext("nope")).toEqual({ id: "nope" });
});
