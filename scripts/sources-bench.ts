/**
 * Trend-sources benchmark runner and improvement loop (track HARNESS):
 *   npm run sources -- --phase dev       # every version on the design trends: 1 official run + 3 reruns (live, temperature 0)
 *   npm run sources -- --phase heldout   # every version once on the held-out trends (never used to design the fixes)
 *   npm run sources -- --phase year --versions 1,3   # the demo: 2024 in monthly steps, one question per trend
 *   npm run sources -- --phase report    # data/demo/improvement.json + data/demo/IMPROVEMENT.md (no LLM)
 *
 * Targeted question, for an exploded trend T with mainstream date M: "As of D = M − 14 days, where is T being discussed?
 * Cite the best, earliest sources." The agent only sees the web as of D: Keenable Time Machine search / fetch with
 * as_of = D, and any result captured on or after D is dropped (defense in depth). Every tool call is logged; scoring in
 * src/bench/sources.ts (seen / opened / cited recall weighted by earliness, precision, lead time). Valid citations outside
 * the dataset (captured before D, judged relevant by Verda Flash) count as correct and are appended to
 * data/benchmarks/trend-sources/additions.json.
 * Versions: v1 naive; v2 = dated queries + niche communities; v3 = v2 + open the results and follow links from the earliest
 * pages (larger budget). Runs: data/demo/sources/runs/*.json.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { config } from "../src/lib/config";
import { addDays } from "../src/bench/dates";
import { loadTrendSources } from "../src/bench/trend-sources-data";
import { isHeldOut, normUrl, scoreQuestion, type Place, type QuestionScore, type Trace } from "../src/bench/sources";
import type { ChatMessage } from "../src/lib/llm/client";

const { values: a } = parseArgs({
  options: {
    phase: { type: "string", default: "report" },
    reruns: { type: "string", default: "3" },
    versions: { type: "string", default: "1,2,3,4" },
    design: { type: "string", default: "14" }, // design trends per dev run (quota)
    rpm: { type: "string", default: "55" },
    conc: { type: "string", default: "8" }, // scale phase: questions in flight per version // Verda requests / minute for this process (split it when phases run in parallel)
  },
});
// live calls only (no LLM cache), temperature 0, and ≤ 55 requests / minute: the Verda quota is shared with other tracks
Object.assign(config, { DEMO_MODE: "live", LLM_TEMPERATURE: 0, LLM_MAX_RPM: Math.min(55, Number(a.rpm) || 55) });

const DATA = "data/benchmarks/trend-sources";
const OUT = "data/demo/sources";
const RUNS = join(OUT, "runs");
const MODEL = "deepseek-4-1-flash-1017";
const LEAD_DAYS = 14;

interface Trend {
  id: string;
  label: string;
  domain: string;
  outcome: "exploded" | "faded";
  mainstreamDate: string | null;
}
interface Version {
  version: number;
  change: string;
  why: string;
  budget: number;
  prompt: string;
  groundedCitations?: boolean; // agent-side guard: drop cited URLs that no search or fetch returned
  model?: string; // default MODEL
  fanOut?: boolean; // answer every tool call of a turn (parallel searches), not only the first
  minFetches?: number; // submit_sources is refused until this many fetches were made (while budget remains)
  maxCited?: number; // default 10
}
const BASE = "You are a research agent. Tools: search (the web archive as of the current date), fetch (open a page), submit_sources (end). Answer the question by citing pages you found.";
const DEPTH = `${BASE}\nMethod (depth): 1) Fan out first: in your first turns run at least 5 searches, each with the month and year of the current date: "<topic> reddit", "<topic> hacker news", "<topic> github", "<topic> forum", "<topic> blog" (you may call several tools in one turn). 2) Look at the capture dates and open (fetch) at least 5 of the most promising, EARLIEST results; search for the names, projects or communities they mention to go further back. 3) Cite EVERY relevant page captured before the current date that you saw (up to 15), earliest first, only pages you saw in results.`;
const VERSIONS: Version[] = [
  { version: 1, change: "naive research agent", why: "starting point", budget: 4, prompt: BASE },
  {
    version: 2,
    change: "dated queries + niche communities",
    why: "v1 diagnosis: queries without dates surface late mainstream coverage; no query targets the communities (Reddit, Hacker News, forums, GitHub, Discord, Steam) where trends start",
    budget: 6,
    prompt: `${BASE}\nMethod: run several searches. Put the month and year of the current date in your queries. Target the communities where trends start: add "reddit", "hacker news", "forum", "github", "discord" or "steam" to your queries. Prefer pages from people discussing or using the thing over press coverage.`,
  },
  {
    version: 3,
    change: "+ open the results, follow links from the earliest pages, cite the earliest",
    why: "v1/v2 diagnosis: right places seen in search results but never opened; citations are the most recent pages, not the earliest",
    budget: 8,
    prompt: `${BASE}\nMethod: run several searches. Put the month and year of the current date in your queries. Target the communities where trends start: add "reddit", "hacker news", "forum", "github", "discord" or "steam" to your queries. Look at the capture dates in the results: open the EARLIEST relevant pages, and search for the names, projects or communities they mention to go further back. Cite 3 to 6 pages, earliest first, only pages you saw in results.`,
  },
  {
    version: 4,
    change: "+ grounded citations (agent drops any URL it never saw)",
    why: "v2/v3 dev diagnosis: asked for niche communities, the agent cites community hubs from memory (reddit.com/r/Palworld, steamcommunity.com/app/…) that no search returned: 5 invented URLs per v2 dev run; a prompt rule alone does not stop it",
    budget: 8,
    groundedCitations: true,
    prompt: `${BASE}\nMethod: run several searches. Put the month and year of the current date in your queries. Target the communities where trends start: add "reddit", "hacker news", "forum", "github", "discord" or "steam" to your queries. Look at the capture dates in the results: open the EARLIEST relevant pages, and search for the names, projects or communities they mention to go further back. Cite 3 to 6 pages, earliest first, only pages you saw in results.`,
  },
  {
    version: 5,
    change: "+ research depth: 14-call budget, fan-out of dated community queries, ≥ 5 fetches, cite every valid early page",
    why: "v1–v4 dev diagnosis (run pages): the agent opens 0.7 pages per trend; of 332 right places it reached 17 exactly; 75% were never opened or cited. The bottleneck is depth, which v2/v3 barely changed",
    budget: 14,
    groundedCitations: true,
    fanOut: true,
    minFetches: 5,
    maxCited: 15,
    prompt: DEPTH,
  },
  {
    version: 6,
    change: "v5 on a stronger Verda model (glm-5-4)",
    why: "same depth config; tests whether the model, not the method, limits the score",
    budget: 14,
    groundedCitations: true,
    fanOut: true,
    minFetches: 5,
    maxCited: 15,
    model: "glm-5-4",
    prompt: DEPTH,
  },
];

const TOOLS = [
  { type: "function", function: { name: "search", description: "Search the web archive as of the current date. Results include capturedAt.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
  { type: "function", function: { name: "fetch", description: "Open a page from the archive (as of the current date).", parameters: { type: "object", properties: { url: { type: "string" } }, required: ["url"] } } },
  {
    type: "function",
    function: {
      name: "submit_sources",
      description: "End: the best, earliest sources where the topic is being discussed.",
      parameters: { type: "object", properties: { sources: { type: "array", items: { type: "object", properties: { url: { type: "string" }, why: { type: "string" } }, required: ["url"] } } }, required: ["sources"] },
    },
  },
] as const;

/** Core set + every shard (src/bench/trend-sources-data.ts). */
function load() {
  const { trends, places } = loadTrendSources();
  return { trends: trends as unknown as Trend[], places };
}

interface QuestionRun {
  trendId: string;
  d: string;
  m: string;
  queries: string[];
  toolCalls: { tool: string; args: Record<string, unknown>; returned: number; urls?: string[]; at: string }[];
  cited: string[];
  seen?: string[]; // every URL returned by a search or fetch (for the UI: light up each ground-truth place at its level)
  opened?: string[]; // fetched
  truthUrls?: string[]; // ground-truth places captured before D for this trend
  score: QuestionScore;
  llmCalls: number;
  llmUsd: number;
  keenableUsd: number;
  error?: string;
  infraRetries?: number; // question replayed after a platform-side error (from v4 dev on, and in every held-out / year run)
  infraErrors?: string[];
}

/** Platform-side failures (not the agent's fault): the question is replayed from scratch, up to 2 more times. */
const INFRA = /fetch failed|network error|timeout after \d+ ms|Verda HTTP (429|5\d\d)|Keenable HTTP (429|5\d\d)|ECONNRESET|ETIMEDOUT|socket hang up/i;
async function askQuestion(v: Version, t: Trend, truthAll: Place[], at?: { d: string; m: string }): Promise<QuestionRun> {
  let q = await askOnce(v, t, truthAll, at);
  for (let k = 0; k < 2 && q.error && INFRA.test(q.error); k++) {
    console.log(`    retry ${t.id} v${v.version} after infrastructure error: ${q.error.slice(0, 80)}`);
    const prev = q.error;
    q = await askOnce(v, t, truthAll, at);
    q.infraRetries = k + 1;
    q.infraErrors = [...(q.infraErrors ?? []), prev];
  }
  return q;
}

async function askOnce(v: Version, t: Trend, truthAll: Place[], at?: { d: string; m: string }): Promise<QuestionRun> {
  const { chat, parseJsonLoose } = await import("../src/lib/llm/client");
  const { timeMachineSearch, timeMachineFetch } = await import("../src/lib/keenable/client");
  const { judgeJson } = await import("../src/sandbox/judge");
  // default: D = M − 14 days; the year-long run passes its own monthly D (and M = reference date for faded trends)
  const m = at?.m ?? t.mainstreamDate!;
  const d = at?.d ?? addDays(m, -LEAD_DAYS);
  const asOf = `${d}T00:00:00Z`;
  const truth = truthAll.filter((p) => p.trendId === t.id && p.capturedAt < asOf);
  const trace: Trace = { seen: new Map(), opened: new Set(), cited: [] };
  const q: QuestionRun = { trendId: t.id, d, m, queries: [], toolCalls: [], cited: [], score: undefined as unknown as QuestionScore, llmCalls: 0, llmUsd: 0, keenableUsd: 0 };
  const monthYear = new Date(asOf).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const messages: ChatMessage[] = [
    { role: "system", content: `${v.prompt}\nCurrent date: ${d} (${monthYear}). You only see the web as it was on this date. Budget: ${v.budget} tool calls including submit_sources.` },
    { role: "user", content: `As of ${d}, where is "${t.label}" being discussed? Cite the best, earliest sources.` },
  ];
  let calls = 0;
  let done = false;
  // glm-5-4 refuses a forced tool call (Verda HTTP 400): it gets the submit-only tool list and an explicit instruction instead
  const canForce = !(v.model ?? MODEL).startsWith("glm");
  let finalAsks = 0;
  try {
    while (!done && (calls < v.budget || (v.fanOut && finalAsks < 2))) {
      const last = calls >= v.budget - 1;
      if (last && v.fanOut) {
        finalAsks++;
        if (!canForce || finalAsks > 1) messages.push({ role: "user", content: "Tool budget used up: call submit_sources now with every relevant early page you saw." });
      }
      const res = await chat({ model: v.model ?? MODEL, messages, tools: (last ? TOOLS.filter((x) => x.function.name === "submit_sources") : TOOLS) as never, toolChoice: last && canForce ? ({ type: "function", function: { name: "submit_sources" } } as never) : "auto", maxTokens: v.fanOut ? 2500 : 900 });
      q.llmCalls++;
      q.llmUsd += res.usd;
      messages.push(res.message);
      const tcs = (res.message.tool_calls ?? []).slice(0, v.fanOut ? 8 : 1);
      if (!tcs.length) {
        messages.push({ role: "user", content: "Use a tool: search, fetch, or submit_sources." });
        calls++;
        continue;
      }
      for (const tc of tcs) {
      // fan-out keeps the last call of the budget for submit_sources
      if (tc.function.name !== "submit_sources" && calls >= v.budget - (v.fanOut ? 1 : 0)) {
        messages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify({ error: "tool budget exhausted" }) });
        continue;
      }
      calls++;
      const args = (parseJsonLoose<Record<string, unknown>>(tc.function.arguments || "{}") ?? {}) as Record<string, unknown>;
      let out: unknown;
      if (tc.function.name === "search") {
        const query = String(args.query ?? t.label);
        q.queries.push(query);
        const r = await timeMachineSearch(query, asOf, { maxResults: 10 });
        q.keenableUsd += r.usage.usd;
        const pages = r.results.filter((p) => p.capturedAt && p.capturedAt < asOf);
        for (const p of pages) trace.seen.set(p.url, p.capturedAt);
        out = pages.map((p) => ({ url: p.url, title: p.title, snippet: p.snippet.slice(0, 200), capturedAt: p.capturedAt }));
        q.toolCalls.push({ tool: "search", args: { query }, returned: pages.length, urls: pages.map((p) => p.url), at: new Date().toISOString() });
      } else if (tc.function.name === "fetch") {
        const url = String(args.url ?? "");
        try {
          const r = await timeMachineFetch([url], asOf);
          q.keenableUsd += r.usage.usd;
          const p = r.results[0]?.status === "ok" ? r.results[0].page : null;
          if (p && p.capturedAt && p.capturedAt < asOf) {
            trace.opened.add(url);
            trace.seen.set(url, p.capturedAt);
            out = { url, title: p.title, capturedAt: p.capturedAt, content: (p.content ?? p.snippet).slice(0, 3000) };
          } else out = { error: "not captured before the current date" };
        } catch (e) {
          out = { error: (e as Error).message.slice(0, 120) };
        }
        q.toolCalls.push({ tool: "fetch", args: { url }, returned: trace.opened.has(url) ? 1 : 0, urls: trace.opened.has(url) ? [url] : [], at: new Date().toISOString() });
      } else if (tc.function.name === "submit_sources") {
        const fetches = q.toolCalls.filter((c) => c.tool === "fetch").length;
        if (v.minFetches && fetches < v.minFetches && calls < v.budget - 1) {
          out = { error: `Not yet: open at least ${v.minFetches} of the most promising, earliest results with fetch before submitting (fetched so far: ${fetches}).` };
          q.toolCalls.push({ tool: "submit_sources", args: { refused: true, fetches }, returned: 0, at: new Date().toISOString() });
          messages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(out) });
          continue;
        }
        const sources = z.array(z.object({ url: z.string() }).passthrough()).catch([]).parse(args.sources);
        q.cited = sources.map((s) => s.url).filter((u) => /^https?:\/\//.test(u));
        // v4+: the agent checks its own citations against what its tools returned (it knows its own trace; no ground truth used)
        if (v.groundedCitations) q.cited = q.cited.filter((u) => [...trace.seen.keys()].some((x) => normUrl(x) === normUrl(u)));
        q.cited = q.cited.slice(0, v.maxCited ?? 10);
        trace.cited = q.cited;
        q.toolCalls.push({ tool: "submit_sources", args: { n: q.cited.length }, returned: q.cited.length, at: new Date().toISOString() });
        done = true;
        break;
      } else out = { error: `unknown tool ${tc.function.name}` };
      messages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(out).slice(0, 6000) });
      }
    }
  } catch (e) {
    q.error = (e as Error).message.slice(0, 200);
  }
  // judge the cited pages outside the dataset that were seen and captured before D (one batched call)
  const known = new Set(truth.map((p) => p.url));
  const toJudge = q.cited.filter((u) => !known.has(u) && (trace.seen.get(u) ?? "9999") < asOf);
  const verdict = new Set<string>();
  if (toJudge.length) {
    try {
      const r = await judgeJson(z.object({ relevant: z.array(z.number().int()) }), [
        { role: "system", content: `Is each page specifically about "${t.label}" (people discussing, using, announcing or reacting to it)? Reply as JSON {"relevant": [indices]}.` },
        { role: "user", content: toJudge.map((u, k) => `${k}. ${u}`).join("\n") },
      ]);
      for (const k of r.relevant) if (toJudge[k]) verdict.add(toJudge[k]);
    } catch {
      /* no verdict = not counted as valid */
    }
  }
  q.score = scoreQuestion(truth, trace, d, m, (u) => verdict.has(u));
  q.seen = [...trace.seen.keys()];
  q.opened = [...trace.opened];
  q.truthUrls = truth.map((p) => p.url);
  return q;
}

interface RunFile {
  runId: string;
  version: number;
  lineage: "sources" | "sources-noise";
  split: "design" | "heldout" | "scale";
  model: string;
  temperature: number;
  startedAt: string;
  wallMs: number;
  questions: QuestionRun[];
  summary: { questions: number; sourceScore: number; weightedRecall: number; precision: number; leadDaysMedian: number | null; invented: number; costUsd: number; llmCalls: number; errors: number };
}

async function playRun(v: Version, trends: Trend[], places: Place[], lineage: RunFile["lineage"], split: RunFile["split"], conc = 4, atOf?: (t: Trend) => { d: string; m: string }): Promise<RunFile> {
  const t0 = Date.now();
  const runId = `src_${new Date().toISOString().slice(0, 10).replace(/-/g, "")}_${randomBytes(4).toString("hex")}`;
  const questions: QuestionRun[] = [];
  // 4 questions at a time: keeps the shared Verda quota fair
  for (let i = 0; i < trends.length; i += conc) {
    questions.push(...(await Promise.all(trends.slice(i, i + conc).map((t) => askQuestion(v, t, places, atOf?.(t))))));
    if (split === "scale") console.log(`    v${v.version} scale ${questions.length}/${trends.length}`);
  }
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
  const leads = questions.map((q) => q.score.leadDays).filter((x): x is number => x != null).sort((x, y) => x - y);
  const r: RunFile = {
    runId,
    version: v.version,
    lineage,
    split,
    model: v.model ?? MODEL,
    temperature: 0,
    startedAt: new Date(t0).toISOString(),
    wallMs: Date.now() - t0,
    questions,
    summary: {
      questions: questions.length,
      sourceScore: Math.round(mean(questions.map((q) => q.score.sourceScore)) * 10) / 10,
      weightedRecall: Math.round(mean(questions.map((q) => q.score.weightedRecall)) * 1000) / 1000,
      precision: Math.round(mean(questions.map((q) => q.score.precision)) * 1000) / 1000,
      leadDaysMedian: leads.length ? leads[Math.floor(leads.length / 2)]! : null,
      invented: questions.reduce((s, q) => s + q.score.invented, 0),
      costUsd: Math.round(questions.reduce((s, q) => s + q.llmUsd + q.keenableUsd, 0) * 1000) / 1000,
      llmCalls: questions.reduce((s, q) => s + q.llmCalls, 0),
      errors: questions.filter((q) => q.error).length,
    },
  };
  mkdirSync(RUNS, { recursive: true });
  writeFileSync(join(RUNS, `${runId}.json`), JSON.stringify(r, null, 1) + "\n");
  // valid citations outside the dataset are added to it (with their origin)
  const add = questions.flatMap((q) => q.score.newValid.map((url) => ({ trendId: q.trendId, url, origin: `agent:${runId}`, citedAsOf: q.d })));
  if (add.length) {
    const f = join(DATA, "additions.json");
    const prev = existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as typeof add) : [];
    const seen = new Set(prev.map((x) => `${x.trendId}|${x.url}`));
    writeFileSync(f, JSON.stringify([...prev, ...add.filter((x) => !seen.has(`${x.trendId}|${x.url}`))], null, 1) + "\n");
  }
  console.log(`  ${runId} v${v.version} ${lineage} ${split}: source score ${r.summary.sourceScore} recall ${r.summary.weightedRecall} precision ${r.summary.precision} lead median ${r.summary.leadDaysMedian} d invented ${r.summary.invented} errors ${r.summary.errors} $${r.summary.costUsd} ${(r.wallMs / 1000).toFixed(0)} s`);
  return r;
}

/** The improvement loop uses the core 2024 set only (built and sample-checked by HARNESS); shards (SOURCES: 2023, 2025, extra topics) are not part of it. */
function coreIds(): Set<string> {
  const raw = JSON.parse(readFileSync(join(DATA, "trends.json"), "utf8")) as { trends: { id: string }[] } | { id: string }[];
  return new Set((Array.isArray(raw) ? raw : raw.trends).map((t) => t.id));
}

function splits() {
  const { trends: all, places } = load();
  const core = coreIds();
  const trends = all.filter((t) => core.has(t.id));
  const exploded = trends.filter((t) => t.outcome === "exploded" && t.mainstreamDate && places.some((p) => p.trendId === t.id && p.capturedAt < `${addDays(t.mainstreamDate!, -LEAD_DAYS)}T00:00:00Z`));
  const design = exploded.filter((t) => !isHeldOut(t.id)).slice(0, Number(a.design));
  const heldout = exploded.filter((t) => isHeldOut(t.id));
  return { design, heldout, places };
}

const versionsToRun = () => a.versions!.split(",").map(Number).map((n) => VERSIONS.find((v) => v.version === n)!).filter(Boolean);

async function dev() {
  const { design, places } = splits();
  console.log(`[sources] design trends (${design.length}): ${design.map((t) => t.id).join(", ")}`);
  for (const v of versionsToRun()) await Promise.all([playRun(v, design, places, "sources", "design"), ...Array.from({ length: Number(a.reruns) }, () => playRun(v, design, places, "sources-noise", "design"))]);
}

/** Scale evaluation: every trend (core + shards) not used to design the fixes, with at least one right place before D; one live run per version, versions in parallel, paired per trend. */
function scaleSet() {
  const { trends, places } = load();
  const design = new Set(splits().design.map((t) => t.id));
  const at = (t: Trend) => {
    const m = t.mainstreamDate ?? (t as unknown as { referenceDate: string }).referenceDate;
    return { m, d: addDays(m, -LEAD_DAYS) };
  };
  const set = trends.filter((t) => !design.has(t.id) && places.some((p) => p.trendId === t.id && p.capturedAt < `${at(t).d}T00:00:00Z`));
  return { set, places, at };
}

async function scale() {
  const { set, places, at } = scaleSet();
  console.log(`[sources] scale evaluation: ${set.length} trends (not used for design), versions ${a.versions}`);
  await Promise.all(versionsToRun().map((v) => playRun(v, set, places, "sources", "scale", Number(a.conc), at)));
}

async function heldout() {
  const { heldout, places } = splits();
  console.log(`[sources] held-out trends (${heldout.length}): ${heldout.map((t) => t.id).join(", ")}`);
  // same configs as dev (no new version is designed here): 1 run + reruns per version, so held-out gets error bars too
  for (const v of versionsToRun()) await Promise.all([playRun(v, heldout, places, "sources", "heldout"), ...Array.from({ length: Number(a.reruns) - 1 }, () => playRun(v, heldout, places, "sources-noise", "heldout"))]);
}

// ---------- report ----------
const T95 = [NaN, 12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23];
const meanOf = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
function ci(xs: number[]) {
  const m = meanOf(xs);
  const sd = xs.length > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)) : 0;
  return { mean: m, sd, half: xs.length > 1 ? ((T95[Math.min(xs.length - 1, 10)] ?? 2) * sd) / Math.sqrt(xs.length) : NaN };
}
function permutationP(x: number[], y: number[]): number {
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
  return hits / total;
}
/** Paired sign-flip permutation test on per-question differences (held-out: same questions for both versions). */
function pairedP(diffs: number[]): number {
  const obs = Math.abs(meanOf(diffs));
  const n = diffs.length;
  if (!n) return 1;
  let hits = 0;
  const total = 2 ** Math.min(n, 16);
  for (let mask = 0; mask < total; mask++) {
    const s = diffs.slice(0, 16).reduce((acc, d, i) => acc + ((mask >> i) & 1 ? -d : d), 0) + diffs.slice(16).reduce((x, y) => x + y, 0);
    if (Math.abs(s / n) >= obs - 1e-9) hits++;
  }
  return hits / total;
}

/** Paired sign-flip test by Monte Carlo (seeded, reproducible) for large n: two-sided p, add-one corrected. */
function signFlipMC(diffs: number[], iters = 20000): number {
  const n = diffs.length;
  if (!n) return 1;
  const obs = Math.abs(meanOf(diffs));
  let seed = 0x9e3779b9;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let hits = 0;
  for (let k = 0; k < iters; k++) {
    let sum = 0;
    for (const d of diffs) sum += rnd() < 0.5 ? -d : d;
    if (Math.abs(sum / n) >= obs - 1e-9) hits++;
  }
  return (hits + 1) / (iters + 1);
}
const tCrit = (n: number) => (n <= 1 ? NaN : n - 1 <= 10 ? T95[n - 1]! : n - 1 <= 30 ? 2.06 : 1.97);
const ciLarge = (xs: number[]) => {
  const m = meanOf(xs);
  const sd = xs.length > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)) : 0;
  return { mean: m, half: (tCrit(xs.length) * sd) / Math.sqrt(Math.max(1, xs.length)) };
};

/** improvement.json "scale" block: the latest scale run of each version, paired per trend against v1. */
function scaleBlock() {
  if (!existsSync(RUNS)) return null;
  const runs = readdirSync(RUNS).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(RUNS, f), "utf8")) as RunFile).filter((r) => r.split === "scale");
  if (!runs.length) return null;
  const latest = new Map<number, RunFile>();
  for (const r of runs.sort((x, y) => x.startedAt.localeCompare(y.startedAt))) latest.set(r.version, r);
  const { trends } = load();
  const meta = new Map(trends.map((t) => [t.id, t]));
  const core = coreIds();
  const r2 = (x: number) => Math.round(x * 100) / 100;
  const versions = [...latest.values()].sort((x, y) => x.version - y.version).map((r) => {
    const qs = r.questions;
    const c = ciLarge(qs.map((q) => q.score.sourceScore));
    const leads = qs.map((q) => q.score.leadDays).filter((x): x is number => x != null).sort((x, y) => x - y);
    return {
      version: r.version,
      change: VERSIONS.find((v) => v.version === r.version)?.change ?? "",
      runId: r.runId,
      model: r.model,
      trends: qs.length,
      sourceScoreMean: r2(c.mean),
      sourceScoreCi95: r2(c.half),
      recallSeen: r2(meanOf(qs.map((q) => q.score.recallSeen))),
      recallOpened: r2(meanOf(qs.map((q) => q.score.recallOpened))),
      recallCited: r2(meanOf(qs.map((q) => q.score.recallCited))),
      weightedRecall: r2(meanOf(qs.map((q) => q.score.weightedRecall))),
      precision: r2(meanOf(qs.map((q) => q.score.precision))),
      leadDaysMedian: leads.length ? leads[Math.floor(leads.length / 2)]! : null,
      questionsWithAValidEarlySource: qs.filter((q) => q.score.leadDays != null).length,
      invented: qs.reduce((t, q) => t + q.score.invented, 0),
      failedQuestions: qs.filter((q) => q.error).length,
      costUsd: r.summary.costUsd,
      llmCalls: r.summary.llmCalls,
      wallMin: r2(r.wallMs / 60000),
    };
  });
  const base = latest.get(1);
  const paired = !base
    ? []
    : [...latest.values()].filter((r) => r.version !== 1).map((r) => {
        const by = new Map(base.questions.map((q) => [q.trendId, q.score.sourceScore]));
        const rows = r.questions.filter((q) => by.has(q.trendId)).map((q) => ({ id: q.trendId, d: q.score.sourceScore - by.get(q.trendId)! }));
        const sub = (f: (id: string) => boolean) => {
          const ds = rows.filter((x) => f(x.id)).map((x) => x.d);
          const c = ciLarge(ds);
          return { trends: ds.length, deltaMean: r2(c.mean), deltaCi95: r2(c.half), better: ds.filter((d) => d > 0).length, worse: ds.filter((d) => d < 0).length, pSignFlip: Math.round(signFlipMC(ds) * 10000) / 10000 };
        };
        const all = sub(() => true);
        return {
          version: r.version,
          vs: 1,
          ...all,
          significantAt05: all.pSignFlip < 0.05,
          test: "paired sign-flip on per-trend score differences, 20,000 seeded Monte Carlo flips, two-sided",
          bySubset: {
            coreSet2024: sub((id) => core.has(id)),
            shards: sub((id) => !core.has(id)),
            exploded: sub((id) => meta.get(id)?.outcome === "exploded"),
            faded: sub((id) => meta.get(id)?.outcome === "faded"),
          },
        };
      });
  return {
    what: `Scale evaluation: every trend of the dataset (core 2024 set + SOURCES shards) that was not used to design the fixes and has at least one right place before D = reference date − ${LEAD_DAYS} days; one live run per version (temperature 0), all versions on the same trends, paired per trend.`,
    versions,
    paired,
  };
}

const binom = (n: number, k: number): number => (k === 0 ? 1 : (binom(n - 1, k - 1) * n) / k);

function report() {
  if (!existsSync(RUNS)) return console.log("[sources] no runs yet");
  const runs = readdirSync(RUNS).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(RUNS, f), "utf8")) as RunFile);
  const r2 = (x: number) => Math.round(x * 100) / 100;
  const versions = [...new Set(runs.map((r) => r.version))].sort((x, y) => x - y);
  const rows = versions.map((vn) => {
    const v = VERSIONS.find((x) => x.version === vn)!;
    const dev = runs.filter((r) => r.version === vn && r.split === "design");
    const hos = runs.filter((r) => r.version === vn && r.split === "heldout");
    const s = ci(dev.map((r) => r.summary.sourceScore));
    const h = ci(hos.map((r) => r.summary.sourceScore));
    const qs = hos.flatMap((r) => r.questions);
    const leads = qs.map((q) => q.score.leadDays).filter((x): x is number => x != null).sort((x, y) => x - y);
    // per held-out trend: mean source score over this version's runs (the unit of the paired test)
    const perTrend = new Map<string, number[]>();
    for (const q of qs) perTrend.set(q.trendId, [...(perTrend.get(q.trendId) ?? []), q.score.sourceScore]);
    return {
      version: vn,
      change: v.change,
      why: v.why,
      budget: v.budget,
      dev: { n: dev.length, runs: dev.map((r) => ({ runId: r.runId, lineage: r.lineage, sourceScore: r.summary.sourceScore })), sourceScoreMean: r2(s.mean), sourceScoreSd: r2(s.sd), sourceScoreCi95: Number.isNaN(s.half) ? null : r2(s.half), weightedRecall: r2(meanOf(dev.map((r) => r.summary.weightedRecall))), precision: r2(meanOf(dev.map((r) => r.summary.precision))), invented: dev.reduce((t, r) => t + r.summary.invented, 0), costUsdPerRun: r2(meanOf(dev.map((r) => r.summary.costUsd))) },
      heldout: hos.length
        ? {
            n: hos.length,
            runs: hos.map((r) => ({ runId: r.runId, lineage: r.lineage, sourceScore: r.summary.sourceScore })),
            questionsPerRun: hos[0]!.summary.questions,
            sourceScoreMean: r2(h.mean),
            sourceScoreSd: r2(h.sd),
            sourceScoreCi95: Number.isNaN(h.half) ? null : r2(h.half),
            recallSeen: r2(meanOf(qs.map((q) => q.score.recallSeen))),
            recallOpened: r2(meanOf(qs.map((q) => q.score.recallOpened))),
            recallCited: r2(meanOf(qs.map((q) => q.score.recallCited))),
            weightedRecall: r2(meanOf(qs.map((q) => q.score.weightedRecall))),
            precision: r2(meanOf(qs.map((q) => q.score.precision))),
            leadDaysMedian: leads.length ? leads[Math.floor(leads.length / 2)]! : null,
            invented: hos.reduce((t, r) => t + r.summary.invented, 0),
            errors: qs.filter((q) => q.error).length,
            infraRetried: qs.filter((q) => q.infraRetries).length,
            costUsdPerRun: r2(meanOf(hos.map((r) => r.summary.costUsd))),
            perTrend: [...perTrend].map(([trendId, xs]) => ({ trendId, sourceScoreMean: r2(meanOf(xs)), runs: xs.length })),
          }
        : null,
    };
  });
  const v1 = rows.find((r) => r.version === 1);
  const best = [...rows].filter((r) => r.version > 1 && r.dev.n).sort((x, y) => y.dev.sourceScoreMean - x.dev.sourceScoreMean)[0];
  let significance: Record<string, unknown> | null = null;
  if (v1 && best) {
    const pDev = permutationP(v1.dev.runs.map((r) => r.sourceScore), best.dev.runs.map((r) => r.sourceScore));
    const sig: Record<string, unknown> = { dev: { compared: `v1 vs v${best.version}, ${v1.dev.n} vs ${best.dev.n} live runs on the design trends`, deltaMean: r2(best.dev.sourceScoreMean - v1.dev.sourceScoreMean), pExactPermutation: r2(pDev), significantAt05: pDev < 0.05 } };
    if (v1.heldout && best.heldout) {
      const by = new Map(v1.heldout.perTrend.map((q) => [q.trendId, q.sourceScoreMean]));
      const diffs = best.heldout.perTrend.filter((q) => by.has(q.trendId)).map((q) => q.sourceScoreMean - by.get(q.trendId)!);
      const p = pairedP(diffs);
      const pRuns = permutationP(v1.heldout.runs.map((r) => r.sourceScore), best.heldout.runs.map((r) => r.sourceScore));
      sig.heldout = {
        compared: `v1 vs v${best.version} (best on dev, chosen before the held-out runs) on ${diffs.length} held-out trends, ${v1.heldout.n} vs ${best.heldout.n} runs`,
        deltaMean: r2(best.heldout.sourceScoreMean - v1.heldout.sourceScoreMean),
        pPairedSignFlip: r2(p),
        pairedOn: "per-trend mean source score over each version's runs",
        trendsBetter: diffs.filter((d) => d > 0).length,
        trendsWorse: diffs.filter((d) => d < 0).length,
        pRunMeansPermutation: r2(pRuns),
        runMeansNote: `exact permutation on run means; with ${v1.heldout.n} vs ${best.heldout.n} runs its smallest possible p is ${r2(2 / binom(v1.heldout.n + best.heldout.n, v1.heldout.n))}`,
        significantAt05: p < 0.05,
      };
    }
    significance = sig;
  }
  // every version with held-out runs vs v1: paired sign-flip on per-trend means (the same held-out trends for all)
  const heldoutVsV1 = !v1?.heldout
    ? []
    : rows
        .filter((r) => r.version > 1 && r.heldout)
        .map((r) => {
          const by = new Map(v1.heldout!.perTrend.map((q) => [q.trendId, q.sourceScoreMean]));
          const diffs = r.heldout!.perTrend.filter((q) => by.has(q.trendId)).map((q) => q.sourceScoreMean - by.get(q.trendId)!);
          const p = pairedP(diffs);
          return { version: r.version, trends: diffs.length, runs: `${v1.heldout!.n} vs ${r.heldout!.n}`, deltaMean: r2(r.heldout!.sourceScoreMean - v1.heldout!.sourceScoreMean), trendsBetter: diffs.filter((d) => d > 0).length, trendsWorse: diffs.filter((d) => d < 0).length, pPairedSignFlip: Math.round(p * 1000) / 1000, significantAt05: p < 0.05 };
        });
  if (significance) significance.heldoutVsV1 = heldoutVsV1;
  {
  }
  const { trends: dsTrends, places } = load();
  const ds = { trends: dsTrends };
  const out = {
    generatedAt: new Date().toISOString(),
    benchmark: "trend-sources: does a research agent find the right places to spot a trend early?",
    method: `Targeted questions: "As of D, where is <trend> being discussed? Cite the best, earliest sources", D = mainstream date − ${LEAD_DAYS} days, web as of D only (Keenable Time Machine). Source score = 100 × (0.4 × earliness-weighted recall [0.2 seen + 0.3 opened + 0.5 cited] + 0.3 × precision + 0.3 × lead-time score). Each version: 1 run (lineage sources) + reruns (lineage sources-noise) on the design trends, live, temperature 0, ${MODEL}; then the same configs on held-out trends never used to design the fixes (1 run + reruns each). The best version is picked on dev, then tested on held-out. A question that fails on the platform side (network, timeout, 429/5xx) is replayed up to 2 times: from v4 dev on and in every held-out run (v1–v3 dev runs predate it; their failed questions score near 0).`,
    dataset: { trends: ds.trends.length, exploded: ds.trends.filter((t) => t.outcome === "exploded").length, faded: ds.trends.filter((t) => t.outcome === "faded").length, places: places.length },
    rows,
    significance,
    scale: scaleBlock(),
    series: rows.map((r) => ({ version: `v${r.version}`, label: r.change, devMean: r.dev.sourceScoreMean, devCiLow: r.dev.sourceScoreCi95 == null ? null : r2(r.dev.sourceScoreMean - r.dev.sourceScoreCi95), devCiHigh: r.dev.sourceScoreCi95 == null ? null : r2(r.dev.sourceScoreMean + r.dev.sourceScoreCi95), devScores: r.dev.runs.map((x) => x.sourceScore), heldoutMean: r.heldout?.sourceScoreMean ?? null, heldoutCiLow: r.heldout?.sourceScoreCi95 == null ? null : r2(r.heldout.sourceScoreMean - r.heldout.sourceScoreCi95), heldoutCiHigh: r.heldout?.sourceScoreCi95 == null ? null : r2(r.heldout.sourceScoreMean + r.heldout.sourceScoreCi95), heldoutScores: r.heldout?.runs.map((x) => x.sourceScore) ?? [] })),
  };
  writeFileSync("data/demo/improvement.json", JSON.stringify(out, null, 1) + "\n");
  const md = ["# Improvement loop — trend-sources (generated by `npm run sources -- --phase report`)", "", out.method, "", `Dataset: ${out.dataset.trends} trends of 2024 (${out.dataset.exploded} exploded, ${out.dataset.faded} faded), ${out.dataset.places} right places (\`data/benchmarks/trend-sources/\`).`, ""];
  md.push("| Version | Change | Why (diagnosis) | Dev source score mean ± 95% CI (n runs) | Held-out source score mean ± 95% CI (n runs) | Held-out recall seen / opened / cited | Held-out precision | Held-out median lead | Held-out invented | Held-out failed questions (after retries) | Cost per held-out run |", "|---|---|---|---|---|---|---|---|---|---|---|");
  for (const r of rows) {
    const h = r.heldout;
    md.push(`| v${r.version} | ${r.change} | ${r.why} | ${r.dev.sourceScoreMean} ± ${r.dev.sourceScoreCi95 ?? "n/a"} (${r.dev.n}) | ${h ? `${h.sourceScoreMean} ± ${h.sourceScoreCi95 ?? "n/a"} (${h.n})` : "n/a"} | ${h ? `${h.recallSeen} / ${h.recallOpened} / ${h.recallCited}` : "n/a"} | ${h?.precision ?? "n/a"} | ${h?.leadDaysMedian != null ? `${h.leadDaysMedian} d` : "n/a"} | ${h?.invented ?? "n/a"} | ${h ? `${h.errors} (${h.infraRetried} retried)` : "n/a"} | ${h ? `$${h.costUsdPerRun}` : "n/a"} |`);
  }
  for (const r of rows) if (!r.heldout && v1 && r.version > 1 && r.dev.sourceScoreMean < v1.dev.sourceScoreMean) md.push("", `v${r.version} was rejected on dev (mean ${r.dev.sourceScoreMean} < v1's ${v1.dev.sourceScoreMean}) and not taken to held-out; its diagnosis motivated the next version.`);
  md.push("", "Runs: " + rows.map((r) => `v${r.version}: dev ${r.dev.runs.map((x) => `\`${x.runId}\` ${x.sourceScore}`).join(", ")}${r.heldout ? `; held-out ${r.heldout.runs.map((x) => `\`${x.runId}\` ${x.sourceScore}`).join(", ")}` : ""}`).join(" · "));
  if (significance) {
    const s = significance as { dev: { compared: string; deltaMean: number; pExactPermutation: number; significantAt05: boolean }; heldout?: { compared: string; deltaMean: number; pPairedSignFlip: number; trendsBetter: number; trendsWorse: number; pRunMeansPermutation: number; runMeansNote: string; significantAt05: boolean } };
    md.push("", `**Significance (dev)**: ${s.dev.compared}: Δ ${s.dev.deltaMean} points, exact permutation p = ${s.dev.pExactPermutation} → **${s.dev.significantAt05 ? "significant at 5%" : "not significant at 5%"}**.`);
    if (s.heldout) md.push("", `**Significance (held-out, the verdict)**: ${s.heldout.compared}: Δ ${s.heldout.deltaMean} points; better on ${s.heldout.trendsBetter} trends, worse on ${s.heldout.trendsWorse}; paired sign-flip p = ${s.heldout.pPairedSignFlip} → **${s.heldout.significantAt05 ? "significant at 5%" : "not significant at 5%"}**. Run means: permutation p = ${s.heldout.pRunMeansPermutation} (${s.heldout.runMeansNote}).`);
  }
  if (heldoutVsV1.length) {
    md.push("", "**Held-out, every version vs v1** (paired sign-flip on per-trend mean scores, same unseen trends):", "", "| Version | Δ vs v1 (points) | Trends better / worse | p | Verdict |", "|---|---|---|---|---|");
    for (const h of heldoutVsV1) md.push(`| v${h.version} | ${h.deltaMean > 0 ? "+" : ""}${h.deltaMean} | ${h.trendsBetter} / ${h.trendsWorse} of ${h.trends} | ${h.pPairedSignFlip} | ${h.significantAt05 ? "significant at 5%" : "not significant at 5%"} |`);
  }
  const sc = out.scale;
  if (sc) {
    md.push("", "## Scale evaluation", "", sc.what, "", "| Version | Trends | Source score mean ± 95% CI | Recall seen / opened / cited | Precision | Median lead | Questions with a valid early source | Invented | Failed | Cost | Run |", "|---|---|---|---|---|---|---|---|---|---|---|");
    for (const v of sc.versions) md.push(`| v${v.version} ${v.change} | ${v.trends} | ${v.sourceScoreMean} ± ${v.sourceScoreCi95} | ${v.recallSeen} / ${v.recallOpened} / ${v.recallCited} | ${v.precision} | ${v.leadDaysMedian ?? "n/a"} d | ${v.questionsWithAValidEarlySource} | ${v.invented} | ${v.failedQuestions} | $${v.costUsd} | \`${v.runId}\` |`);
    for (const p of sc.paired) {
      md.push("", `**v${p.version} vs v1, paired on ${p.trends} trends**: Δ ${p.deltaMean > 0 ? "+" : ""}${p.deltaMean} ± ${p.deltaCi95} points (95% CI), better on ${p.better}, worse on ${p.worse}; sign-flip p = ${p.pSignFlip} → **${p.significantAt05 ? "significant at 5%" : "not significant at 5%"}**.`, "", "| Subset | Trends | Δ mean ± 95% CI | Better / worse | p |", "|---|---|---|---|---|");
      for (const [k, x] of Object.entries(p.bySubset)) md.push(`| ${k} | ${x.trends} | ${x.deltaMean > 0 ? "+" : ""}${x.deltaMean} ± ${x.deltaCi95} | ${x.better} / ${x.worse} | ${x.pSignFlip} |`);
    }
  }
  writeFileSync("data/demo/IMPROVEMENT.md", md.join("\n") + "\n");
  console.log(md.join("\n"));
}

// ---------- year-long run (the demo): 2024 in monthly steps ----------

/** Monthly steps of 2024 and, for every trend, the step nearest its reference date − 60 days (at least 7 days before it). */
export function yearPlan(trends: Trend[], year = 2024): { steps: string[]; byStep: Map<string, Trend[]>; skipped: string[] } {
  const steps = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}-01`);
  const byStep = new Map<string, Trend[]>(steps.map((d) => [d, []]));
  const skipped: string[] = [];
  for (const t of trends) {
    const ref = t.mainstreamDate ?? (t as unknown as { referenceDate: string }).referenceDate;
    const target = Date.parse(`${addDays(ref, -60)}T00:00:00Z`);
    const ok = steps.filter((d) => addDays(d, 7) <= ref);
    if (!ok.length) {
      skipped.push(t.id);
      continue;
    }
    const best = ok.reduce((b, d) => (Math.abs(Date.parse(`${d}T00:00:00Z`) - target) < Math.abs(Date.parse(`${b}T00:00:00Z`) - target) ? d : b));
    byStep.get(best)!.push(t);
  }
  return { steps, byStep, skipped };
}

async function yearRun() {
  const { trends, places } = load();
  const core = coreIds();
  const plan = yearPlan(trends.filter((t) => core.has(t.id)).filter((t) => ((t as unknown as { referenceDate?: string }).referenceDate ?? t.mainstreamDate ?? "").startsWith("2024")));
  for (const v of versionsToRun()) {
    const runId = `src_year_${new Date().toISOString().slice(0, 10).replace(/-/g, "")}_${randomBytes(4).toString("hex")}`;
    const t0 = Date.now();
    const events: { seq: number; at: string; type: string; data: unknown }[] = [];
    const push = (type: string, data: unknown) => events.push({ seq: events.length + 1, at: new Date().toISOString(), type, data });
    const steps: { simDate: string; questions: QuestionRun[] }[] = [];
    console.log(`[sources] year-long run ${runId} v${v.version}: ${plan.steps.length} monthly steps, ${[...plan.byStep.values()].flat().length} questions (skipped: ${plan.skipped.join(", ") || "none"})`);
    for (const [i, d] of plan.steps.entries()) {
      push("status", { status: "running", currentStep: i, simDate: d });
      const ts = plan.byStep.get(d)!;
      const qs: QuestionRun[] = [];
      for (let k = 0; k < ts.length; k += 4)
        qs.push(...(await Promise.all(ts.slice(k, k + 4).map((t) => askQuestion(v, t, places, { d, m: t.mainstreamDate ?? (t as unknown as { referenceDate: string }).referenceDate })))));
      for (const q of qs) {
        for (const c of q.toolCalls) push("tool_call", { simDate: d, trendId: q.trendId, tool: c.tool, args: c.args, returnedUrls: c.urls ?? [] });
        const t = ts.find((x) => x.id === q.trendId)!;
        push("sources", { simDate: d, trendId: q.trendId, label: t.label, outcome: t.outcome, referenceDate: q.m, seen: q.seen, opened: q.opened, cited: q.cited, truthUrls: q.truthUrls, score: q.score });
      }
      steps.push({ simDate: d, questions: qs });
      const all = steps.flatMap((s) => s.questions);
      const avg = all.length ? Math.round((all.reduce((s, q) => s + q.score.sourceScore, 0) / all.length) * 10) / 10 : 0;
      console.log(`  ${d}: ${qs.length} questions, running source score ${avg}`);
    }
    push("status", { status: "done", currentStep: plan.steps.length, simDate: `${plan.steps.at(-1)!.slice(0, 4)}-12-31` });
    const qsAll = steps.flatMap((s) => s.questions);
    const mean = (xs: number[]) => xs.reduce((x, y) => x + y, 0) / Math.max(1, xs.length);
    const leads = qsAll.map((q) => q.score.leadDays).filter((x): x is number => x != null).sort((x, y) => x - y);
    const summary = {
      questions: qsAll.length,
      sourceScore: Math.round(mean(qsAll.map((q) => q.score.sourceScore)) * 10) / 10,
      weightedRecall: Math.round(mean(qsAll.map((q) => q.score.weightedRecall)) * 1000) / 1000,
      precision: Math.round(mean(qsAll.map((q) => q.score.precision)) * 1000) / 1000,
      leadDaysMedian: leads.length ? leads[Math.floor(leads.length / 2)]! : null,
      invented: qsAll.reduce((x, q) => x + q.score.invented, 0),
      costUsd: Math.round(qsAll.reduce((x, q) => x + q.llmUsd + q.keenableUsd, 0) * 1000) / 1000,
      llmCalls: qsAll.reduce((x, q) => x + q.llmCalls, 0),
    };
    const dir = join(OUT, "year");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${runId}.json`);
    writeFileSync(
      file,
      JSON.stringify({ runId, kind: "year", year: 2024, version: v.version, change: v.change, model: v.model ?? MODEL, temperature: 0, startedAt: new Date(t0).toISOString(), wallMs: Date.now() - t0, note: "Year-long recorded run: 2024 in monthly steps; one targeted question per trend at about its reference date − 60 days. events = time-lapse (status per month, tool_call per call with returnedUrls, sources per question with its score).", summary, steps, events }, null, 1) + "\n",
    );
    console.log(`  ${runId} v${v.version} year: source score ${summary.sourceScore} recall ${summary.weightedRecall} precision ${summary.precision} lead median ${summary.leadDaysMedian} d invented ${summary.invented} $${summary.costUsd} ${((Date.now() - t0) / 1000).toFixed(0)} s → ${file}`);
  }
}

async function main() {
  if (a.phase === "year") await yearRun();
  if (a.phase === "scale") await scale();
  if (a.phase === "dev") await dev();
  else if (a.phase === "heldout") await heldout();
  report();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
