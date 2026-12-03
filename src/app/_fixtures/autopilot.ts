/**
 * SAMPLE DATA (owner: SHOW). A synthetic autopilot session for the UI while MONEY's autopilot is not wired.
 * Generated from the same deterministic generator as the sample run; NOT measured.
 */
import type { AutopilotIteration, AutopilotSession } from "@/contracts/types";
import { sampleRun } from "./run";

const ITERATIONS: { runId: string; reco?: string }[] = [
  { runId: "sample-markets-v1", reco: "Make proof mandatory" },
  { runId: "sample-markets-v2", reco: "Add official filings to sources" },
  { runId: "sample-markets-v3", reco: "Open the top results before deciding" },
  { runId: "sample-markets-v4" },
];

export function sampleAutopilot(id = "demo"): AutopilotSession {
  const iterations: AutopilotIteration[] = ITERATIONS.map((p, i) => {
    const r = sampleRun(p.runId);
    return {
      configVersion: i + 1,
      runId: r.run.id,
      devScore: r.report.score,
      provenReturnPct: r.report.provenReturnPct,
      appliedRecommendation: p.reco,
      creditsSpent: r.report.creditsCharged,
    };
  });
  return {
    id,
    agentId: "demo-agent",
    benchmarkId: "markets",
    status: "done",
    maxIterations: 4,
    maxCredits: 1500,
    parallelBranches: 1,
    iterations,
    baselineHoldout: sampleRun("sample-markets-holdout-v1").report,
    finalHoldout: sampleRun("sample-markets-holdout-best").report,
  };
}

export const SAMPLE_CONFIG_PATCHES: Record<string, string> = {
  "Make proof mandatory": "requireProof: true, minConfidence: 0.6",
  "Add official filings to sources": 'preferDomains: ["sec.gov", "investor relations"], avoidDomains: ["reddit.com"]',
  "Open the top results before deciding": "maxToolCallsPerStep: 8",
};
