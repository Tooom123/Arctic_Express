/**
 * Trend-sources run loader (owner: SHOW). Server only (fs). Reads a recorded run from data/demo/sources/runs/ and the
 * ground truth (loadTrendSources), and builds the compact view the year time-lapse plays. Every number comes from the
 * run file or the dataset; nothing is generated here.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { domainOf, normUrl } from "@/bench/sources";
import { loadTrendSources } from "@/bench/trend-sources-data";

export const RUNS_DIR = join(process.cwd(), "data/demo/sources/runs");
export const YEAR_DIR = join(process.cwd(), "data/demo/sources/year");

/** Dot state of one right place, by what the agent did with it. */
export type PlaceState = "cited" | "opened" | "domain" | "seen" | "missed";

export interface ViewPlace {
  at: string; // capture date YYYY-MM-DD
  s: PlaceState;
  url: string;
  title?: string;
}

export interface ViewRow {
  trendId: string;
  label: string;
  domain: string;
  outcome?: string;
  d: string;
  m: string;
  places: ViewPlace[];
  queries: string[];
  opened: number; // pages fetched
  cited: number;
  validCited: number;
  leadDays: number | null;
  sourceScore: number;
  precision: number;
  error?: string;
}

export interface SourcesView {
  runId: string;
  kind: "year" | "questions";
  change: string | null;
  version: number | null;
  lineage: string | null;
  split: string | null;
  model: string | null;
  startedAt: string | null;
  summary: { questions: number; sourceScore: number | null; precision: number | null; leadDaysMedian: number | null; weightedRecall: number | null; invented: number | null; costUsd: number | null };
  rows: ViewRow[];
  diagnosis: string | null;
}

interface RawCall {
  tool?: string;
  args?: Record<string, unknown>;
  urls?: unknown;
}
interface RawQuestion {
  trendId?: string;
  queries?: unknown;
  truthUrls?: unknown;
  d?: string;
  m?: string;
  toolCalls?: RawCall[];
  cited?: unknown;
  seen?: unknown;
  opened?: unknown;
  score?: Record<string, unknown>;
  error?: string;
}
interface RawRun {
  runId?: string;
  kind?: string;
  change?: string;
  steps?: { simDate?: string; questions?: RawQuestion[] }[];
  version?: number;
  lineage?: string;
  split?: string;
  model?: string;
  startedAt?: string;
  questions?: RawQuestion[];
  summary?: Record<string, unknown>;
}

const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const strs = (x: unknown): string[] => (Array.isArray(x) ? x.filter((u): u is string => typeof u === "string") : []);

function readRun(file: string): RawRun | null {
  try {
    const r = JSON.parse(readFileSync(file, "utf8")) as RawRun;
    if (!r || typeof r !== "object") return null;
    // year-long run: questions live in monthly steps
    if (!Array.isArray(r.questions) && Array.isArray(r.steps)) r.questions = r.steps.flatMap((st) => (Array.isArray(st.questions) ? st.questions : []));
    return Array.isArray(r.questions) ? r : null;
  } catch {
    return null;
  }
}

/** Every recorded run, light (no ground truth): for the demo pick and links. */
export function listRuns(): { runId: string; year: boolean; questions: number; lineage: string | null; startedAt: string }[] {
  return [YEAR_DIR, RUNS_DIR].flatMap((dir) =>
    existsSync(dir)
      ? readdirSync(dir)
          .filter((f) => f.endsWith(".json"))
          .map((f) => {
            const r = readRun(join(dir, f));
            return r ? { runId: r.runId ?? f.replace(/\.json$/, ""), year: dir === YEAR_DIR, questions: r.questions!.length, lineage: r.lineage ?? null, startedAt: r.startedAt ?? "" } : null;
          })
          .filter((x): x is NonNullable<typeof x> => x != null)
      : [],
  );
}

function runFile(runId: string): string | null {
  for (const dir of [YEAR_DIR, RUNS_DIR]) {
    const f = join(dir, `${runId}.json`);
    if (existsSync(f)) return f;
  }
  return null;
}

/**
 * The demo run: the id HARNESS names in docs/TRACKS.md ("sources demo run: src_…"), else the newest year-long run, else
 * the recorded run with the most questions (the main lineage first, newest first).
 */
export function demoRunId(): string | null {
  const runs = listRuns();
  if (!runs.length) return null;
  try {
    const tracks = readFileSync(join(process.cwd(), "docs/TRACKS.md"), "utf8");
    const m = /sources[^\n]{0,40}?demo[^\n]{0,40}?(src_(?:year_)?[0-9]{8}_[0-9a-f]+)/i.exec(tracks);
    if (m && runs.some((r) => r.runId === m[1])) return m[1]!;
  } catch {
    /* no TRACKS: fall through */
  }
  const year = runs.filter((r) => r.year).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  if (year) return year.runId;
  return [...runs].sort((a, b) => b.questions - a.questions || Number(b.lineage === "sources") - Number(a.lineage === "sources") || b.startedAt.localeCompare(a.startedAt))[0]!.runId;
}

export function loadSourcesView(runId: string): SourcesView | null {
  if (!/^src_[\w-]+$/.test(runId)) return null;
  const file = runFile(runId);
  if (!file) return null;
  const run = readRun(file);
  if (!run) return null;
  let ds: ReturnType<typeof loadTrendSources> | null = null;
  try {
    ds = loadTrendSources();
  } catch {
    ds = null;
  }
  const trends = new Map((ds?.trends ?? []).map((t) => [t.id, t]));
  const places = ds?.places ?? [];

  const rows: ViewRow[] = [];
  let fetchTotal = 0;
  const counts: Record<PlaceState, number> = { cited: 0, opened: 0, domain: 0, seen: 0, missed: 0 };
  for (const q of run.questions ?? []) {
    if (!q.trendId || !q.d) continue;
    const m = q.m ?? q.d;
    const calls = Array.isArray(q.toolCalls) ? q.toolCalls : [];
    const opened = new Set([...strs(q.opened), ...calls.filter((c) => c.tool === "fetch" && typeof c.args?.url === "string").map((c) => c.args!.url as string)].map(normUrl));
    const cited = new Set(strs(q.cited).map(normUrl));
    // per-URL "seen" only when the run file stores it (a `seen` list, or `urls` on search calls)
    const seenList = [...strs(q.seen), ...calls.filter((c) => c.tool === "search").flatMap((c) => strs(c.urls))];
    const seen = new Set(seenList.map(normUrl));
    const reachedDomains = new Set([...opened, ...cited].map((u) => u.split("/")[0]!));
    const asOf = `${q.d}T00:00:00Z`;
    // ground truth of this question: the run's own truthUrls when stored, else the places captured before D
    const truthUrls = new Set(strs(q.truthUrls).map(normUrl));
    const truth = places
      .filter((p) => p.trendId === q.trendId && (truthUrls.size ? truthUrls.has(normUrl(p.url)) : p.capturedAt < asOf)).sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
    const vp: ViewPlace[] = truth.map((p) => {
      const k = normUrl(p.url);
      const s: PlaceState = cited.has(k) ? "cited" : opened.has(k) ? "opened" : reachedDomains.has(domainOf(p.url)) ? "domain" : seen.has(k) ? "seen" : "missed";
      counts[s]++;
      const title = (p as { title?: unknown }).title;
      return { at: p.capturedAt.slice(0, 10), s, url: p.url, ...(typeof title === "string" ? { title: title.slice(0, 90) } : {}) };
    });
    const fetches = Math.max(calls.filter((c) => c.tool === "fetch").length, new Set(strs(q.opened)).size);
    fetchTotal += fetches;
    const t = trends.get(q.trendId);
    const sc = q.score ?? {};
    rows.push({
      trendId: q.trendId,
      label: t?.label ?? q.trendId,
      domain: t?.domain ?? "",
      outcome: t?.outcome,
      d: q.d,
      m,
      places: vp,
      queries: [...new Set([...strs(q.queries), ...calls.filter((c) => c.tool === "search" && typeof c.args?.query === "string").map((c) => c.args!.query as string)])].slice(0, 8),
      opened: fetches,
      cited: num(sc.cited) ?? strs(q.cited).length,
      validCited: num(sc.validCited) ?? 0,
      leadDays: num(sc.leadDays),
      sourceScore: num(sc.sourceScore) ?? 0,
      precision: num(sc.precision) ?? 0,
      ...(q.error ? { error: String(q.error).slice(0, 160) } : {}),
    });
  }
  rows.sort((a, b) => a.d.localeCompare(b.d) || a.label.localeCompare(b.label));

  const totalPlaces = Object.values(counts).reduce((s, x) => s + x, 0);
  let diagnosis: string | null = null;
  if (rows.length && totalPlaces) {
    const perTrend = fetchTotal / rows.length;
    const never = counts.missed + counts.seen;
    const exact = counts.cited + counts.opened;
    diagnosis =
      `It opened ${perTrend.toFixed(perTrend < 10 ? 1 : 0)} page${perTrend.toFixed(1) === "1.0" ? "" : "s"} per trend on average. ` +
      `Of the ${totalPlaces.toLocaleString("en-US")} right places dated before each question, it reached ${exact} exactly and ${counts.domain} only through another page of the same site; ` +
      `${never} (${Math.round((100 * never) / totalPlaces)}%) were never opened or cited.`;
  }

  const s = run.summary ?? {};
  return {
    runId: run.runId ?? runId,
    kind: run.kind === "year" ? "year" : "questions",
    change: typeof run.change === "string" ? run.change : null,
    version: num(run.version),
    lineage: run.lineage ?? null,
    split: run.split ?? null,
    model: run.model ?? null,
    startedAt: run.startedAt ?? null,
    summary: {
      questions: num(s.questions) ?? rows.length,
      sourceScore: num(s.sourceScore),
      precision: num(s.precision),
      leadDaysMedian: num(s.leadDaysMedian),
      weightedRecall: num(s.weightedRecall),
      invented: num(s.invented),
      costUsd: num(s.costUsd),
    },
    rows,
    diagnosis,
  };
}
