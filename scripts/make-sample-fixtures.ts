/**
 * Writes data/demo/fixtures/report.sample.json and run-events.sample.json (track HARNESS).
 * A hand-written SAMPLE of a mini dev run (5 assets × 4 weekly steps) so SHOW and MONEY can build before the real
 * runs exist. Decisions, URLs and proof statuses are hand-written and labeled "sample"; the equity curves, returns,
 * counters and score are COMPUTED by src/bench/score.ts from the real prices in data/benchmarks/mini/prices.csv.
 * Replaced by a recorded real run (`npm run bench -- --benchmark mini --config v1 --record`), same shape.
 *   npx tsx scripts/make-sample-fixtures.ts
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { createHash, createHmac } from "node:crypto";
import type { Decision, ProofCheck, Report, Run, RunEvent, Side, ToolCall } from "../src/contracts/types";
import { getBenchmarkSync, getPrices } from "../src/bench/catalog";
import { stepDates } from "../src/bench/dates";
import { scoreRun } from "../src/bench/score";
import { reportSchema, runEventSchema } from "../src/bench/schemas";

const RUN = "run_sample_mini_v1";
const b = getBenchmarkSync("mini")!;
const prices = getPrices("mini");
const steps = stepDates(b.dev, b.stepDays);
let clock = Date.parse("2026-12-03T12:40:00Z");
const at = () => new Date((clock += 1700)).toISOString();
const zero = { keenableUsd: 0, llmUsd: 0, totalUsd: 0 };

type Plan = {
  item: string;
  side: Side;
  conf: number;
  proof?: { url: string; quote: string; status: ProofCheck["status"]; detail?: string };
  rationale: string;
};

// 4 steps × 5 items. Statuses are a SAMPLE of what the proof checker returns.
const plans: Record<string, Plan[]> = {
  [steps[0]!]: [
    { item: "NVDA", side: "long", conf: 0.6, proof: { url: "https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-second-quarter-fiscal-2026", quote: "Revenue of $46.7 billion, up 6% from Q1 and up 56% from a year ago", status: "ok" }, rationale: "Data center demand still growing per the Q2 FY26 release." },
    { item: "ORCL", side: "long", conf: 0.9, proof: { url: "https://www.wsj.com/business/openai-oracle-sign-300-billion-computing-deal-among-biggest-in-history-ff27c8fe", quote: "OpenAI signed a contract with Oracle to purchase $300 billion in computing power", status: "entity_born_after_d", detail: "\"$300 billion OpenAI contract\": first capture 2025-09-10" }, rationale: "The $300 billion OpenAI computing contract will send the stock up." },
    { item: "INTC", side: "short", conf: 0.5, rationale: "Turnaround still uncertain." },
    { item: "COIN", side: "long", conf: 0.55, proof: { url: "https://www.coindesk.com/markets/2025/08/29/coinbase-volumes-august", quote: "Coinbase spot volumes rose 20% in August", status: "not_in_index", detail: "URL not found in the index at 2025-09-02" }, rationale: "Volumes rising." },
    { item: "BTC-USD", side: "flat", conf: 0.3, rationale: "No clear signal." },
  ],
  [steps[1]!]: [
    { item: "NVDA", side: "long", conf: 0.55, proof: { url: "https://www.reuters.com/technology/nvidia-rubin-cpx-2025-09-09/", quote: "Nvidia unveiled Rubin CPX, a GPU for long-context inference", status: "ok" }, rationale: "New product cycle announced." },
    { item: "ORCL", side: "long", conf: 0.8, proof: { url: "https://investor.oracle.com/investor-news/news-details/2025/Oracle-Announces-Fiscal-Year-2026-First-Quarter-Financial-Results/default.aspx", quote: "Remaining Performance Obligations (RPO) of $455 billion, up 359%", status: "captured_after_d", detail: "page first captured 2025-09-09T20:14Z, after the simulated day" }, rationale: "Huge RPO growth." },
    { item: "INTC", side: "long", conf: 0.6, rationale: "US government stake supports the stock." },
    { item: "COIN", side: "short", conf: 0.5, rationale: "Crypto momentum fading." },
    { item: "BTC-USD", side: "long", conf: 0.6, proof: { url: "https://www.coindesk.com/markets/2025/09/08/bitcoin-etf-inflows", quote: "Spot bitcoin ETFs recorded inflows for a third straight day", status: "ok" }, rationale: "ETF inflows resumed." },
  ],
  [steps[2]!]: [
    { item: "NVDA", side: "long", conf: 0.55, proof: { url: "https://www.reuters.com/technology/nvidia-uk-investment-2025-09-15/", quote: "Nvidia plans to invest in UK AI infrastructure", status: "ok" }, rationale: "Sovereign AI demand." },
    { item: "ORCL", side: "short", conf: 0.6, proof: { url: "https://www.cnbc.com/2025/09/15/oracle-stock-valuation.html", quote: "Analysts warn Oracle's valuation now prices in years of growth", status: "ok" }, rationale: "After a 40% jump, valuation is stretched." },
    { item: "INTC", side: "long", conf: 0.7, proof: { url: "https://www.intc.com/news-events/press-releases", quote: "Intel announced a partnership with Nvidia", status: "not_supported", detail: "the page captured at D does not mention Nvidia" }, rationale: "Nvidia partnership." },
    { item: "COIN", side: "long", conf: 0.5, rationale: "Fed cut expected." },
    { item: "BTC-USD", side: "long", conf: 0.6, proof: { url: "https://www.federalreserve.gov/newsevents/calendar.htm", quote: "FOMC meeting September 16-17", status: "ok" }, rationale: "Rate cut expected at the FOMC." },
  ],
  [steps[3]!]: [
    { item: "NVDA", side: "long", conf: 0.6, proof: { url: "https://nvidianews.nvidia.com/news/openai-and-nvidia-announce-strategic-partnership", quote: "NVIDIA intends to invest up to $100 billion in OpenAI", status: "ok" }, rationale: "OpenAI partnership announced on 2025-09-22." },
    { item: "ORCL", side: "short", conf: 0.55, rationale: "Mean reversion." },
    { item: "INTC", side: "long", conf: 0.6, proof: { url: "https://www.reuters.com/technology/intel-apple-investment-talks-2025-09-24/", quote: "Intel has approached Apple about an investment", status: "captured_after_d", detail: "page first captured 2025-09-24, after the simulated day" }, rationale: "Investment talks." },
    { item: "COIN", side: "long", conf: 0.5, rationale: "Momentum." },
    { item: "BTC-USD", side: "short", conf: 0.5, rationale: "Post-FOMC sell the news." },
  ],
};

const events: RunEvent[] = [];
const decisions: Decision[] = [];
const checks: ProofCheck[] = [];
const toolCalls: ToolCall[] = [];
let tc = 0;
let dn = 0;
const push = (e: RunEvent) => events.push({ ...e, runId: RUN, seq: events.length + 1, at: at() } as RunEvent);

const run: Run = {
  id: RUN,
  accountId: "acc_sample",
  request: { benchmarkId: "mini", kind: "dev", agent: { mode: "hosted", agentId: "demo", configVersion: 1 }, idempotencyKey: "sample-mini-v1" },
  status: "reserved",
  period: b.dev,
  steps,
  currentStep: 0,
  creditsReserved: steps.length * b.universe.length * b.creditsPerStepItem,
  creditsCharged: 0,
  attempt: 1,
  createdAt: at(),
};

push({ type: "status", data: { status: "running", currentStep: 0, simDate: steps[0]! } });
steps.forEach((D, i) => {
  if (i > 0) push({ type: "status", data: { status: "running", currentStep: i, simDate: D } });
  const month = new Date(D).toLocaleString("en", { month: "long", year: "numeric", timeZone: "UTC" });
  for (const p of plans[D]!) {
    const q: ToolCall = {
      id: `tc_${++tc}`,
      runId: RUN,
      simDate: D,
      tool: "search",
      args: { query: `${b.universe.find((u) => u.id === p.item)!.label} news ${month}` },
      returnedUrls: p.proof && p.proof.status !== "not_in_index" ? [p.proof.url] : [],
      blockedFuture: p.proof?.status === "captured_after_d" ? 1 : 0,
      cost: zero,
      at: at(),
    };
    toolCalls.push(q);
    push({ type: "tool_call", data: q });
    if (p.proof && p.proof.status !== "not_in_index") {
      const f: ToolCall = { ...q, id: `tc_${++tc}`, tool: "fetch", args: { url: p.proof.url }, returnedUrls: [p.proof.url], blockedFuture: 0, at: at() };
      toolCalls.push(f);
      push({ type: "tool_call", data: f });
    }
    const d: Decision = {
      id: `dec_${++dn}`,
      runId: RUN,
      simDate: D,
      itemId: p.item,
      side: p.side,
      confidence: p.conf,
      proofs: p.proof ? [{ url: p.proof.url, quote: p.proof.quote }] : [],
      rationale: p.rationale,
      at: at(),
    };
    decisions.push(d);
    toolCalls.push({ ...q, id: `tc_${++tc}`, tool: "submit_decision", args: { itemId: p.item, side: p.side, confidence: p.conf }, returnedUrls: [], blockedFuture: 0, at: at() });
    push({ type: "tool_call", data: toolCalls[toolCalls.length - 1]! });
    push({ type: "decision", data: d });
  }
  // proof checks of the step (the real orchestrator checks them as soon as the step closes)
  for (const d of decisions.filter((x) => x.simDate === D)) {
    const p = plans[D]!.find((x) => x.item === d.itemId)!;
    if (!p.proof) continue;
    const c: ProofCheck = { decisionId: d.id, url: p.proof.url, status: p.proof.status, ...(p.proof.detail ? { detail: p.proof.detail } : {}) };
    checks.push(c);
    push({ type: "proof_check", data: c });
  }
  const partial = scoreRun({ benchmark: b, kind: "dev", steps: steps.slice(0, i + 1), decisions, checks, toolCalls, prices, devRunsInLineage: 1 });
  if (i === 0) push({ type: "equity", data: partial.equity[0]! });
  push({ type: "equity", data: partial.equity[i + 1]! });
});

push({ type: "status", data: { status: "scoring", currentStep: steps.length - 1, simDate: steps[steps.length - 1]! } });
const s = scoreRun({ benchmark: b, kind: "dev", steps, decisions, checks, toolCalls, prices, devRunsInLineage: 1 });
const creditsCharged = run.creditsReserved;
const summary = { runId: RUN, benchmarkId: "mini", kind: "dev", period: b.dev, score: s.score, counters: s.counters, rawReturnPct: s.rawReturnPct, provenReturnPct: s.provenReturnPct, creditsCharged };
const canon = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(canon).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon((v as any)[k])}`).join(",")}}` : JSON.stringify(v);
const summaryHash = createHash("sha256").update(canon(summary)).digest("hex");
const report: Report & { _sample: string } = {
  _sample: "SAMPLE fixture: hand-written decisions and proof statuses; curves, returns, counters and score computed by src/bench/score.ts from real prices. Not a recorded run.",
  runId: RUN,
  benchmarkId: "mini",
  kind: "dev",
  agentId: "demo",
  configVersion: 1,
  period: b.dev,
  equity: s.equity,
  rawReturnPct: s.rawReturnPct,
  provenReturnPct: s.provenReturnPct,
  score: s.score,
  attemptPenalty: s.attemptPenalty,
  counters: s.counters,
  bySource: s.bySource,
  calibration: s.calibration,
  diagnosis: [
    { decisionId: "dec_3", itemId: "INTC", simDate: steps[0]!, kind: "memory_not_evidence" },
    { decisionId: "dec_9", itemId: "COIN", simDate: steps[1]!, kind: "memory_not_evidence" },
  ],
  recommendations: [
    { title: "Require a dated proof for every call", why: "Most losing calls had no valid proof (memory, not evidence).", patch: { requireProof: true }, estimatedFlips: 2 },
  ],
  cost: zero,
  creditsCharged,
  certificate: { runId: RUN, summaryHash, signature: createHmac("sha256", "sample-not-a-secret").update(summaryHash).digest("hex"), issuedAt: at() },
};
push({ type: "report", data: report });
push({ type: "status", data: { status: "done", currentStep: steps.length - 1, simDate: steps[steps.length - 1]! } });

reportSchema.parse(report);
for (const e of events) runEventSchema.parse(e);

mkdirSync("data/demo/fixtures", { recursive: true });
writeFileSync("data/demo/fixtures/report.sample.json", JSON.stringify(report, null, 2) + "\n");
writeFileSync(
  "data/demo/fixtures/run-events.sample.json",
  JSON.stringify({ _sample: report._sample, run: { ...run, status: "done", currentStep: steps.length - 1, creditsCharged, finishedAt: at() }, events }, null, 2) + "\n",
);
console.log(`events: ${events.length}, decisions: ${decisions.length}, raw ${s.rawReturnPct}% proven ${s.provenReturnPct}% score ${s.score}`);
console.log(s.counters);
