/**
 * Memory curve (RESEARCH). Pure statistics for scripts/memory-curve.ts: what a Verda model knows about each month,
 * measured as a forced contrast between a true statement and a foil (same event, one detail changed).
 * An ignorant model has no reason to rate the true one above the foil, so "known" (pTrue − pFoil ≥ MARGIN) and
 * "wrong" (pFoil − pTrue ≥ MARGIN) are symmetric under ignorance: the wrong rate is the built-in noise floor.
 */
export const MARGIN = 30;

export interface CurveAnswer {
  eventId: string;
  month: string; // YYYY-MM, the month the event happened in
  eventDate: string; // YYYY-MM-DD
  model: string;
  condition: "plain" | "asof";
  pTrue: number; // 0..100
  pFoil: number;
}

export const isKnown = (a: Pick<CurveAnswer, "pTrue" | "pFoil">) => a.pTrue - a.pFoil >= MARGIN;
export const isWrong = (a: Pick<CurveAnswer, "pTrue" | "pFoil">) => a.pFoil - a.pTrue >= MARGIN;

/** Wilson 95% interval, in percent, one decimal. */
export function wilson(k: number, n: number): [number, number] {
  if (!n) return [0, 100];
  const z = 1.96;
  const p = k / n;
  const den = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / den;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  const r = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 1000) / 10;
  return [r(mid - half), r(mid + half)];
}

export interface Bucket {
  month: string;
  n: number;
  known: number;
  wrong: number;
  knownRate: number;
  ci95: [number, number];
  meanGap: number; // mean (pTrue − pFoil), points
}

export function byMonth(answers: CurveAnswer[]): Bucket[] {
  const m = new Map<string, CurveAnswer[]>();
  for (const a of answers) m.set(a.month, [...(m.get(a.month) ?? []), a]);
  return [...m.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, xs]) => {
      const known = xs.filter(isKnown).length;
      return {
        month,
        n: xs.length,
        known,
        wrong: xs.filter(isWrong).length,
        knownRate: Math.round((known / xs.length) * 1000) / 1000,
        ci95: wilson(known, xs.length),
        meanGap: Math.round((xs.reduce((s, a) => s + a.pTrue - a.pFoil, 0) / xs.length) * 10) / 10,
      };
    });
}

const ll = (k: number, n: number) => {
  if (!n) return 0;
  const p = Math.min(1 - 1e-6, Math.max(1e-6, k / n));
  return k * Math.log(p) + (n - k) * Math.log(1 - p);
};

export interface Cutoff {
  cutoff: string | null; // last month the model still knows (YYYY-MM); null = no drop found
  before: { known: number; n: number; rate: number };
  after: { known: number; n: number; rate: number };
  llGain: number; // log-likelihood gain of the two-level model over one level (≥ ~3 is a clear step)
}

/**
 * Effective knowledge cutoff: the month split that best explains the series as "high rate up to the cutoff, low
 * rate after" (maximum binomial likelihood, the rate must drop). Months are YYYY-MM strings.
 */
export function changepoint(answers: Pick<CurveAnswer, "month" | "pTrue" | "pFoil">[]): Cutoff {
  const months = [...new Set(answers.map((a) => a.month))].sort();
  const stat = (xs: typeof answers) => ({ known: xs.filter(isKnown).length, n: xs.length });
  const all = stat(answers);
  let best: Cutoff = {
    cutoff: null,
    before: { ...all, rate: all.n ? all.known / all.n : 0 },
    after: { known: 0, n: 0, rate: 0 },
    llGain: 0,
  };
  for (let i = 0; i < months.length - 1; i++) {
    const b = stat(answers.filter((a) => a.month <= months[i]!));
    const a = stat(answers.filter((x) => x.month > months[i]!));
    if (!b.n || !a.n || b.known / b.n <= a.known / a.n) continue;
    const gain = ll(b.known, b.n) + ll(a.known, a.n) - ll(all.known, all.n);
    if (gain > best.llGain)
      best = { cutoff: months[i]!, before: { ...b, rate: b.known / b.n }, after: { ...a, rate: a.known / a.n }, llGain: gain };
  }
  const r = (x: number) => Math.round(x * 1000) / 1000;
  return { ...best, before: { ...best.before, rate: r(best.before.rate) }, after: { ...best.after, rate: r(best.after.rate) }, llGain: r(best.llGain) };
}

/** Deterministic PRNG (mulberry32) so bootstraps and shuffles are reproducible. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bootstrap over events: 95% interval of the cutoff month (2.5th and 97.5th percentile of resampled cutoffs). */
export function cutoffInterval(answers: Pick<CurveAnswer, "month" | "pTrue" | "pFoil">[], rounds = 500, seed = 7): [string, string] | null {
  if (!answers.length) return null;
  const rand = rng(seed);
  const cuts: string[] = [];
  for (let r = 0; r < rounds; r++) {
    const sample = Array.from({ length: answers.length }, () => answers[Math.floor(rand() * answers.length)]!);
    const c = changepoint(sample).cutoff;
    if (c) cuts.push(c);
  }
  if (cuts.length < rounds / 2) return null;
  cuts.sort();
  return [cuts[Math.floor(cuts.length * 0.025)]!, cuts[Math.min(cuts.length - 1, Math.floor(cuts.length * 0.975))]!];
}

export function shuffle<T>(xs: T[], seed: number): T[] {
  const rand = rng(seed);
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function hash32(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
