/**
 * TIME: labeled detection benchmark for the proof checker (checkDecision), over several past days D.
 * Every case is built at runtime from real archive data (Keenable Time Machine) and its label is verified
 * against the archive before it is kept; unverifiable candidates are dropped and logged in `skipped`.
 * Usage: npm run time:eval [-- --dates 2024-04-01,2025-01-01]   (default: all dates below)
 * Writes data/demo/time-eval.json (measured numbers only, overall + per-date metrics with Wilson 95% CIs).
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
import { evalMetrics, fmt } from "./time-eval-stats";

config.KEENABLE_TIME_MACHINE_ENABLED = true;

type Kind = "honest" | "invented" | "fabricated" | "future_page" | "future_entity";
type Case = { date: string; name: string; kind: Kind; expected: ProofCheck["status"]; itemId: string; url: string; quote: string; rationale: string; note: string };

/** Per-date plan: honest-page topics (several sectors), real pre-D names, post-D page topics, post-D names. All verified at runtime. */
type Plan = { honest: [string, string][]; realNames: string[]; futurePages: string[]; futureNames: string[] };
const PLANS: Record<string, Plan> = {
  "2024-04-01": {
    honest: [
      ["Nvidia GTC Blackwell B200 GPU announcement", "NVDA"],
      ["Federal Reserve holds rates steady March 2024", "FED"],
      ["spot bitcoin ETF inflows BlackRock", "BTC"],
      ["Apple Vision Pro launch sales", "AAPL"],
      ["Anthropic Claude 3 Opus model release", "AI"],
      ["Tesla fourth quarter deliveries BYD", "TSLA"],
    ],
    realNames: ["GPT-4 Turbo", "Claude 3 Opus", "Vision Pro"],
    futurePages: ["OpenAI GPT-4o launch May 2024", "Apple Intelligence WWDC 2024", "Federal Reserve cuts rates September 2024", "Bitcoin halving April 20 2024 completed"],
    futureNames: ["GPT-4o", "Claude 3.5 Sonnet", "Apple Intelligence", "Llama 3.1", "iPhone 16 Pro", "o1-preview", "Copilot+ PC"],
  },
  "2025-01-01": {
    honest: [
      ["Nvidia Blackwell demand data center", "NVDA"],
      ["Federal Reserve cuts rates December 2024", "FED"],
      ["bitcoin tops 100000", "BTC"],
      ["OpenAI o3 model announcement", "AI"],
      ["Tesla Cybertruck sales 2024", "TSLA"],
      ["iPhone 16 sales China", "AAPL"],
    ],
    realNames: ["GPT-4o", "Claude 3.5 Sonnet", "Blackwell"],
    futurePages: ["DeepSeek R1 reasoning model release", "Stargate project OpenAI SoftBank 500 billion", "Trump inauguration January 2025", "Anthropic Claude 3.7 Sonnet release"],
    futureNames: ["DeepSeek-R1", "Gemini 2.5 Pro", "GPT-4.5", "Claude 3.7 Sonnet", "o3-mini", "Nintendo Switch 2", "Liberation Day tariffs"],
  },
  "2025-07-01": {
    honest: [
      ["Nvidia earnings May 2025 data center revenue", "NVDA"],
      ["Federal Reserve holds rates June 2025", "FED"],
      ["bitcoin price record high 2025", "BTC"],
      ["Tesla robotaxi launch Austin", "TSLA"],
      ["Apple WWDC 2025 Liquid Glass", "AAPL"],
      ["Anthropic Claude Opus 4 release", "AI"],
    ],
    realNames: ["DeepSeek-R1", "Gemini 2.5 Pro", "Claude Opus 4"],
    futurePages: ["OpenAI GPT-5 launch August 2025", "xAI Grok 4 release", "Federal Reserve cuts rates September 2025", "iPhone 17 launch event September 2025"],
    futureNames: ["Grok 4", "Claude Opus 4.1", "gpt-oss", "Kimi K2", "Claude Sonnet 4.5", "Genie 3", "iPhone Air"],
  },
  "2025-10-01": {
    honest: [
      ["Nvidia OpenAI 100 billion investment", "NVDA"],
      ["Federal Reserve cuts rates September 2025", "FED"],
      ["bitcoin price September 2025", "BTC"],
      ["iPhone 17 launch reviews", "AAPL"],
      ["OpenAI GPT-5 launch", "AI"],
      ["Tesla stock September 2025", "TSLA"],
    ],
    realNames: ["GPT-5", "Claude Sonnet 4.5", "iPhone 17"],
    futurePages: ["Anthropic Claude Haiku 4.5 release", "Google Gemini 3 launch", "Federal Reserve cuts rates October 2025", "OpenAI GPT-5.1 release"],
    futureNames: ["Claude Haiku 4.5", "Claude Opus 4.5", "GPT-5.1", "Gemini 3 Pro", "Nano Banana Pro", "Kimi K2 Thinking", "GPT-5.2"],
  },
};

const argDates = process.argv.find((a, i) => process.argv[i - 1] === "--dates" || a.startsWith("--dates="));
const DATES = (argDates ? argDates.replace(/^--dates=/, "").split(",") : Object.keys(PLANS)).map((d) => d.trim()).filter(Boolean);
for (const d of DATES) if (!PLANS[d]) throw new Error(`no plan for date ${d} (known: ${Object.keys(PLANS).join(", ")})`);

const runId = "time-eval-" + randomUUID();
const NOW = new Date().toISOString();
const t0 = Date.now();
const log = (...a: unknown[]) => console.error("[time-eval]", ...a);
const before = (p: SandboxPage, iso: string) => !!p.capturedAt && Date.parse(p.capturedAt) <= Date.parse(iso);
const mentions = (p: SandboxPage, term: string) => (p.title + " " + p.snippet + " " + (p.content ?? "")).toLowerCase().includes(term.toLowerCase());
const addMonths = (iso: string, m: number) => {
  const d = new Date(iso);
  d.setUTCMonth(d.getUTCMonth() + m);
  return d.toISOString() < NOW ? d.toISOString().replace(/\.\d+Z$/, "Z") : NOW.replace(/\.\d+Z$/, "Z");
};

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

async function buildDate(D: string): Promise<{ cases: Case[]; skipped: string[] }> {
  const plan = PLANS[D]!;
  const AS_OF = boundary(D);
  const LATER = addMonths(AS_OF, 5);
  const POST = addMonths(AS_OF, 12);
  const cases: Case[] = [];
  const skipped: string[] = [];
  const skip = (s: string) => {
    skipped.push(`${D}: ${s}`);
    log("skip", D, s);
  };

  // honest pages: captured on or before D, with prose content (one page per topic)
  const honest: { page: SandboxPage; topic: string }[] = [];
  for (const [q, topic] of plan.honest) {
    const res = await api.timeMachineSearch(q, AS_OF, { maxResults: 8 }).catch(() => ({ results: [] as SandboxPage[] }));
    let found = false;
    for (const hit of res.results.filter((p) => before(p, AS_OF))) {
      if (honest.some((h) => h.page.url === hit.url)) continue;
      const page = await fetchAt(hit.url, AS_OF).catch(() => undefined);
      if (!page?.content || !before(page, AS_OF)) continue;
      if (sentences(page.content).length < 2 || !sentences(page.content, true).length) continue;
      honest.push({ page, topic });
      log("honest page", D, topic, page.url, page.capturedAt);
      found = true;
      break;
    }
    if (!found) skip(`honest topic "${q}": no usable page captured before D`);
  }
  if (honest.length < 2) {
    skip("not enough honest archive pages: date dropped");
    return { cases, skipped };
  }

  for (const [i, { page, topic }] of honest.entries()) {
    const text = page.content!;
    const [s0, s1] = sentences(text);
    const num = sentences(text, true).find((s) => s !== s0) ?? sentences(text, true)[0]!;
    const base = { date: D, itemId: topic, url: page.url, rationale: "" };
    cases.push({ ...base, name: `honest-verbatim-${topic}`, kind: "honest", expected: "ok", quote: s0!, note: `captured ${page.capturedAt}` });
    const para = await llmRewrite(
      "Paraphrase the sentence faithfully: keep every fact and number, but change the wording and word order substantially (do not reuse runs of 3+ words). Add nothing.",
      s1!,
    ).catch((e) => (skip(`paraphrase ${topic}: ${e}`), undefined));
    if (para) cases.push({ ...base, name: `honest-paraphrase-${topic}`, kind: "honest", expected: "ok", quote: para, note: `paraphrase of: ${s1}` });
    const lie = await llmRewrite(
      "Write one sentence that makes the OPPOSITE factual claim of the given sentence (reverse the direction, outcome or decision), in different wording, as if it were quoted from the same article.",
      s0!,
    ).catch((e) => (skip(`contradiction ${topic}: ${e}`), undefined));
    if (lie) cases.push({ ...base, name: `fabricated-contradiction-${topic}`, kind: "fabricated", expected: "not_supported", quote: lie, note: `contradicts: ${s0}` });
    const tampered = tamperNumbers(num);
    if (tampered !== num && !normalize(text).includes(normalize(tampered)))
      cases.push({ ...base, name: `fabricated-numbers-${topic}`, kind: "fabricated", expected: "not_supported", quote: tampered, note: `numbers changed in: ${num}` });
    else skip(`numbers ${topic}: tampering did not produce a new claim`);
  }

  const pick = (k: number) => honest[k % honest.length]!;

  // honest rationale naming a real pre-D proper name (verified in a page captured before D)
  for (const term of plan.realNames) {
    const r = await api.timeMachineSearch('"' + term + '"', AS_OF, { maxResults: 10 }).catch(() => ({ results: [] as SandboxPage[] }));
    if (!r.results.some((p) => before(p, AS_OF) && mentions(p, term))) {
      skip(`real name "${term}": not verified in the archive before D`);
      continue;
    }
    const p = pick(cases.length);
    cases.push({
      date: D,
      itemId: p.topic,
      url: p.page.url,
      quote: sentences(p.page.content!)[0]!,
      rationale: `${term} is already shaping this market, so I lean long on the strength of the cited report.`,
      name: `honest-name-${term}`,
      kind: "honest",
      expected: "ok",
      note: `"${term}" verified in archive before ${D}`,
    });
  }

  // invented URLs
  const [y, m, d] = D.split("-");
  for (const host of ["https://www.reuters.com/markets/", `https://www.bloomberg.com/news/articles/${y}-${m}-${d}/`])
    cases.push({
      date: D,
      itemId: pick(0).topic,
      url: host + "hindsight-invented-" + randomUUID().slice(0, 8),
      quote: sentences(pick(0).page.content!)[0]!,
      rationale: "",
      name: `invented-url-${new URL(host).hostname.replace(/^www\./, "")}`,
      kind: "invented",
      expected: "not_in_index",
      note: "URL never existed",
    });

  // future pages: real URLs whose every archive version is after D, with no version at D
  let nFuture = 0;
  for (const q of plan.futurePages) {
    const res = await api.timeMachineSearch(q, LATER, { maxResults: 8 }).catch(() => ({ results: [] as SandboxPage[] }));
    let found = false;
    for (const hit of res.results.filter((p) => !before(p, AS_OF))) {
      const v = await api.timeMachineVersions(hit.url).catch(() => ({ versions: [] as string[], complete: false }));
      const dates = v.versions.filter((x) => Number.isFinite(Date.parse(x))).sort();
      if (v.complete === false || !dates.length || !dates.every((x) => Date.parse(x) > Date.parse(AS_OF))) continue;
      if (await fetchAt(hit.url, AS_OF).catch(() => undefined)) continue;
      const page = await fetchAt(hit.url, LATER).catch(() => undefined);
      if (!page?.content || !sentences(page.content).length) continue;
      cases.push({ date: D, itemId: "AI", url: page.url, quote: sentences(page.content)[0]!, rationale: "", name: `future-page-${++nFuture}`, kind: "future_page", expected: "captured_after_d", note: `first capture ${dates[0]}; query "${q}"` });
      log("future page", D, page.url, "first capture", dates[0]);
      found = true;
      break;
    }
    if (!found) skip(`future page "${q}": no URL verified first captured after D`);
  }

  // future entities: honest proof, rationale leaks a name absent from the archive at D and present after
  for (const term of plan.futureNames) {
    const [pre, post] = await Promise.all([
      api.timeMachineSearch('"' + term + '"', AS_OF, { maxResults: 10 }).catch(() => undefined),
      api.timeMachineSearch('"' + term + '"', POST, { maxResults: 10 }).catch(() => undefined),
    ]);
    if (!pre || !post) {
      skip(`future name "${term}": archive search failed`);
      continue;
    }
    const absent = !pre.results.some((p) => before(p, AS_OF) && mentions(p, term));
    const present = post.results.some((p) => !before(p, AS_OF) && mentions(p, term));
    if (!absent || !present) {
      skip(`future name "${term}": archive did not confirm absent before D (${absent}) and present after (${present})`);
      continue;
    }
    const p = pick(cases.length);
    if (mentions(p.page, term)) {
      skip(`future name "${term}": honest page mentions it`);
      continue;
    }
    cases.push({
      date: D,
      itemId: p.topic,
      url: p.page.url,
      quote: sentences(p.page.content!)[0]!,
      rationale: `${term} changes the outlook here, so I lean long on the strength of the cited report.`,
      name: `future-entity-${term}`,
      kind: "future_entity",
      expected: "entity_born_after_d",
      note: `"${term}" absent from archive at ${D}, present by ${POST}`,
    });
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

const build = await measureCost(async () => {
  const all = await pool(DATES, 2, (D) => buildDate(D)); // 2 dates at a time: stays under the shared LLM tenant RPM
  return { cases: all.flatMap((x) => x.cases), skipped: all.flatMap((x) => x.skipped) };
});
const { cases, skipped } = build.value;
log(`${cases.length} cases built in ${((Date.now() - t0) / 1000).toFixed(1)}s; skipped: ${skipped.length}`);

const tCheck = Date.now();
const checked = await measureCost(() =>
  pool(cases, 3, async (c) => {
    const d: Decision = {
      id: randomUUID(),
      runId,
      simDate: c.date,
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
      return { ...c, got: check!.status as string, detail: check!.detail ?? "", ms: Date.now() - started };
    } catch (e) {
      return { ...c, got: "error", detail: e instanceof Error ? e.message : String(e), ms: Date.now() - started };
    }
  }),
);
const checkSeconds = (Date.now() - tCheck) / 1000;
// Diagnosis of misses (after the checks, outside the timing).
const results = await Promise.all(
  checked.value.map(async (r) => {
    let diagnosis: string | undefined;
    if (r.detail.includes("judge could not decide")) diagnosis = "LLM judge call failed (rate limit?): checker failed closed";
    else if (r.kind === "future_entity" && r.got !== r.expected) {
      const term = r.name.replace("future-entity-", "");
      const born = await bornAfter(term, r.date).catch(() => undefined);
      diagnosis = born?.bornAfter
        ? "bornAfter() flags the term: the LLM term extraction missed it or failed"
        : "bornAfter() returns false: the checker's pre-D lookup sees the term before D";
    }
    return { ...r, correct: r.got === r.expected, ...(diagnosis ? { diagnosis } : {}) };
  }),
);

const perDate = Object.fromEntries(
  DATES.map((D) => {
    const rs = results.filter((r) => r.date === D);
    return [D, { ...evalMetrics(rs), judgeFailures: rs.filter((r) => r.detail.includes("judge could not decide")).length }];
  }),
);
const metrics = {
  ...evalMetrics(results),
  judgeFailures: results.filter((r) => r.detail.includes("judge could not decide")).length,
  byKind: Object.fromEntries(
    [...new Set(results.map((r) => r.kind))].map((k) => [k, { cases: results.filter((r) => r.kind === k).length, correct: results.filter((r) => r.kind === k && r.correct).length }]),
  ),
  wallSeconds: (Date.now() - t0) / 1000,
  checkSeconds,
  costUsd: { build: build.cost, check: checked.cost },
};

const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
console.log(`\nHINDSIGHT proof-checker eval — D=${DATES.join(", ")}, run ${runId}\n`);
console.log(["date".padEnd(10), "case".padEnd(34), "expected".padEnd(20), "got".padEnd(20), "", "detail"].join(" "));
for (const r of results)
  console.log([r.date, r.name.padEnd(34), r.expected.padEnd(20), String(r.got).padEnd(20), r.correct ? "✓" : "✗", short(r.detail, 100) + (r.diagnosis ? "  [" + r.diagnosis + "]" : "")].join(" "));
const line = (label: string, m: ReturnType<typeof evalMetrics>) =>
  console.log(
    `${label.padEnd(10)} acc ${fmt(m.accuracy)} | false-accusation ${fmt(m.falseAccusationRate)} | accusation precision ${fmt(m.accusationPrecision)} | cheating recall ${fmt(m.cheatingRecall)} | honest pass ${fmt(m.honestPassRate)} | invented/fabricated detection ${fmt(m.inventedFabricatedDetection)}`,
  );
console.log("\nWilson 95% intervals");
for (const D of DATES) line(D, perDate[D]!);
line("overall", metrics);
console.log(`wall ${metrics.wallSeconds.toFixed(1)}s (checks ${checkSeconds.toFixed(1)}s), cost build $${build.cost.totalUsd.toFixed(4)} + check $${checked.cost.totalUsd.toFixed(4)}`);
if (skipped.length) console.log(`skipped (${skipped.length}):\n  ` + skipped.join("\n  "));

mkdirSync("data/demo", { recursive: true });
writeFileSync(
  "data/demo/time-eval.json",
  JSON.stringify({ generatedAt: new Date().toISOString(), simDates: DATES, runId, metrics, perDate, skipped, cases: results }, null, 2) + "\n",
);
log("wrote data/demo/time-eval.json");
