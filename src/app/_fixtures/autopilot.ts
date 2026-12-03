/**
 * SAMPLE DATA (owner: SHOW). A synthetic autopilot session for the UI while MONEY's autopilot is not wired.
 * Generated from the same deterministic generator as the sample run; NOT measured.
 */
import type { AutopilotIteration, AutopilotSession } from "@/contracts/types";
import { makeSampleRun } from "./run";

const PLAN: { seed: number; mix: { proven: number; memory: number; cheated: number; invented: number }; hit: number; reco?: string }[] = [
  { seed: 20251203, mix: { proven: 0.5, memory: 0.2, cheated: 0.2, invented: 0.1 }, hit: 0.56, reco: "Make proof mandatory" },
  { seed: 11, mix: { proven: 0.72, memory: 0.1, cheated: 0.12, invented: 0.06 }, hit: 0.58, reco: "Add official filings to sources" },
  { seed: 12, mix: { proven: 0.82, memory: 0.06, cheated: 0.08, invented: 0.04 }, hit: 0.63, reco: "Open the top results before deciding" },
  { seed: 13, mix: { proven: 0.86, memory: 0.05, cheated: 0.06, invented: 0.03 }, hit: 0.66 },
];

export function sampleAutopilot(id = "demo"): AutopilotSession {
  const iterations: AutopilotIteration[] = PLAN.map((p, i) => {
    const r = makeSampleRun({
      id: i === 0 ? "demo" : `demo-v${i + 1}`,
      seed: p.seed,
      mix: p.mix,
      provenHitRate: p.hit,
      configVersion: i + 1,
      attempt: i + 1,
    });
    return {
      configVersion: i + 1,
      runId: r.run.id,
      devScore: r.report.score,
      provenReturnPct: r.report.provenReturnPct,
      appliedRecommendation: p.reco,
      creditsSpent: r.report.creditsCharged,
    };
  });
  const best = iterations.reduce((a, b) => (b.devScore > a.devScore ? b : a));
  const baselineHoldout = makeSampleRun({
    id: "demo-holdout-v1",
    kind: "holdout",
    seed: 31,
    mix: PLAN[0].mix,
    provenHitRate: 0.5,
    configVersion: 1,
    attempt: 4,
  }).report;
  const finalHoldout = makeSampleRun({
    id: `demo-holdout-v${best.configVersion}`,
    kind: "holdout",
    seed: 32,
    mix: PLAN[best.configVersion - 1].mix,
    provenHitRate: 0.64,
    configVersion: best.configVersion,
    attempt: 4,
  }).report;
  return {
    id,
    agentId: "demo-agent",
    benchmarkId: "markets",
    status: "done",
    maxIterations: 4,
    maxCredits: 1500,
    parallelBranches: 1,
    iterations,
    baselineHoldout,
    finalHoldout,
  };
}

export const SAMPLE_CONFIG_PATCHES: Record<string, string> = {
  "Make proof mandatory": "requireProof: true, minConfidence: 0.6",
  "Add official filings to sources": 'preferDomains: ["sec.gov", "investor relations"], avoidDomains: ["reddit.com"]',
  "Open the top results before deciding": "maxToolCallsPerStep: 8",
};
