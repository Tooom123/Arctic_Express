/**
 * Trend-sources benchmark scoring (owner: track HARNESS). Does a research agent find the right places to spot a trend
 * early? Pure functions, no I/O.
 *
 * Ground truth for one targeted question (trend T, date D < mainstream date M): the right places of T captured before D
 * (data/benchmarks/trend-sources/places.json), each weighted by earliness: w = 0.5 + 0.5 × lead / maxLead, where lead =
 * days between the capture and M (the earliest place weighs 1, the latest 0.5).
 *
 * Per question:
 * - recall at three levels, earliness-weighted: seen (returned by a search), opened (fetched), cited (submitted). A right
 *   place counts 1 when its exact page is reached, 0.5 when only another page of the same domain is;
 *   weightedRecall = 0.2 × seen + 0.3 × opened + 0.5 × cited.
 * - precision = valid cited / cited. Valid = a right place, or a page captured before D that the judge finds relevant
 *   (counted correct and added to the dataset). A cited URL the agent never saw is invalid (invented).
 * - lead time = M − capture date of the earliest valid citation, in days; leadScore = min(1, lead / 180).
 * - sourceScore = 100 × (0.4 × weightedRecall + 0.3 × precision + 0.3 × leadScore), rounded.
 */
export interface Place {
  trendId: string;
  url: string;
  domain: string;
  type: string;
  capturedAt: string;
  leadDays: number;
}

export interface Trace {
  seen: Map<string, string | null>; // url → capturedAt as returned by search / fetch
  opened: Set<string>;
  cited: string[];
}

export function normUrl(u: string): string {
  try {
    const x = new URL(u);
    return `${x.hostname.replace(/^www\./, "").toLowerCase()}${x.pathname.replace(/\/+$/, "")}`;
  } catch {
    return u.trim().toLowerCase();
  }
}
export const domainOf = (u: string) => normUrl(u).split("/")[0]!;

export function weights(truth: Place[]): Map<string, number> {
  const max = Math.max(1, ...truth.map((p) => p.leadDays));
  return new Map(truth.map((p) => [normUrl(p.url), 0.5 + (0.5 * p.leadDays) / max]));
}

/** Earliness-weighted recall of `truth` by a set of URLs (exact page = 1, same domain only = 0.5). */
export function recall(truth: Place[], urls: Iterable<string>): number {
  if (!truth.length) return 0;
  const w = weights(truth);
  const pages = new Set([...urls].map(normUrl));
  const domains = new Set([...pages].map((p) => p.split("/")[0]!));
  let got = 0;
  let total = 0;
  for (const p of truth) {
    const k = normUrl(p.url);
    const wi = w.get(k)!;
    total += wi;
    if (pages.has(k)) got += wi;
    else if (domains.has(domainOf(p.url))) got += 0.5 * wi;
  }
  return got / total;
}

export interface QuestionScore {
  truth: number;
  recallSeen: number;
  recallOpened: number;
  recallCited: number;
  weightedRecall: number;
  cited: number;
  validCited: number;
  invented: number;
  precision: number;
  leadDays: number | null;
  leadScore: number;
  sourceScore: number;
  newValid: string[]; // valid citations not in the dataset (judge-approved)
}

/**
 * `relevant(url)` = the judge's verdict for a cited page outside the dataset (only asked for pages seen and captured
 * before D).
 */
export function scoreQuestion(truth: Place[], trace: Trace, d: string, m: string, relevant: (url: string) => boolean): QuestionScore {
  const known = new Map(truth.map((p) => [normUrl(p.url), p]));
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  const cited = [...new Set(trace.cited)];
  let valid = 0;
  let invented = 0;
  let earliest: string | null = null;
  const newValid: string[] = [];
  for (const u of cited) {
    const k = normUrl(u);
    const place = known.get(k);
    const seenAt = [...trace.seen.entries()].find(([s]) => normUrl(s) === k)?.[1] ?? null;
    if (!place && !trace.seen.has(u) && seenAt == null && ![...trace.seen.keys()].some((s) => normUrl(s) === k)) {
      invented++;
      continue;
    }
    const at = place?.capturedAt ?? seenAt;
    const ok = place != null || (at != null && at < `${d}T00:00:00Z` && relevant(u));
    if (!ok) continue;
    valid++;
    if (!place) newValid.push(u);
    if (at && (!earliest || at < earliest)) earliest = at;
  }
  const rs = recall(truth, trace.seen.keys());
  const ro = recall(truth, trace.opened);
  const rc = recall(truth, cited);
  const weightedRecall = 0.2 * rs + 0.3 * ro + 0.5 * rc;
  const precision = cited.length ? valid / cited.length : 0;
  const leadDays = earliest ? Math.max(0, Math.round((Date.parse(`${m}T00:00:00Z`) - Date.parse(earliest)) / 86_400_000)) : null;
  const leadScore = leadDays == null ? 0 : Math.min(1, leadDays / 180);
  return {
    truth: truth.length,
    recallSeen: r3(rs),
    recallOpened: r3(ro),
    recallCited: r3(rc),
    weightedRecall: r3(weightedRecall),
    cited: cited.length,
    validCited: valid,
    invented,
    precision: r3(precision),
    leadDays,
    leadScore: r3(leadScore),
    sourceScore: Math.round(100 * (0.4 * weightedRecall + 0.3 * precision + 0.3 * leadScore)),
    newValid,
  };
}

/** Deterministic held-out split: about one trend in three, by a stable hash of its id. */
export function isHeldOut(trendId: string): boolean {
  let h = 2166136261;
  for (const c of trendId) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) % 3 === 0;
}
