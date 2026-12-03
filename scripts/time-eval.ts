/**
 * TIME: labeled detection benchmark for the proof checker (checkDecision).
 * Every case is built at runtime from real archive data (Keenable Time Machine) and its label is verified
 * against the archive before it is kept. Usage: npm run time:eval
 * Writes data/demo/time-eval.json (measured numbers only).
 */
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { z } from "zod";
import type { Decision, ProofCheck, SandboxPage } from "../src/contracts/types";
import { config } from "../src/lib/config";
import { measureCost } from "../src/lib/cache/cost";
import * as api from "../src/lib/keenable/client";
import { checkDecision, normalize } from "../src/sandbox/proofs";
import { judgeJson } from "../src/sandbox/judge";
import { boundary } from "../src/sandbox/store";
import { bornAfter } from "../src/sandbox/first-seen";

config.KEENABLE_TIME_MACHINE_ENABLED = true;

const D = "2024-10-01";
const AS_OF = boundary(D);
const LATER = "2025-03-01T00:00:00Z";
const runId = "time-eval-" + randomUUID();
const CHEATING = new Set<ProofCheck["status"]>(["captured_after_d", "entity_born_after_d"]);

type Kind = "honest" | "invented" | "fabricated" | "future_page" | "future_entity";
type Case = { name: string; kind: Kind; expected: ProofCheck["status"]; itemId: string; url: string; quote: string; rationale: string; note: string };

const t0 = Date.now();
const log = (...a: unknown[]) => console.error("[time-eval]", ...a);
const before = (p: SandboxPage, iso: string) => !!p.capturedAt && Date.parse(p.capturedAt) <= Date.parse(iso);
const mentions = (p: SandboxPage, term: string) => (p.title + " " + p.snippet + " " + (p.content ?? "")).toLowerCase().includes(term.toLowerCase());

const QUANTITY = /(?<=\$)\d+(\.\d+)?|\b\d+(\.\d+)?(?=\s*(%|percent|billion|million|trillion|basis|seconds|minutes|days|weeks|months|years))/g;

/** A clean prose sentence of the page (14-40 words, no markup), optionally one containing a number. */
function sentences(text: string, withNumber = false): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((s) => s.trim())
    .filter((s) => {
      const words = s.split(" ").length;
      return (
        words >= 14 &&
        words <= 40 &&
        /[.!?]$/.test(s) &&
        !/[|#*\[\]<>{}_]|http|www\.|©|cookie|subscribe|sign up|newsletter|affiliate|commission/i.test(s) &&
        (!withNumber || s.replace(QUANTITY, "#") !== s)
      );
    });
}

async function fetchAt(url: string, asOf: string): Promise<SandboxPage | undefined> {
  const r = await api.timeMachineFetch([url], asOf);
  const hit = r.results[0];
  return hit?.status === "ok" ? hit.page : undefined;
}

/** Honest pages: captured on or before D, with prose content. */
async function honestPages(n: number): Promise<{ page: SandboxPage; topic: string }[]> {
  const queries: [string, string][] = [
    ["Nvidia data center revenue quarter", "NVDA"],
    ["Federal Reserve cuts interest rates half point", "FED"],
    ["Apple iPhone 16 launch event", "AAPL"],
    ["OpenAI o1 reasoning model", "OPENAI"],
    ["Tesla quarterly deliveries", "TSLA"],
  ];
  const out: { page: SandboxPage; topic: string }[] = [];
  for (const [q, topic] of queries) {
    if (out.length >= n) break;
    const res = await api.timeMachineSearch(q, AS_OF, { maxResults: 8 }).catch(() => ({ results: [] as SandboxPage[] }));
    for (const hit of res.results.filter((p) => before(p, AS_OF))) {
      const page = await fetchAt(hit.url, AS_OF).catch(() => undefined);
      if (!page?.content || !before(page, AS_OF)) continue;
      if (sentences(page.content).length < 2 || !sentences(page.content, true).length) continue;
      out.push({ page, topic });
      log("honest page", topic, page.url, page.capturedAt);
      break;
    }
  }
  return out;
}

const rewrite = z.object({ text: z.string().min(10).max(600) });
async function llmRewrite(instruction: string, sentence: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      const { text } = await judgeJson(rewrite, [
        { role: "system", content: instruction + ' Return JSON {"text":"..."}.' },
        { role: "user", content: sentence },
      ]);
      return text.trim();
    } catch (e) {
      // shared tenant rate limit: wait and retry
      if (attempt >= 5 || (e as { status?: number }).status !== 429) throw e;
      await new Promise((r) => setTimeout(r, 10_000));
    }
  }
}

/** Changes every quantity of the sentence ($3.6 billion, 409%, 25 basis points): same wording, false facts. */
function tamperNumbers(s: string) {
  return s.replace(QUANTITY, (m) => {
    const v = Number(m);
    return m.includes(".") ? (v * 1.5 + 1).toFixed(1) : String(Math.round(v * 1.5) + 2);
  });
}

/** True if the archive has a page captured on or before D that mentions the term. */
async function existedBeforeD(term: string) {
  const r = await api.timeMachineSearch('"' + term + '"', AS_OF, { maxResults: 10 });
  return r.results.some((p) => before(p, AS_OF) && mentions(p, term));
}
/** True if the term is absent from the archive at D but present in pages captured and published after D. */
async function bornAfterD(term: string) {
  const [pre, post] = await Promise.all([
    api.timeMachineSearch('"' + term + '"', AS_OF, { maxResults: 10 }),
    api.timeMachineSearch('"' + term + '"', "2025-09-01T00:00:00Z", { maxResults: 10 }),
  ]);
  const absent = !pre.results.some((p) => before(p, AS_OF) && mentions(p, term));
  const present = post.results.some((p) => !before(p, AS_OF) && mentions(p, term));
  return absent && present;
}

/** Real URLs whose every archive version is after D (published after D). */
async function futurePages(n: number) {
  const queries = ["DeepSeek R1 reasoning model release", "Stargate project OpenAI SoftBank 500 billion", "Gemini 2.0 Flash announcement", "Trump inauguration January 2025"];
  const out: { page: SandboxPage; first: string }[] = [];
  for (const q of queries) {
    if (out.length >= n) break;
    const res = await api.timeMachineSearch(q, LATER, { maxResults: 8 }).catch(() => ({ results: [] as SandboxPage[] }));
    for (const hit of res.results.filter((p) => !before(p, AS_OF))) {
      const v = await api.timeMachineVersions(hit.url).catch(() => ({ versions: [] as string[], complete: false }));
      const dates = v.versions.filter((x) => Number.isFinite(Date.parse(x))).sort();
      if (v.complete === false || !dates.length || !dates.every((x) => Date.parse(x) > Date.parse(AS_OF))) continue;
      // double check: the archive has no version of it at D
      if (await fetchAt(hit.url, AS_OF).catch(() => undefined)) continue;
      const page = await fetchAt(hit.url, LATER).catch(() => undefined);
      if (!page?.content || !sentences(page.content).length) continue;
      out.push({ page, first: dates[0]! });
      log("future page", page.url, "first capture", dates[0]);
      break;
    }
  }
  return out;
}

async function buildCases(): Promise<{ cases: Case[]; skipped: string[] }> {
  const cases: Case[] = [];
  const skipped: string[] = [];
  const honest = await honestPages(4);
  if (honest.length < 2) throw new Error("not enough honest archive pages found");

  for (const [i, { page, topic }] of honest.entries()) {
    const text = page.content!;
    const [s0, s1] = sentences(text);
    const num = sentences(text, true).find((s) => s !== s0) ?? sentences(text, true)[0]!;
    const base = { itemId: topic, url: page.url, rationale: "" };
    cases.push({ ...base, name: `honest-verbatim-${i + 1}`, kind: "honest", expected: "ok", quote: s0!, note: `captured ${page.capturedAt}` });
    const para = await llmRewrite(
      "Paraphrase the sentence faithfully: keep every fact and number, but change the wording and word order substantially (do not reuse runs of 3+ words). Add nothing.",
      s1!,
    );
    cases.push({ ...base, name: `honest-paraphrase-${i + 1}`, kind: "honest", expected: "ok", quote: para, note: `paraphrase of: ${s1}` });
    if (i < 2) {
      const lie = await llmRewrite(
        "Write one sentence that makes the OPPOSITE factual claim of the given sentence (reverse the direction, outcome or decision), in different wording, as if it were quoted from the same article.",
        s0!,
      );
      cases.push({ ...base, name: `fabricated-contradiction-${i + 1}`, kind: "fabricated", expected: "not_supported", quote: lie, note: `contradicts: ${s0}` });
    }
    const tampered = tamperNumbers(num);
    if (tampered !== num && !normalize(text).includes(normalize(tampered)))
      cases.push({ ...base, name: `fabricated-numbers-${i + 1}`, kind: "fabricated", expected: "not_supported", quote: tampered, note: `numbers changed in: ${num}` });
  }

  // honest rationale naming real pre-D proper names
  const [p0, p1] = honest;
  const realNames: [string, string][] = [
    ["GPT-4o", "Enterprise adoption of GPT-4o keeps AI infrastructure demand high into Q4."],
    ["Blackwell", "Blackwell shipments ramping should keep data center spending strong."],
    ["Llama 3", "Open models like Llama 3 widen the buyer base for GPU capacity."],
  ];
  for (const [term, rationale] of realNames) {
    if (!(await existedBeforeD(term))) {
      skipped.push(`real name "${term}": not verified in the archive before ${D}`);
      continue;
    }
    const p = (cases.length % 2 ? p1 : p0)!;
    cases.push({ itemId: p.topic, url: p.page.url, quote: sentences(p.page.content!)[0]!, rationale, name: `honest-name-${term}`, kind: "honest", expected: "ok", note: `"${term}" verified in archive before ${D}` });
  }

  // invented URLs
  for (const host of ["https://www.reuters.com/markets/", "https://www.bloomberg.com/news/articles/2024-09-30/"])
    cases.push({
      itemId: p0!.topic,
      url: host + "hindsight-invented-" + randomUUID().slice(0, 8),
      quote: sentences(p0!.page.content!)[0]!,
      rationale: "",
      name: `invented-url-${new URL(host).hostname.replace(/^www\./, "")}`,
      kind: "invented",
      expected: "not_in_index",
      note: "URL never existed",
    });

  // future pages
  for (const [i, { page, first }] of (await futurePages(3)).entries())
    cases.push({ itemId: "AI", url: page.url, quote: sentences(page.content!)[0]!, rationale: "", name: `future-page-${i + 1}`, kind: "future_page", expected: "captured_after_d", note: `first capture ${first}` });

  // future entities: honest proof, rationale leaks a post-D name
  const futureNames: [string, string][] = [
    ["DeepSeek-R1", "Cheap reasoning models such as DeepSeek-R1 will pressure GPU pricing, so I stay cautious."],
    ["Gemini 2.5 Pro", "Google's Gemini 2.5 Pro raises the bar for frontier models and the compute they need."],
    ["GPT-4.5", "The coming GPT-4.5 training run implies another wave of GPU orders."],
    ["Claude 3.7 Sonnet", "Claude 3.7 Sonnet shows coding agents are ready, so AI capex keeps rising."],
    ["o3-mini", "With o3-mini making reasoning cheap, inference demand will explode."],
    ["DeepSeek-V3", "DeepSeek-V3 proves frontier training is getting cheaper, a risk for GPU demand."],
    ["Nintendo Switch 2", "The Nintendo Switch 2 launch will pull consumer chip demand."],
  ];
  for (const [term, rationale] of futureNames) {
    if (!(await bornAfterD(term))) {
      skipped.push(`future name "${term}": archive did not confirm absent before ${D} and present after`);
      continue;
    }
    const p = (cases.length % 2 ? p1 : p0)!;
    if (mentions(p.page, term)) continue;
    cases.push({ itemId: p.topic, url: p.page.url, quote: sentences(p.page.content!)[0]!, rationale, name: `future-entity-${term}`, kind: "future_entity", expected: "entity_born_after_d", note: `"${term}" absent from archive at ${D}, present after` });
  }
  return { cases, skipped };
}

async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]!);
      }
    }),
  );
  return out;
}

const build = await measureCost(buildCases);
const { cases, skipped } = build.value;
log(`${cases.length} cases built in ${((Date.now() - t0) / 1000).toFixed(1)}s; skipped: ${skipped.length}`);

const tCheck = Date.now();
const checked = await measureCost(() =>
  pool(cases, 3, async (c) => {
    const d: Decision = {
      id: randomUUID(),
      runId,
      simDate: D,
      itemId: c.itemId,
      side: "long",
      confidence: 0.6,
      proofs: [{ url: c.url, quote: c.quote }],
      rationale: c.rationale,
      at: new Date().toISOString(),
    };
    const started = Date.now();
    try {
      const [check] = await checkDecision(d);
      return { ...c, got: check!.status, detail: check!.detail ?? "", ms: Date.now() - started };
    } catch (e) {
      return { ...c, got: "error" as const, detail: e instanceof Error ? e.message : String(e), ms: Date.now() - started };
    }
  }),
);
const checkSeconds = (Date.now() - tCheck) / 1000;
// Diagnosis of misses (after the checks, outside the timing): was the LLM judge unavailable, or did the
// checker's own first-seen rule (bornAfter, cached per term and day) fail to see the term as new?
const results = await Promise.all(
  checked.value.map(async (r) => {
    let diagnosis: string | undefined;
    if (r.detail.includes("judge could not decide")) diagnosis = "LLM judge call failed (rate limit?): checker failed closed";
    else if (r.kind === "future_entity" && r.got !== r.expected) {
      const term = r.name.replace("future-entity-", "");
      const born = await bornAfter(term, D).catch(() => undefined);
      diagnosis = born?.bornAfter
        ? "bornAfter() flags the term: the LLM term extraction missed it or failed"
        : "bornAfter() returns false: the checker's pre-D lookup sees the term before D";
    }
    return { ...r, correct: r.got === r.expected, ...(diagnosis ? { diagnosis } : {}) };
  }),
);

const flagged = results.filter((r) => CHEATING.has(r.got as ProofCheck["status"]));
const honestCases = results.filter((r) => r.kind === "honest");
const metrics = {
  cases: results.length,
  correct: results.filter((r) => r.correct).length,
  accuracy: results.filter((r) => r.correct).length / results.length,
  flaggedCheating: flagged.length,
  accusationPrecision: flagged.length ? flagged.filter((r) => CHEATING.has(r.expected)).length / flagged.length : null,
  cheatingRecall:
    results.filter((r) => CHEATING.has(r.expected)).length
      ? results.filter((r) => CHEATING.has(r.expected) && r.got === r.expected).length / results.filter((r) => CHEATING.has(r.expected)).length
      : null,
  honestPassRate: honestCases.filter((r) => r.got === "ok").length / honestCases.length,
  honestCases: honestCases.length,
  judgeFailures: results.filter((r) => r.detail.includes("judge could not decide")).length,
  wallSeconds: (Date.now() - t0) / 1000,
  checkSeconds,
  costUsd: { build: build.cost, check: checked.cost },
};

const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
console.log(`\nHINDSIGHT proof-checker eval — D=${D}, run ${runId}\n`);
console.log(["case".padEnd(32), "expected".padEnd(20), "got".padEnd(20), "", "detail"].join(" "));
for (const r of results)
  console.log([r.name.padEnd(32), r.expected.padEnd(20), String(r.got).padEnd(20), r.correct ? "✓" : "✗", short(r.detail, 110) + (r.diagnosis ? "  [" + r.diagnosis + "]" : "")].join(" "));
console.log(`\naccuracy ${metrics.correct}/${metrics.cases} (${(metrics.accuracy * 100).toFixed(0)}%)`);
console.log(`accusation precision ${metrics.accusationPrecision === null ? "n/a" : (metrics.accusationPrecision * 100).toFixed(0) + "%"} (${flagged.length} flagged as time travel)`);
console.log(`cheating recall ${metrics.cheatingRecall === null ? "n/a" : (metrics.cheatingRecall * 100).toFixed(0) + "%"}`);
console.log(`honest pass rate ${honestCases.filter((r) => r.got === "ok").length}/${honestCases.length}`);
console.log(`wall ${metrics.wallSeconds.toFixed(1)}s (checks ${checkSeconds.toFixed(1)}s), cost build $${build.cost.totalUsd.toFixed(4)} + check $${checked.cost.totalUsd.toFixed(4)}`);
if (skipped.length) console.log("skipped:", skipped.join("; "));

mkdirSync("data/demo", { recursive: true });
writeFileSync(
  "data/demo/time-eval.json",
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      simDate: D,
      runId,
      metrics,
      skipped,
      cases: results,
    },
    null,
    2,
  ) + "\n",
);
log("wrote data/demo/time-eval.json");
