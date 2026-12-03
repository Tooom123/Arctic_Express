/**
 * Improvement page data (owner: SHOW). Reads data/demo/improvement.json (written by `npm run sources -- --phase report`)
 * and the run files in data/demo/sources/runs/. Every number on the page is computed here from those files.
 * Smoke-test runs (a single question) are ignored everywhere.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadTrendSources } from "@/bench/trend-sources-data";
import { normUrl } from "@/bench/sources";

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === "object" ? (x as Obj) : {});
const arr = (x: unknown): Obj[] => (Array.isArray(x) ? x.map(obj) : []);
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const str = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : []);
const RUNS_DIR = join(process.cwd(), "data/demo/sources/runs");

/** Plain-language line per version, for a non-technical audience (from VERSIONS change/why in scripts/sources-bench.ts). */
const PLAIN: Record<number, string> = {
  1: "Searches once, cites what comes back",
  2: "Dates its searches, looks in forums and communities",
  3: "Opens the earliest pages, follows their links back",
  4: "Only cites pages it actually saw",
  5: "Digs deeper: more searches, opens at least 5 pages",
  6: "Same method as v5, stronger model",
};

export interface Run {
  runId: string;
  lineage: string;
  score: number;
}
export interface Version {
  v: number;
  plain: string;
  dev: { n: number; mean: number; ci: number | null; runs: Run[]; invented: number | null; lead: number | null; weightedRecall: number | null };
  ho: { n: number; mean: number; ci: number | null; runs: Run[]; trends: number | null; perTrend: Map<string, number> } | null;
}
export interface Headline {
  best: number;
  base: number;
  delta: number;
  split: "heldout" | "design";
  trends: number | null;
  p: number;
  test: string;
  bestStats: { mean: number; ci: number | null; n: number };
  baseStats: { mean: number; ci: number | null; n: number };
}
/** The "scale" block of improvement.json: every non-design trend, one live run per version, paired per trend vs v1. */
export interface ScaleHeadline {
  version: number;
  trends: number;
  delta: number;
  deltaCi: number | null;
  better: number;
  worse: number;
  p: number;
  significant: boolean;
  test: string;
  best: { mean: number; ci: number | null; lead: number | null; invented: number | null } | null;
  base: { mean: number; ci: number | null; lead: number | null; invented: number | null } | null;
  /** Every version of the scale evaluation (one run each, smoke runs of a single trend left out), for the chart. */
  bars: { v: number; mean: number; ci: number | null }[];
  /** A paired test on lead days in the scale block, when HARNESS records one (any `lead*` object with significantAt05). */
  leadTest: { significant: boolean; p: number | null } | null;
}

export interface Place {
  url: string;
  date: string;
  found: boolean;
}
export interface BeforeAfter {
  trend: string;
  d: string;
  m: string;
  total: number;
  base: { v: number; found: number; places: Place[]; runId: string };
  best: { v: number; found: number; places: Place[]; runId: string };
}

const meanOf = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);

/** Exact two-sample permutation test on the difference of means (same as scripts/sources-bench.ts permutationP). */
export function permutationP(x: number[], y: number[]): number {
  const all = [...x, ...y];
  const obs = Math.abs(meanOf(y) - meanOf(x));
  let hits = 0;
  let total = 0;
  const rec = (start: number, picked: number[]) => {
    if (picked.length === x.length) {
      const xs = picked.map((i) => all[i]!);
      const ys = all.filter((_, i) => !picked.includes(i));
      total++;
      if (Math.abs(meanOf(ys) - meanOf(xs)) >= obs - 1e-9) hits++;
      return;
    }
    for (let i = start; i < all.length; i++) rec(i + 1, [...picked, i]);
  };
  rec(0, []);
  return total ? hits / total : 1;
}
/** Paired sign-flip permutation test (same as scripts/sources-bench.ts pairedP). */
function pairedP(diffs: number[]): number {
  const n = diffs.length;
  if (!n) return 1;
  const obs = Math.abs(meanOf(diffs));
  let hits = 0;
  const total = 2 ** Math.min(n, 16);
  for (let mask = 0; mask < total; mask++) {
    const s = diffs.slice(0, 16).reduce((acc, d, i) => acc + ((mask >> i) & 1 ? -d : d), 0) + diffs.slice(16).reduce((a, b) => a + b, 0);
    if (Math.abs(s / n) >= obs - 1e-9) hits++;
  }
  return hits / total;
}

interface RunQuestion {
  trendId: string;
  d: string;
  m: string;
  touched: Set<string>;
}
function readRun(runId: string): RunQuestion[] | null {
  const f = join(RUNS_DIR, `${runId}.json`);
  if (!existsSync(f)) return null;
  try {
    const qs = arr(obj(JSON.parse(readFileSync(f, "utf8"))).questions);
    if (qs.length <= 1) return null; // smoke test
    return qs.map((q) => {
      const fetched = arr(q.toolCalls)
        .filter((t) => t.tool === "fetch")
        .flatMap((t) => [String(obj(t.args).url ?? ""), ...str(t.urls)]);
      return { trendId: String(q.trendId), d: String(q.d), m: String(q.m), touched: new Set([...str(q.cited), ...str(q.opened), ...fetched].filter(Boolean).map(normUrl)) };
    });
  } catch {
    return null;
  }
}
const questionCount = (runId: string): number => {
  const f = join(RUNS_DIR, `${runId}.json`);
  try {
    return existsSync(f) ? arr(obj(JSON.parse(readFileSync(f, "utf8"))).questions).length : 0;
  } catch {
    return 0;
  }
};

/** Mean over runs of each run's median lead days (summary.leadDaysMedian in its run file); null when none has one. */
function leadOf(runs: Run[]): number | null {
  const xs = runs
    .map((r) => {
      try {
        const f = join(RUNS_DIR, `${r.runId}.json`);
        return existsSync(f) ? num(obj(obj(JSON.parse(readFileSync(f, "utf8"))).summary).leadDaysMedian) : null;
      } catch {
        return null;
      }
    })
    .filter((x): x is number => x != null);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

/** The report's `headline` block (written by HARNESS): paired gains on unseen trends, kept only when p < 0.05. */
export interface UnseenGains {
  /** headline.design: the design-set result the report states (v1 vs v4, repeated live runs). */
  design: { delta: number; p: number } | null;
  /** headline.sourceScoreUnseen: source score on unseen trends (shown as a secondary line unless significant). */
  scoreUnseen: { trends: number; delta: number; p: number | null; significant: boolean } | null;
  lead: { trends: number; base: number; best: number; delta: number; ratio: number; p: number } | null;
  recall: { trends: number; base: number; best: number; pct: number; p: number } | null;
}
function unseenOf(raw: Obj): UnseenGains {
  const h = obj(raw.headline);
  const l = obj(h.lead);
  const r = obj(h.recallSeen);
  const ok = (p: number | null) => p != null && p < 0.05;
  const lead =
    num(l.trends) && num(l.v1MeanDays) != null && num(l.v4MeanDays) != null && num(l.ratio) != null && ok(num(l.pSignFlip))
      ? { trends: num(l.trends)!, base: num(l.v1MeanDays)!, best: num(l.v4MeanDays)!, delta: num(l.deltaDays) ?? num(l.v4MeanDays)! - num(l.v1MeanDays)!, ratio: num(l.ratio)!, p: num(l.pSignFlip)! }
      : null;
  const recall =
    num(r.trends) && num(r.v1) != null && num(r.v4) != null && num(r.relativePct) != null && ok(num(r.pSignFlip))
      ? { trends: num(r.trends)!, base: num(r.v1)!, best: num(r.v4)!, pct: num(r.relativePct)!, p: num(r.pSignFlip)! }
      : null;
  const d = obj(h.design);
  const design = num(d.deltaPoints) != null && num(d.pExactPermutation) != null ? { delta: num(d.deltaPoints)!, p: num(d.pExactPermutation)! } : null;
  const su = obj(h.sourceScoreUnseen);
  const scoreUnseen =
    num(su.trends) && num(su.deltaPoints) != null
      ? { trends: num(su.trends)!, delta: num(su.deltaPoints)!, p: num(su.pSignFlip), significant: su.significantAt05 === true }
      : null;
  return { design, scoreUnseen, lead, recall };
}

function scaleOf(raw: Obj, prefer: number | null): ScaleHeadline | null {
  if (!raw.scale || typeof raw.scale !== "object") return null;
  const sc = obj(raw.scale);
  const paired = arr(sc.paired).filter((x) => num(x.version) != null && num(x.deltaMean) != null && (num(x.trends) ?? 0) > 1);
  if (!paired.length) return null;
  const pick = paired.find((x) => num(x.version) === prefer) ?? [...paired].sort((a, b) => (num(b.version) ?? 0) - (num(a.version) ?? 0))[0];
  const stats = (v: number) => {
    const r = arr(sc.versions).find((x) => num(x.version) === v);
    return r ? { mean: num(r.sourceScoreMean) ?? NaN, ci: num(r.sourceScoreCi95) ?? null, lead: num(r.leadDaysMedian) ?? null, invented: num(r.invented) ?? null } : null;
  };
  const version = num(pick.version)!;
  const p = num(pick.pSignFlip) ?? 1;
  return {
    version,
    trends: num(pick.trends)!,
    delta: num(pick.deltaMean)!,
    deltaCi: num(pick.deltaCi95) ?? null,
    better: num(pick.better) ?? 0,
    worse: num(pick.worse) ?? 0,
    p,
    significant: typeof pick.significantAt05 === "boolean" ? pick.significantAt05 : p < 0.05,
    test: typeof pick.test === "string" ? pick.test : "paired sign-flip test per trend",
    best: stats(version),
    base: stats(num(pick.vs) ?? 1),
    bars: arr(sc.versions)
      .filter((x) => num(x.version) != null && num(x.sourceScoreMean) != null && (num(x.trends) ?? 0) > 1)
      .map((x) => ({ v: num(x.version)!, mean: num(x.sourceScoreMean)!, ci: num(x.sourceScoreCi95) ?? null }))
      .sort((a, b) => a.v - b.v),
    leadTest: (() => {
      const k = Object.keys(pick).find((key) => /lead/i.test(key) && typeof pick[key] === "object" && pick[key] !== null);
      if (!k) return null;
      const t = obj(pick[k]);
      if (typeof t.significantAt05 !== "boolean") return null;
      return { significant: t.significantAt05, p: num(t.pSignFlip) ?? num(t.p) };
    })(),
  };
}

export function loadImprovement(): {
  versions: Version[];
  headline: Headline | null;
  single: Version | null;
  designTrends: number | null;
  beforeAfter: BeforeAfter | null;
  scale: ScaleHeadline | null;
  unseen: UnseenGains;
} | null {
  const file = join(process.cwd(), "data/demo/improvement.json");
  if (!existsSync(file)) return null;
  let raw: Obj;
  try {
    raw = obj(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    return null;
  }
  const runsOf = (x: unknown): Run[] =>
    arr(x)
      .map((r) => ({ runId: String(r.runId ?? ""), lineage: String(r.lineage ?? ""), score: num(r.sourceScore) ?? NaN }))
      .filter((r) => Number.isFinite(r.score) && questionCount(r.runId) !== 1);
  const ci = (xs: number[]) => {
    if (xs.length < 2) return null;
    const T95 = [NaN, 12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23];
    const m = meanOf(xs);
    const sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
    return ((T95[Math.min(xs.length - 1, 10)] ?? 2) * sd) / Math.sqrt(xs.length);
  };
  const versions: Version[] = arr(raw.rows)
    .map((r) => {
      const v = num(r.version) ?? 0;
      const dev = obj(r.dev);
      const devRuns = runsOf(dev.runs);
      const ho = r.heldout ? obj(r.heldout) : null;
      const hoRuns = ho ? runsOf(ho.runs) : [];
      const sameDev = devRuns.length === num(dev.n);
      return {
        v,
        plain: PLAIN[v] ?? String(r.change ?? ""),
        dev: {
          n: devRuns.length,
          mean: sameDev ? (num(dev.sourceScoreMean) ?? meanOf(devRuns.map((x) => x.score))) : meanOf(devRuns.map((x) => x.score)),
          ci: sameDev ? num(dev.sourceScoreCi95) : ci(devRuns.map((x) => x.score)),
          runs: devRuns,
          invented: num(dev.invented),
          lead: leadOf(devRuns),
          weightedRecall: num(dev.weightedRecall),
        },
        ho:
          ho && hoRuns.length
            ? {
                n: hoRuns.length,
                mean: num(ho.sourceScoreMean) ?? meanOf(hoRuns.map((x) => x.score)),
                ci: num(ho.sourceScoreCi95),
                runs: hoRuns,
                trends: num(ho.questionsPerRun),
                perTrend: new Map(arr(ho.perTrend).map((q) => [String(q.trendId), num(q.sourceScoreMean) ?? 0])),
              }
            : null,
      };
    })
    .filter((x) => x.v > 0 && x.dev.n > 0)
    .sort((a, b) => a.v - b.v);

  const v1 = versions.find((x) => x.v === 1) ?? null;
  const candidates = versions.filter((x) => x.v > 1 && x.dev.n >= 2).sort((a, b) => b.dev.mean - a.dev.mean);
  const best = candidates[0] ?? null;
  let headline: Headline | null = null;
  if (v1 && best) {
    if (v1.ho && best.ho) {
      const diffs = [...best.ho.perTrend].filter(([t]) => v1.ho!.perTrend.has(t)).map(([t, s]) => s - v1.ho!.perTrend.get(t)!);
      headline = {
        best: best.v,
        base: 1,
        delta: best.ho.mean - v1.ho.mean,
        split: "heldout",
        trends: diffs.length || best.ho.trends,
        p: diffs.length ? pairedP(diffs) : permutationP(v1.ho.runs.map((r) => r.score), best.ho.runs.map((r) => r.score)),
        test: diffs.length ? "paired sign-flip test per trend" : "exact permutation test",
        bestStats: { mean: best.ho.mean, ci: best.ho.ci, n: best.ho.n },
        baseStats: { mean: v1.ho.mean, ci: v1.ho.ci, n: v1.ho.n },
      };
    } else {
      headline = {
        best: best.v,
        base: 1,
        delta: best.dev.mean - v1.dev.mean,
        split: "design",
        trends: null,
        p: permutationP(v1.dev.runs.map((r) => r.score), best.dev.runs.map((r) => r.score)),
        test: "exact permutation test",
        bestStats: { mean: best.dev.mean, ci: best.dev.ci, n: best.dev.n },
        baseStats: { mean: v1.dev.mean, ci: v1.dev.ci, n: v1.dev.n },
      };
    }
  }
  const newest = versions.at(-1) ?? null;
  const single = newest && newest.dev.n === 1 && newest.v !== best?.v ? newest : null;

  const mainRun = (x: Version | null) => (x ? (x.dev.runs.find((r) => r.lineage === "sources") ?? x.dev.runs[0])?.runId : undefined);
  const baseQs = mainRun(v1) ? readRun(mainRun(v1)!) : null;
  const bestQs = mainRun(best) ? readRun(mainRun(best)!) : null;
  const designTrends = baseQs?.length ?? null;
  if (headline && headline.split === "design") headline.trends = designTrends;

  let beforeAfter: BeforeAfter | null = null;
  if (v1 && best && baseQs && bestQs) {
    try {
      const { trends, places } = loadTrendSources();
      let top: { gain: number; ba: BeforeAfter } | null = null;
      for (const qa of baseQs) {
        const qb = bestQs.find((q) => q.trendId === qa.trendId);
        if (!qb) continue;
        const truth = places.filter((p) => p.trendId === qa.trendId && p.capturedAt.slice(0, 10) < qa.d).sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
        if (!truth.length) continue;
        const mk = (q: RunQuestion): Place[] => truth.map((p) => ({ url: p.url, date: p.capturedAt.slice(0, 10), found: q.touched.has(normUrl(p.url)) }));
        const pa = mk(qa);
        const pb = mk(qb);
        const fa = pa.filter((p) => p.found).length;
        const fb = pb.filter((p) => p.found).length;
        const gain = fb - fa;
        if (gain > 0 && (!top || gain > top.gain || (gain === top.gain && fb > top.ba.best.found))) {
          top = {
            gain,
            ba: {
              trend: trends.find((t) => t.id === qa.trendId)?.label ?? qa.trendId,
              d: qa.d,
              m: qa.m,
              total: truth.length,
              base: { v: 1, found: fa, places: pa, runId: mainRun(v1)! },
              best: { v: best.v, found: fb, places: pb, runId: mainRun(best)! },
            },
          };
        }
      }
      beforeAfter = top?.ba ?? null;
    } catch {
      beforeAfter = null;
    }
  }
  return { versions, headline, single, designTrends, beforeAfter, scale: scaleOf(raw, best?.v ?? null), unseen: unseenOf(raw) };
}
