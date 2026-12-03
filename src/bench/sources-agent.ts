/**
 * Trend-sources research agent (owner: track HARNESS): one targeted question "As of D, where is <trend> being discussed?
 * Cite the best, earliest sources." answered with Keenable Time Machine search / fetch at as_of = D (anything captured on
 * or after D is dropped), then scored by src/bench/sources.ts. Used by scripts/sources-bench.ts (recorded runs, the
 * improvement loop) and by the orchestrator for hosted runs on benchmarks of kind "sources" (paid through the API).
 */
import { z } from "zod";
import { addDays } from "./dates";
import { normUrl, scoreQuestion, type Place, type QuestionScore, type Trace } from "./sources";
import type { AgentConfig } from "@/contracts/types";
import type { ChatMessage } from "@/lib/llm/client";

export const MODEL = "deepseek-4-1-flash-1017";
export const LEAD_DAYS = 14;

export interface Trend {
  id: string;
  label: string;
  domain: string;
  outcome: "exploded" | "faded";
  mainstreamDate: string | null;
}
export interface Version {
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
export const BASE = "You are a research agent. Tools: search (the web archive as of the current date), fetch (open a page), submit_sources (end). Answer the question by citing pages you found.";
export const DEPTH = `${BASE}\nMethod (depth): 1) Fan out first: in your first turns run at least 5 searches, each with the month and year of the current date: "<topic> reddit", "<topic> hacker news", "<topic> github", "<topic> forum", "<topic> blog" (you may call several tools in one turn). 2) Look at the capture dates and open (fetch) at least 5 of the most promising, EARLIEST results; search for the names, projects or communities they mention to go further back. 3) Cite EVERY relevant page captured before the current date that you saw (up to 15), earliest first, only pages you saw in results.`;

export const TOOLS = [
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

export interface QuestionRun {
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
export const INFRA = /fetch failed|network error|timeout after \d+ ms|Verda HTTP (429|5\d\d)|Keenable HTTP (429|5\d\d)|ECONNRESET|ETIMEDOUT|socket hang up/i;
export async function askQuestion(v: Version, t: Trend, truthAll: Place[], at?: { d: string; m: string }, onToolCall?: OnToolCall): Promise<QuestionRun> {
  let q = await askOnce(v, t, truthAll, at, onToolCall);
  for (let k = 0; k < 2 && q.error && INFRA.test(q.error); k++) {
    console.log(`    retry ${t.id} v${v.version} after infrastructure error: ${q.error.slice(0, 80)}`);
    const prev = q.error;
    q = await askOnce(v, t, truthAll, at, onToolCall);
    q.infraRetries = k + 1;
    q.infraErrors = [...(q.infraErrors ?? []), prev];
  }
  return q;
}

/** Live view of each tool call (hosted runs stream them to the UI). */
export type OnToolCall = (c: { trendId: string; d: string; tool: string; args: Record<string, unknown>; urls: string[] }) => void;

async function askOnce(v: Version, t: Trend, truthAll: Place[], at?: { d: string; m: string }, onToolCall?: OnToolCall): Promise<QuestionRun> {
  const { chat, parseJsonLoose } = await import("@/lib/llm/client");
  const { timeMachineSearch, timeMachineFetch } = await import("@/lib/keenable/client");
  const { judgeJson } = await import("@/sandbox/judge");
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
        onToolCall?.({ trendId: t.id, d, tool: "search", args: { query }, urls: pages.map((p) => p.url) });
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
        onToolCall?.({ trendId: t.id, d, tool: "fetch", args: { url }, urls: trace.opened.has(url) ? [url] : [] });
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

// ---------- hosted agents: AgentConfig → research method (the fix families of the improvement loop) ----------

/** Communities where trends start: listing any of them in preferDomains turns on "dated queries + niche communities". */
export const COMMUNITY_DOMAINS = ["reddit.com", "news.ycombinator.com", "github.com"];
const COMMUNITIES = `Method: run several searches. Put the month and year of the current date in your queries. Target the communities where trends start: add "reddit", "hacker news", "forum", "github", "discord" or "steam" to your queries. Prefer pages from people discussing or using the thing over press coverage.`;
const OPEN_FOLLOW = `Look at the capture dates in the results: open the EARLIEST relevant pages, and search for the names, projects or communities they mention to go further back. Cite 3 to 6 pages, earliest first, only pages you saw in results.`;
export const OPEN_BUDGET = 8;
export const DEPTH_BUDGET = 12;

/**
 * A hosted agent on a "sources" benchmark is driven by its structured parameters (the systemPrompt of the demo agents is
 * a markets prompt and is not used here): preferDomains ∋ a community → dated community queries; maxToolCallsPerStep ≥ 8
 * → open the earliest results and follow their links; ≥ 12 → research depth (fan-out, ≥ 5 fetches, cite every early page);
 * requireProof → grounded citations (only pages its tools returned); model → the Verda model. Same methods as the
 * recorded loop (scripts/sources-bench.ts v1–v5).
 */
export function versionFromConfig(cfg: AgentConfig): Version {
  const communities = cfg.preferDomains.some((d) => COMMUNITY_DOMAINS.includes(d));
  const budget = Math.max(2, cfg.maxToolCallsPerStep);
  const depth = budget >= DEPTH_BUDGET;
  let prompt = depth ? DEPTH : BASE;
  if (!depth && communities) prompt += `\n${COMMUNITIES}`;
  if (!depth && budget >= OPEN_BUDGET) prompt += `\n${OPEN_FOLLOW}`;
  const extra = cfg.preferDomains.filter((d) => !COMMUNITY_DOMAINS.includes(d));
  if (extra.length) prompt += `\nAlso look at: ${extra.join(", ")}.`;
  if (cfg.avoidDomains.length) prompt += `\nDo not cite: ${cfg.avoidDomains.join(", ")}.`;
  return {
    version: cfg.version,
    change: "",
    why: "",
    budget,
    prompt,
    model: cfg.model,
    groundedCitations: cfg.requireProof,
    ...(depth ? { fanOut: true, minFetches: 5, maxCited: 15 } : {}),
  };
}

export interface SourcesDiagnosisEntry {
  decisionId: string;
  itemId: string;
  simDate: string;
  kind: "memory_not_evidence" | "never_searched" | "seen_not_opened" | "read_and_ignored";
  evidenceUrl?: string;
  evidenceCapturedAt?: string;
  evidenceNote?: string;
}

/**
 * Diagnosis in source terms, per question: invented citations (memory_not_evidence), right places that no search ever
 * surfaced (never_searched), right places seen in results but never opened (seen_not_opened), opened but not cited
 * (read_and_ignored). evidenceUrl = the earliest such right place (captured before D).
 */
export function sourcesDiagnosis(runId: string, qs: QuestionRun[], places: Place[]): SourcesDiagnosisEntry[] {
  const out: SourcesDiagnosisEntry[] = [];
  for (const q of qs) {
    const base = { decisionId: `${runId}:${q.trendId}`, itemId: q.trendId, simDate: q.d };
    const truth = places.filter((p) => p.trendId === q.trendId && p.capturedAt < `${q.d}T00:00:00Z`).sort((x, y) => x.capturedAt.localeCompare(y.capturedAt));
    const seen = new Set((q.seen ?? []).map(normUrl));
    const opened = new Set((q.opened ?? []).map(normUrl));
    const cited = new Set(q.cited.map(normUrl));
    if (q.score.invented > 0) out.push({ ...base, kind: "memory_not_evidence", evidenceNote: `${q.score.invented} cited page(s) that no search or fetch returned (from memory)` });
    const openedNotCited = truth.find((p) => opened.has(normUrl(p.url)) && !cited.has(normUrl(p.url)));
    if (openedNotCited) out.push({ ...base, kind: "read_and_ignored", evidenceUrl: openedNotCited.url, evidenceCapturedAt: openedNotCited.capturedAt, evidenceNote: "a right place was opened but not cited" });
    const seenNotOpened = truth.find((p) => seen.has(normUrl(p.url)) && !opened.has(normUrl(p.url)) && !cited.has(normUrl(p.url)));
    if (seenNotOpened) out.push({ ...base, kind: "seen_not_opened", evidenceUrl: seenNotOpened.url, evidenceCapturedAt: seenNotOpened.capturedAt, evidenceNote: "a right place was in the search results but never opened" });
    if (truth.length && q.score.recallSeen === 0) out.push({ ...base, kind: "never_searched", evidenceUrl: truth[0]!.url, evidenceCapturedAt: truth[0]!.capturedAt, evidenceNote: `none of the ${truth.length} right places (or their sites) came up in any search` });
  }
  return out;
}

export interface SourcesRecommendation {
  title: string;
  why: string;
  patch: { requireProof?: boolean; preferDomains?: string[]; maxToolCallsPerStep?: number };
  estimatedFlips: number;
}

/**
 * Up to 3 recommendations, one per fix family not yet applied, ranked by how many questions the diagnosis says they could
 * improve (estimatedFlips). Patches are AgentConfigPatch-compatible (update_config).
 */
export function sourcesRecommendations(cfg: AgentConfig, qs: QuestionRun[], diagnosis: SourcesDiagnosisEntry[]): SourcesRecommendation[] {
  const n = qs.length;
  const count = (k: SourcesDiagnosisEntry["kind"]) => new Set(diagnosis.filter((d) => d.kind === k).map((d) => d.itemId)).size;
  const invented = qs.reduce((t, q) => t + q.score.invented, 0);
  const meanOpened = qs.reduce((t, q) => t + (q.opened?.length ?? 0), 0) / Math.max(1, n);
  const lowRecall = qs.filter((q) => q.score.recallCited < 0.1).length;
  const out: (SourcesRecommendation & { order: number })[] = [];
  if (!cfg.requireProof)
    out.push({ order: 1, title: "Cite only pages you actually saw", why: `${invented} citation(s) in ${count("memory_not_evidence")} of ${n} questions were pages no search or fetch returned: invented, they count as wrong. Grounded citations drop them before submitting.`, patch: { requireProof: true }, estimatedFlips: count("memory_not_evidence") });
  if (cfg.maxToolCallsPerStep < OPEN_BUDGET)
    out.push({ order: 2, title: "Open the earliest results and follow their links", why: `On ${count("seen_not_opened")} of ${n} questions a right place was in the results but never opened; the agent opens ${meanOpened.toFixed(1)} page(s) per question. A ${OPEN_BUDGET}-call budget lets it open the earliest pages and search what they mention.`, patch: { maxToolCallsPerStep: OPEN_BUDGET }, estimatedFlips: count("seen_not_opened") + count("read_and_ignored") });
  if (!cfg.preferDomains.some((d) => COMMUNITY_DOMAINS.includes(d)))
    out.push({ order: 3, title: "Search where trends start, with dates", why: `On ${count("never_searched")} of ${n} questions no right place came up in any search. Trends start in communities (Reddit, Hacker News, GitHub, forums): dated queries aimed at them surface the early pages.`, patch: { preferDomains: [...new Set([...cfg.preferDomains, ...COMMUNITY_DOMAINS])].slice(0, 20) }, estimatedFlips: count("never_searched") });
  if (cfg.maxToolCallsPerStep < DEPTH_BUDGET)
    out.push({ order: 4, title: "Research deeper: fan out, open 5+ pages, cite every early page", why: `On ${lowRecall} of ${n} questions the agent cited almost none of the right places (cited recall < 0.1). A ${DEPTH_BUDGET}-call budget turns on depth: parallel dated community searches, at least 5 fetches, every valid early page cited.`, patch: { maxToolCallsPerStep: DEPTH_BUDGET }, estimatedFlips: lowRecall });
  return out
    .filter((r) => r.estimatedFlips > 0) // no evidence in this run, no recommendation
    .sort((x, y) => y.estimatedFlips - x.estimatedFlips || x.order - y.order)
    .slice(0, 3)
    .map(({ order: _o, ...r }) => r);
}
