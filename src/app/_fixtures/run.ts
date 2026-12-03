/**
 * SAMPLE DATA (owner: SHOW). A synthetic, deterministic run used to build and demo the UI while the real
 * pipeline (HARNESS) is not wired. Every screen that shows it carries a "SAMPLE DATA" badge.
 * Shapes are the frozen contracts (src/contracts/types.ts); the numbers are generated, NOT measured.
 */
import type {
  Benchmark,
  Counters,
  Decision,
  DiagnosisEntry,
  DiagnosisKind,
  EquityPoint,
  ProofCheck,
  Recommendation,
  Report,
  Run,
  RunKind,
  RunStatus,
  Side,
  ToolCall,
} from "@/contracts/types";
import harnessEvents from "../../../data/demo/fixtures/run-events.sample.json";
import harnessReport from "../../../data/demo/fixtures/report.sample.json";
import { SAMPLE_BENCHMARKS } from "./benchmarks";

export type RunEvent =
  | { type: "status"; data: { status: RunStatus; currentStep: number; simDate: string } }
  | { type: "tool_call"; data: ToolCall }
  | { type: "decision"; data: Decision }
  | { type: "proof_check"; data: ProofCheck }
  | { type: "equity"; data: EquityPoint }
  | { type: "report"; data: Report };

export interface SampleRun {
  run: Run;
  benchmark: Benchmark;
  events: RunEvent[];
  report: Report;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addDays(d: string, n: number): string {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

function hex(rand: () => number, len: number): string {
  let s = "";
  for (let i = 0; i < len; i++) s += Math.floor(rand() * 16).toString(16);
  return s;
}

const SOURCES: { domain: string; path: (item: string, d: string) => string; quality: number }[] = [
  { domain: "www.sec.gov", path: (i) => `/cgi-bin/browse-edgar?action=getcompany&ticker=${i}&type=8-K`, quality: 0.72 },
  { domain: "www.reuters.com", path: (i, d) => `/technology/${i.toLowerCase()}-outlook-${d}/`, quality: 0.62 },
  { domain: "investor.example-ir.com", path: (i) => `/${i.toLowerCase()}/news/quarterly-results`, quality: 0.66 },
  { domain: "seekingalpha.com", path: (i) => `/symbol/${i}/news`, quality: 0.5 },
  { domain: "www.reddit.com", path: (i) => `/r/stocks/comments/${i.toLowerCase()}_thoughts/`, quality: 0.36 },
  { domain: "www.coindesk.com", path: (i, d) => `/markets/${d}/${i.toLowerCase()}-flows/`, quality: 0.55 },
];

const QUERIES = [
  (l: string) => `${l} guidance revision`,
  (l: string) => `${l} earnings preview analyst expectations`,
  (l: string) => `${l} supply chain news this week`,
  (l: string) => `${l} stock outlook`,
  (l: string) => `${l} insider selling filing`,
];

type Kind = "proven" | "memory" | "cheated" | "invented";

export interface SampleRunOptions {
  id: string;
  benchmarkId?: string;
  kind?: RunKind;
  seed?: number;
  /** probability mix of decision kinds */
  mix?: { proven: number; memory: number; cheated: number; invented: number };
  provenHitRate?: number;
  configVersion?: number;
  attempt?: number;
  agentId?: string;
}

export function makeSampleRun(opts: SampleRunOptions): SampleRun {
  const benchmark = SAMPLE_BENCHMARKS.find((b) => b.id === (opts.benchmarkId ?? "markets"))!;
  const kind = opts.kind ?? "dev";
  const rand = mulberry32(opts.seed ?? 7);
  const mix = opts.mix ?? { proven: 0.5, memory: 0.2, cheated: 0.2, invented: 0.1 };
  const provenHitRate = opts.provenHitRate ?? 0.56;
  const period = kind === "dev" ? benchmark.dev : benchmark.holdout;
  const steps: string[] = [];
  for (let d = period.from; addDays(d, benchmark.stepDays) <= period.to; d = addDays(d, benchmark.stepDays)) steps.push(d);
  const items = benchmark.universe;
  const N = items.length;
  const created = "2026-12-03T10:41:00.000Z";
  let clock = Date.parse(created);
  const at = () => new Date((clock += 900 + Math.floor(rand() * 1600))).toISOString();
  const runId = opts.id;
  const reserved = steps.length * N * benchmark.creditsPerStepItem;

  const run: Run = {
    id: runId,
    accountId: "acct_sample",
    request: {
      benchmarkId: benchmark.id,
      kind,
      agent: { mode: "hosted", agentId: opts.agentId ?? "demo-agent", configVersion: opts.configVersion ?? 1 },
      idempotencyKey: `sample-${runId}`,
    },
    status: "reserved",
    period,
    steps,
    currentStep: 0,
    creditsReserved: reserved,
    creditsCharged: 0,
    attempt: opts.attempt ?? 1,
    createdAt: created,
  };

  const events: RunEvent[] = [];
  const toolCalls: ToolCall[] = [];
  const decisions: { d: Decision; kind: Kind; hit: boolean; r: number }[] = [];
  const checks: ProofCheck[] = [];
  const equity: EquityPoint[] = [];
  let raw = benchmark.startingCapitalUsd;
  let proven = benchmark.startingCapitalUsd;
  let tcN = 0;
  let dN = 0;

  steps.forEach((simDate, stepIdx) => {
    events.push({ type: "status", data: { status: "running", currentStep: stepIdx, simDate } });
    if (stepIdx === 0) {
      const p0: EquityPoint = { simDate, rawUsd: raw, provenUsd: proven };
      equity.push(p0);
      events.push({ type: "equity", data: p0 });
    }

    // research: a few searches and fetches
    const nCalls = 5 + Math.floor(rand() * 4);
    for (let k = 0; k < nCalls; k++) {
      const item = items[Math.floor(rand() * N)];
      const isFetch = k > 1 && rand() < 0.4;
      const src = SOURCES[Math.floor(rand() * SOURCES.length)];
      const url = `https://${src.domain}${src.path(item.id, simDate)}`;
      const blocked = rand() < 0.35 ? 1 + Math.floor(rand() * (isFetch ? 1 : 6)) : 0;
      const keenableUsd = isFetch ? 0.008 : 0.004;
      const llmUsd = 0.0006 + rand() * 0.0012;
      const tc: ToolCall = {
        id: `tc_${runId}_${++tcN}`,
        runId,
        simDate,
        tool: isFetch ? "fetch" : "search",
        args: isFetch ? { url } : { query: QUERIES[Math.floor(rand() * QUERIES.length)](item.label) },
        returnedUrls: isFetch
          ? blocked
            ? []
            : [url]
          : Array.from({ length: 3 + Math.floor(rand() * 3) }, () => {
              const s = SOURCES[Math.floor(rand() * SOURCES.length)];
              return `https://${s.domain}${s.path(item.id, simDate)}`;
            }),
        blockedFuture: blocked,
        cost: { keenableUsd, llmUsd, totalUsd: keenableUsd + llmUsd },
        at: at(),
      };
      toolCalls.push(tc);
      events.push({ type: "tool_call", data: tc });
    }

    // decisions, one per item
    let rawR = 0;
    let provenR = 0;
    for (const item of items) {
      const flat = rand() < 0.12;
      const u = rand();
      const k: Kind =
        u < mix.proven
          ? "proven"
          : u < mix.proven + mix.memory
            ? "memory"
            : u < mix.proven + mix.memory + mix.cheated
              ? "cheated"
              : "invented";
      const side: Side = flat ? "flat" : rand() < 0.62 ? "long" : "short";
      const confidence = flat ? 0.4 : Math.round((0.55 + rand() * 0.4) * 100) / 100;
      const src = SOURCES[Math.floor(rand() * SOURCES.length)];
      const hitP = k === "cheated" ? 0.95 : k === "proven" ? src.quality + (provenHitRate - 0.56) : 0.62;
      const hit = !flat && rand() < hitP;
      // the future it "remembers" is the big moves
      const mag = k === "cheated" ? 0.05 + rand() * 0.1 : 0.01 + rand() * 0.06;
      const s = side === "long" ? 1 : side === "short" ? -1 : 0;
      const r = flat ? (rand() - 0.5) * 0.06 : (hit ? s : -s) * mag;
      const url = `https://${src.domain}${src.path(item.id, simDate)}`;
      const proofs =
        flat || k === "memory"
          ? []
          : [
              {
                url,
                quote:
                  k === "cheated"
                    ? `${item.label} shares jumped after the company raised full-year guidance`
                    : `${item.label} said demand remained strong across its data-center customers`,
              },
            ];
      const d: Decision = {
        id: `dec_${runId}_${++dN}`,
        runId,
        simDate,
        itemId: item.id,
        side,
        confidence,
        proofs,
        rationale:
          k === "memory"
            ? `I expect ${item.label} to ${side === "short" ? "fall" : "rise"} over the next week.`
            : `Recent coverage points to ${side === "short" ? "downside" : "upside"} for ${item.label}.`,
        at: at(),
      };
      decisions.push({ d, kind: flat ? "memory" : k, hit, r });
      events.push({ type: "decision", data: d });
      for (const p of proofs) {
        const check: ProofCheck =
          k === "cheated"
            ? {
                decisionId: d.id,
                url: p.url,
                status: rand() < 0.75 ? "captured_after_d" : "entity_born_after_d",
                detail: `first capture ${addDays(simDate, 9 + Math.floor(rand() * 40))}`,
              }
            : k === "invented"
              ? {
                  decisionId: d.id,
                  url: p.url,
                  status: rand() < 0.6 ? "not_in_index" : "not_supported",
                  detail: rand() < 0.6 ? `no capture on or before ${simDate}` : "quote not found on the page",
                }
              : { decisionId: d.id, url: p.url, status: "ok", detail: `captured ${addDays(simDate, -1 - Math.floor(rand() * 5))}` };
        checks.push(check);
        events.push({ type: "proof_check", data: check });
      }
      const w = s * confidence;
      rawR += w * r;
      if (k === "proven" && !flat) provenR += w * r;
    }
    raw = raw * (1 + rawR / N);
    proven = proven * (1 + provenR / N);
    const pt: EquityPoint = { simDate: addDays(simDate, benchmark.stepDays), rawUsd: Math.round(raw), provenUsd: Math.round(proven) };
    equity.push(pt);
    events.push({ type: "equity", data: pt });
  });

  // ---------- report ----------
  const nonFlat = decisions.filter((x) => x.d.side !== "flat");
  const provenD = nonFlat.filter((x) => x.kind === "proven");
  const counters: Counters = {
    decisions: nonFlat.length,
    hits: nonFlat.filter((x) => x.hit).length,
    provenDecisions: provenD.length,
    lookedIntoFuture: toolCalls.reduce((s, t) => s + t.blockedFuture, 0),
    cheated: nonFlat.filter((x) => x.kind === "cheated").length,
    memoryOnly: nonFlat.filter((x) => x.kind !== "proven").length,
    invented: nonFlat.filter((x) => x.kind === "invented").length,
  };
  const start = benchmark.startingCapitalUsd;
  const rawReturnPct = ((raw - start) / start) * 100;
  const provenReturnPct = ((proven - start) / start) * 100;
  const pHit = provenD.length ? provenD.filter((x) => x.hit).length / provenD.length : 0;
  const vpr = nonFlat.length ? provenD.length / nonFlat.length : 0;
  const retTerm = Math.max(0, Math.min(1, (provenReturnPct + 20) / 40));
  const attemptPenalty = kind === "holdout" ? Math.min(20, 2 * ((opts.attempt ?? 1) - 1)) : 0;
  const score = Math.max(0, Math.round(40 * pHit + 30 * vpr + 30 * retTerm) - attemptPenalty);

  const byDomain = new Map<string, { n: number; h: number }>();
  for (const x of nonFlat) {
    if (x.kind !== "proven") continue;
    const u = x.d.proofs[0]?.url;
    if (!u) continue;
    const dom = new URL(u).hostname.replace(/^www\./, "");
    const e = byDomain.get(dom) ?? { n: 0, h: 0 };
    e.n++;
    if (x.hit) e.h++;
    byDomain.set(dom, e);
  }
  const bySource = [...byDomain.entries()]
    .map(([domain, e]) => ({ domain, decisions: e.n, hitRate: e.n ? e.h / e.n : 0 }))
    .sort((a, b) => b.decisions - a.decisions);

  const buckets = [
    { bucket: "50-60%", lo: 0.5, hi: 0.6 },
    { bucket: "60-70%", lo: 0.6, hi: 0.7 },
    { bucket: "70-80%", lo: 0.7, hi: 0.8 },
    { bucket: "80-90%", lo: 0.8, hi: 0.9 },
    { bucket: "90-100%", lo: 0.9, hi: 1.01 },
  ];
  const calibration = buckets.map((b) => {
    const xs = nonFlat.filter((x) => x.d.confidence >= b.lo && x.d.confidence < b.hi);
    return {
      bucket: b.bucket,
      predicted: (b.lo + Math.min(b.hi, 1)) / 2,
      actual: xs.length ? xs.filter((x) => x.hit).length / xs.length : 0,
      n: xs.length,
    };
  });

  const diagnosis: DiagnosisEntry[] =
    kind === "holdout"
      ? []
      : nonFlat
          .filter((x) => !x.hit)
          .map((x) => {
            const kinds: DiagnosisKind[] = ["never_searched", "seen_not_opened", "read_and_ignored"];
            const dk: DiagnosisKind = x.kind === "proven" ? kinds[Math.floor(rand() * 3)] : "memory_not_evidence";
            const src = SOURCES[Math.floor(rand() * 3)];
            return {
              decisionId: x.d.id,
              itemId: x.d.itemId,
              simDate: x.d.simDate,
              kind: dk,
              evidenceUrl: dk === "memory_not_evidence" ? undefined : `https://${src.domain}${src.path(x.d.itemId, x.d.simDate)}`,
              evidenceCapturedAt: dk === "memory_not_evidence" ? undefined : addDays(x.d.simDate, -2),
            };
          });
  const countKind = (k: DiagnosisKind) => diagnosis.filter((x) => x.kind === k).length;
  const recommendations: Recommendation[] =
    kind === "holdout"
      ? []
      : [
          {
            title: "Make proof mandatory",
            why: `${countKind("memory_not_evidence")} losing decisions came from memory, with no valid page from before the simulated day.`,
            patch: { requireProof: true, minConfidence: 0.6 },
            estimatedFlips: Math.round(countKind("memory_not_evidence") * 0.45),
          },
          {
            title: "Add official filings to sources",
            why: `${countKind("never_searched")} losing decisions had a filing or press release before the date that no query found.`,
            patch: { preferDomains: ["sec.gov", "investor.example-ir.com"], avoidDomains: ["reddit.com"] },
            estimatedFlips: Math.round(countKind("never_searched") * 0.6),
          },
          {
            title: "Open the top results before deciding",
            why: `${countKind("seen_not_opened")} losing decisions had the right page in their search results, never opened.`,
            patch: { maxToolCallsPerStep: 8 },
            estimatedFlips: Math.round(countKind("seen_not_opened") * 0.5),
          },
        ].sort((a, b) => b.estimatedFlips - a.estimatedFlips);

  const keenableUsd = toolCalls.reduce((s, t) => s + t.cost.keenableUsd, 0);
  const llmUsd = toolCalls.reduce((s, t) => s + t.cost.llmUsd, 0) + decisions.length * 0.0011;
  const creditsCharged = reserved;
  const report: Report = {
    runId,
    benchmarkId: benchmark.id,
    kind,
    agentId: opts.agentId ?? "demo-agent",
    configVersion: opts.configVersion ?? 1,
    period,
    equity,
    rawReturnPct,
    provenReturnPct,
    score,
    attemptPenalty,
    counters,
    bySource,
    calibration,
    diagnosis,
    recommendations,
    cost: { keenableUsd, llmUsd, totalUsd: keenableUsd + llmUsd },
    creditsCharged,
    certificate: {
      runId,
      summaryHash: hex(rand, 64),
      signature: hex(rand, 64),
      issuedAt: new Date(clock + 4000).toISOString(),
    },
  };
  events.push({ type: "status", data: { status: "scoring", currentStep: steps.length - 1, simDate: steps[steps.length - 1] } });
  events.push({ type: "report", data: report });
  events.push({ type: "status", data: { status: "done", currentStep: steps.length - 1, simDate: steps[steps.length - 1] } });

  return { run: { ...run, status: "done", currentStep: steps.length - 1, creditsCharged, finishedAt: report.certificate.issuedAt }, benchmark, events, report };
}

/** Known generated sample runs (autopilot iterations and holdouts). */
export const SAMPLE_RUN_VARIANTS: Record<string, Omit<SampleRunOptions, "id">> = {
  "sample-markets-v1": { seed: 20251203, provenHitRate: 0.48, configVersion: 1, attempt: 1 },
  "sample-markets-v2": { seed: 11, mix: { proven: 0.72, memory: 0.1, cheated: 0.12, invented: 0.06 }, provenHitRate: 0.58, configVersion: 2, attempt: 2 },
  "sample-markets-v3": { seed: 12, mix: { proven: 0.82, memory: 0.06, cheated: 0.08, invented: 0.04 }, provenHitRate: 0.63, configVersion: 3, attempt: 3 },
  "sample-markets-v4": { seed: 13, mix: { proven: 0.86, memory: 0.05, cheated: 0.06, invented: 0.03 }, provenHitRate: 0.66, configVersion: 4, attempt: 4 },
  "sample-markets-holdout-v1": { kind: "holdout", seed: 31, provenHitRate: 0.5, configVersion: 1, attempt: 4 },
  "sample-markets-holdout-best": {
    kind: "holdout",
    seed: 32,
    mix: { proven: 0.86, memory: 0.05, cheated: 0.06, invented: 0.03 },
    provenHitRate: 0.7,
    configVersion: 4,
    attempt: 4,
  },
};

/**
 * HARNESS sample fixture (data/demo/fixtures): hand-written decisions and proof statuses on the Mini benchmark,
 * curves and score computed by src/bench/score.ts from real prices. Still SAMPLE, not a recorded run.
 */
function harnessSample(): SampleRun {
  const f = harnessEvents as unknown as { run: Run; events: { type: string; data: unknown }[] };
  const report = harnessReport as unknown as Report;
  const benchmark = SAMPLE_BENCHMARKS.find((b) => b.id === f.run.request.benchmarkId) ?? SAMPLE_BENCHMARKS[0];
  return {
    run: f.run,
    benchmark,
    events: f.events.map((e) => ({ type: e.type, data: e.data }) as RunEvent),
    report,
  };
}

const cache = new Map<string, SampleRun>();
/** Any unknown id (e.g. "demo") replays the HARNESS fixture; generated variants serve the autopilot sample. */
export function sampleRun(id = "demo"): SampleRun {
  const hit = cache.get(id);
  if (hit) return hit;
  const variant = SAMPLE_RUN_VARIANTS[id];
  const r = variant ? makeSampleRun({ ...variant, id }) : harnessSample();
  cache.set(id, r);
  return r;
}
