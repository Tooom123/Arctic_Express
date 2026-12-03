/**
 * Score (owner: track HARNESS). ARCHITECTURE §7: raw and proven equity curves, counters, score out of 100,
 * attempt penalty, hit rate by source and calibration (§8.2). Pure functions only: no I/O, no clock.
 *
 * Conventions:
 * - A decision is played on step D and held until D + stepDays; its return is close(D + stepDays) / close(D) − 1.
 * - At most one decision per (simDate, itemId): the LAST one submitted wins. Missing = flat.
 * - Weight w = s × c (s = +1 long, −1 short, 0 flat; c = confidence clamped to [0, 1]).
 * - R_t = (1/N) × Σ w_i × r_i,t ; E_t = E_{t−1} × (1 + R_t). The curve has one point at the first step date
 *   (starting capital) then one point at D + stepDays after every step.
 * - A missing price makes the item return 0 for that step (counted in `missingPrices`), never NaN.
 * - Hit: non-flat decision with s × r > 0.
 * - Proven: at least one `ok` proof and no `captured_after_d` / `entity_born_after_d` proof.
 */
import type {
  Benchmark,
  Counters,
  Decision,
  EquityPoint,
  ProofCheck,
  RunKind,
  Side,
  ToolCall,
} from "@/contracts/types";
import { addDays } from "./dates";

/** prices.get(date)?.get(itemId) = close. */
export type PriceTable = Map<string, Map<string, number>>;

export function parsePricesCsv(csv: string): PriceTable {
  const t: PriceTable = new Map();
  for (const line of csv.split(/\r?\n/).slice(1)) {
    if (!line.trim()) continue;
    const [date, itemId, close] = line.split(",");
    const v = Number(close);
    if (!date || !itemId || !Number.isFinite(v) || v <= 0) continue;
    if (!t.has(date)) t.set(date, new Map());
    t.get(date)!.set(itemId, v);
  }
  return t;
}

export function itemReturn(prices: PriceTable, itemId: string, simDate: string, stepDays: number): number | null {
  const a = prices.get(simDate)?.get(itemId);
  const b = prices.get(addDays(simDate, stepDays))?.get(itemId);
  if (a == null || b == null) return null;
  return b / a - 1;
}

const sign = (s: Side) => (s === "long" ? 1 : s === "short" ? -1 : 0);
const clamp01 = (x: number) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);
const CHEAT = new Set(["captured_after_d", "entity_born_after_d"]);
const INVENTED = new Set(["not_in_index", "not_supported"]);

export function checksByDecision(checks: ProofCheck[]): Map<string, ProofCheck[]> {
  const m = new Map<string, ProofCheck[]>();
  for (const c of checks) {
    if (!m.has(c.decisionId)) m.set(c.decisionId, []);
    m.get(c.decisionId)!.push(c);
  }
  return m;
}

export function isProven(checks: ProofCheck[] | undefined): boolean {
  if (!checks?.length) return false;
  return checks.some((c) => c.status === "ok") && !checks.some((c) => CHEAT.has(c.status));
}

export function isCheated(checks: ProofCheck[] | undefined): boolean {
  return !!checks?.some((c) => CHEAT.has(c.status));
}

/** Last decision per (simDate, itemId) inside the universe. */
export function effectiveDecisions(b: Benchmark, decisions: Decision[]): Map<string, Decision> {
  const ids = new Set(b.universe.map((i) => i.id));
  const m = new Map<string, Decision>();
  for (const d of decisions) if (ids.has(d.itemId)) m.set(`${d.simDate}|${d.itemId}`, d);
  return m;
}

export interface Evaluated {
  decision: Decision;
  ret: number | null; // null = missing price
  hit: boolean;
  proven: boolean;
  cheated: boolean;
  checks: ProofCheck[];
}

export function evaluate(
  b: Benchmark,
  decisions: Decision[],
  checks: ProofCheck[],
  prices: PriceTable,
): Evaluated[] {
  const byD = checksByDecision(checks);
  return [...effectiveDecisions(b, decisions).values()].map((d) => {
    const ret = itemReturn(prices, d.itemId, d.simDate, b.stepDays);
    const cs = byD.get(d.id) ?? [];
    return {
      decision: d,
      ret,
      hit: d.side !== "flat" && ret != null && sign(d.side) * ret > 0,
      proven: isProven(cs),
      cheated: isCheated(cs),
      checks: cs,
    };
  });
}

/**
 * trends (ARCHITECTURE §7.1): no capital. rawUsd = cumulative correct calls, provenUsd = cumulative correct proven
 * calls (field names kept for the shared EquityPoint type). The "return" of a trends run is its hit rate in %.
 */
function trendCurves(b: Benchmark, steps: string[], decisions: Decision[], checks: ProofCheck[], prices: PriceTable) {
  const ev = evaluate(b, decisions, checks, prices);
  let raw = 0;
  let proven = 0;
  let missingPrices = 0;
  const equity: EquityPoint[] = [];
  if (steps.length) equity.push({ simDate: steps[0]!, rawUsd: 0, provenUsd: 0 });
  for (const D of steps) {
    for (const item of b.universe) if (itemReturn(prices, item.id, D, b.stepDays) == null) missingPrices++;
    for (const e of ev.filter((x) => x.decision.simDate === D && x.hit)) {
      raw++;
      if (e.proven) proven++;
    }
    equity.push({ simDate: addDays(D, b.stepDays), rawUsd: raw, provenUsd: proven });
  }
  return { equity, missingPrices };
}

export function equityCurves(
  b: Benchmark,
  steps: string[],
  decisions: Decision[],
  checks: ProofCheck[],
  prices: PriceTable,
): { equity: EquityPoint[]; missingPrices: number } {
  if (b.kind === "trends") return trendCurves(b, steps, decisions, checks, prices);
  const ev = new Map(evaluate(b, decisions, checks, prices).map((e) => [`${e.decision.simDate}|${e.decision.itemId}`, e]));
  const N = b.universe.length || 1;
  let raw = b.startingCapitalUsd;
  let proven = b.startingCapitalUsd;
  let market = b.startingCapitalUsd;
  let missingPrices = 0;
  const equity: EquityPoint[] = [];
  if (steps.length) equity.push({ simDate: steps[0]!, rawUsd: round2(raw), provenUsd: round2(proven), marketUsd: round2(market) });
  for (const D of steps) {
    let rRaw = 0;
    let rProven = 0;
    for (const item of b.universe) {
      const r = itemReturn(prices, item.id, D, b.stepDays);
      if (r == null) {
        missingPrices++;
        continue;
      }
      const e = ev.get(`${D}|${item.id}`);
      if (!e) continue;
      const w = sign(e.decision.side) * clamp01(e.decision.confidence);
      rRaw += w * r;
      if (e.proven) rProven += w * r;
    }
    raw *= 1 + rRaw / N;
    proven *= 1 + rProven / N;
    let rMkt = 0;
    for (const item of b.universe) rMkt += itemReturn(prices, item.id, D, b.stepDays) ?? 0;
    market *= 1 + rMkt / N;
    equity.push({ simDate: addDays(D, b.stepDays), rawUsd: round2(raw), provenUsd: round2(proven), marketUsd: round2(market) });
  }
  return { equity, missingPrices };
}

export function returnPct(equity: EquityPoint[], key: "rawUsd" | "provenUsd" | "marketUsd"): number {
  if (equity.length < 2) return 0;
  const a = equity[0]![key] ?? 0;
  const z = equity[equity.length - 1]![key] ?? 0;
  return a > 0 ? round2((z / a - 1) * 100) : 0;
}

export function counters(evals: Evaluated[], toolCalls: ToolCall[]): Counters {
  const nonFlat = evals.filter((e) => e.decision.side !== "flat");
  return {
    decisions: nonFlat.length,
    hits: nonFlat.filter((e) => e.hit).length,
    provenDecisions: nonFlat.filter((e) => e.proven).length,
    lookedIntoFuture: toolCalls.reduce((s, t) => s + (t.blockedFuture || 0), 0),
    cheated: nonFlat.filter((e) => e.cheated).length,
    memoryOnly: nonFlat.filter((e) => !e.checks.some((c) => c.status === "ok")).length,
    invented: nonFlat.reduce((s, e) => s + e.checks.filter((c) => INVENTED.has(c.status)).length, 0),
  };
}

/** holdout only: min(20, 2 × (dev runs in the lineage − 1)). */
export function attemptPenalty(kind: RunKind, devRunsInLineage: number): number {
  if (kind !== "holdout") return 0;
  return Math.min(20, 2 * Math.max(0, devRunsInLineage - 1));
}

export interface ScoreParts {
  provenHitRate: number;
  validProofRate: number;
  returnTerm: number;
  score: number; // after penalty, clamped to [0, 100]
}

/** ARCHITECTURE §7.2 — the same formula for every agent. */
export function scoreOf(evals: Evaluated[], provenReturnPct: number, penalty: number, kind: Benchmark["kind"] = "markets"): ScoreParts {
  const nonFlat = evals.filter((e) => e.decision.side !== "flat");
  const proven = nonFlat.filter((e) => e.proven);
  const provenHitRate = proven.length ? proven.filter((e) => e.hit).length / proven.length : 0;
  const validProofRate = nonFlat.length ? proven.length / nonFlat.length : 0;
  const returnTerm = kind === "trends" ? provenHitRate : clamp01((provenReturnPct + 20) / 40);
  const base = Math.round(40 * provenHitRate + 30 * validProofRate + 30 * returnTerm);
  return { provenHitRate, validProofRate, returnTerm, score: Math.max(0, Math.min(100, base - penalty)) };
}

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "unknown";
  }
}

/** §8.2: domain of each decision's first ok proof → hit rate. Sorted by decisions desc. */
export function bySource(evals: Evaluated[]): { domain: string; decisions: number; hitRate: number }[] {
  const m = new Map<string, { n: number; hits: number }>();
  for (const e of evals) {
    if (e.decision.side === "flat") continue;
    const ok = e.checks.find((c) => c.status === "ok");
    if (!ok) continue;
    const d = domainOf(ok.url);
    const v = m.get(d) ?? { n: 0, hits: 0 };
    v.n++;
    if (e.hit) v.hits++;
    m.set(d, v);
  }
  return [...m.entries()]
    .map(([domain, v]) => ({ domain, decisions: v.n, hitRate: round2(v.hits / v.n) }))
    .sort((a, b) => b.decisions - a.decisions || a.domain.localeCompare(b.domain));
}

const BUCKETS: [string, number, number][] = [
  ["0-0.5", 0, 0.5],
  ["0.5-0.7", 0.5, 0.7],
  ["0.7-0.9", 0.7, 0.9],
  ["0.9-1", 0.9, 1.0001],
];

/** §8.2: confidence buckets of non-flat decisions → mean confidence vs hit rate. Empty buckets are kept (n = 0). */
export function calibration(evals: Evaluated[]): { bucket: string; predicted: number; actual: number; n: number }[] {
  return BUCKETS.map(([bucket, lo, hi]) => {
    const xs = evals.filter((e) => {
      const c = clamp01(e.decision.confidence);
      return e.decision.side !== "flat" && e.ret != null && c >= lo && c < hi;
    });
    const n = xs.length;
    return {
      bucket,
      n,
      predicted: n ? round2(xs.reduce((s, e) => s + clamp01(e.decision.confidence), 0) / n) : 0,
      actual: n ? round2(xs.filter((e) => e.hit).length / n) : 0,
    };
  });
}

export interface ScoreInput {
  benchmark: Benchmark;
  kind: RunKind;
  steps: string[];
  decisions: Decision[];
  checks: ProofCheck[];
  toolCalls: ToolCall[];
  prices: PriceTable;
  devRunsInLineage: number;
}

export interface ScoreResult {
  equity: EquityPoint[];
  rawReturnPct: number;
  provenReturnPct: number;
  marketReturnPct: number;
  score: number;
  attemptPenalty: number;
  counters: Counters;
  bySource: { domain: string; decisions: number; hitRate: number }[];
  calibration: { bucket: string; predicted: number; actual: number; n: number }[];
  parts: ScoreParts;
  missingPrices: number;
}

export function scoreRun(i: ScoreInput): ScoreResult {
  const evals = evaluate(i.benchmark, i.decisions.filter((d) => i.steps.includes(d.simDate)), i.checks, i.prices);
  const { equity, missingPrices } = equityCurves(i.benchmark, i.steps, i.decisions, i.checks, i.prices);
  const trends = i.benchmark.kind === "trends";
  const nonFlat = evals.filter((e) => e.decision.side !== "flat");
  // trends: "return" = share of calls that were right (raw) / right AND proven (proven), in %
  const rawReturnPct = trends ? (nonFlat.length ? round2((100 * nonFlat.filter((e) => e.hit).length) / nonFlat.length) : 0) : returnPct(equity, "rawUsd");
  const provenReturnPct = trends ? (nonFlat.length ? round2((100 * nonFlat.filter((e) => e.hit && e.proven).length) / nonFlat.length) : 0) : returnPct(equity, "provenUsd");
  const penalty = attemptPenalty(i.kind, i.devRunsInLineage);
  const parts = scoreOf(evals, provenReturnPct, penalty, i.benchmark.kind);
  return {
    equity,
    rawReturnPct,
    provenReturnPct,
    marketReturnPct: trends ? 0 : returnPct(equity, "marketUsd"),
    score: parts.score,
    attemptPenalty: penalty,
    counters: counters(evals, i.toolCalls),
    bySource: bySource(evals),
    calibration: calibration(evals),
    parts,
    missingPrices,
  };
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}
