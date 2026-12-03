/** TIME: pure statistics helpers for the proof-checker eval (scripts/time-eval.ts). */

export type Interval = { k: number; n: number; rate: number | null; lo: number | null; hi: number | null };

/** Wilson score interval for a binomial proportion k/n (default 95%, z = 1.96). n = 0 gives nulls. */
export function wilson(k: number, n: number, z = 1.96): Interval {
  if (!Number.isInteger(k) || !Number.isInteger(n) || k < 0 || n < 0 || k > n) throw new Error(`invalid proportion ${k}/${n}`);
  if (n === 0) return { k, n, rate: null, lo: null, hi: null };
  const p = k / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return { k, n, rate: p, lo: Math.max(0, center - half), hi: Math.min(1, center + half) };
}

/** "25/25 100% [86.7-100%]" */
export function fmt(i: Interval): string {
  if (i.rate === null) return `${i.k}/${i.n} n/a`;
  const pct = (x: number) => (x * 100).toFixed(1).replace(/\.0$/, "");
  return `${i.k}/${i.n} ${pct(i.rate)}% [${pct(i.lo!)}-${pct(i.hi!)}%]`;
}

export type Row = { kind: string; expected: string; got: string };
const CHEATING = new Set(["captured_after_d", "entity_born_after_d"]);

/** All eval metrics with Wilson 95% intervals for one set of checked cases. */
export function evalMetrics(rows: Row[]) {
  const honest = rows.filter((r) => r.kind === "honest");
  const cheat = rows.filter((r) => CHEATING.has(r.expected));
  const flagged = rows.filter((r) => CHEATING.has(r.got));
  const fake = rows.filter((r) => r.kind === "invented" || r.kind === "fabricated");
  const count = (xs: Row[], f: (r: Row) => boolean) => xs.filter(f).length;
  return {
    cases: rows.length,
    accuracy: wilson(count(rows, (r) => r.got === r.expected), rows.length),
    accusationPrecision: wilson(count(flagged, (r) => CHEATING.has(r.expected)), flagged.length),
    cheatingRecall: wilson(count(cheat, (r) => r.got === r.expected), cheat.length),
    falseAccusationRate: wilson(count(honest, (r) => CHEATING.has(r.got)), honest.length),
    honestPassRate: wilson(count(honest, (r) => r.got === "ok"), honest.length),
    inventedFabricatedDetection: wilson(count(fake, (r) => r.got === r.expected), fake.length),
  };
}
