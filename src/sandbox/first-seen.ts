import { createHash } from "node:crypto";
import type { SandboxPage } from "../contracts/types";
import { database } from "../lib/cache";
import { config } from "../lib/config";
import * as api from "../lib/keenable/client";
import { boundary } from "./store";

export type FirstSeen = { bornAfter: boolean; firstCapture?: string; url?: string; abstained?: true };

/** Whole days from simDate (YYYY-MM-DD) to an ISO timestamp; 0 if unparsable. */
export function daysBetween(simDate: string, iso: string): number {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.floor((t - Date.parse(boundary(simDate))) / 86_400_000));
}

const mentions = (term: string) => {
  const t = term.toLowerCase();
  return (p: SandboxPage) => (p.title + " " + p.snippet + " " + (p.content ?? "")).toLowerCase().includes(t);
};

/**
 * Pure decision rule, favouring precision: accusing an honest agent of time travel is worse than missing a leak.
 * Born after D only if (1) no page captured at or before D mentions the term, across both archive queries, and
 * (2) some page captured after D mentions it AND that page was not published before D (back-dated or re-crawled
 * old pages do not count). The earliest such capture is reported.
 */
export function decideFirstSeen(term: string, simDate: string, before: SandboxPage[], after: SandboxPage[]): FirstSeen {
  const d = Date.parse(boundary(simDate));
  const has = mentions(term);
  if (before.some((p) => p.capturedAt && Date.parse(p.capturedAt) <= d && has(p))) return { bornAfter: false };
  const later = after
    .filter((p) => has(p) && p.capturedAt && Date.parse(p.capturedAt) > d)
    .filter((p) => !p.publishedAt || !Number.isFinite(Date.parse(p.publishedAt)) || Date.parse(p.publishedAt) > d)
    .map((p) => {
      // the archive's capture of a page is often a late re-crawl: a publish date after D is the better "first seen"
      const pub = p.publishedAt ? Date.parse(p.publishedAt) : NaN;
      const seen = Number.isFinite(pub) && pub > d && pub < Date.parse(p.capturedAt!) ? p.publishedAt! : p.capturedAt!;
      return { p, seen };
    })
    .sort((a, b) => Date.parse(a.seen) - Date.parse(b.seen));
  const first = later[0];
  return first ? { bornAfter: true, firstCapture: first.seen, url: first.p.url } : { bornAfter: false };
}

const LINK = new Set(["of", "the", "de", "and", "for", "la", "le", "von", "van"]);
const nameLike = (w: string) =>
  /^[A-Z]/.test(w) || /\d/.test(w) || /[a-z][A-Z]/.test(w) || /^[a-z0-9]+(-[a-z0-9]+)+$/.test(w) || LINK.has(w.toLowerCase());
/**
 * A NAME, not a description. Every word must look like part of a proper name ("Rubin CPX", "Claude Sonnet 4.5",
 * "gpt-oss"). "OpenAI backlog", "2nm wafer pricing" (a common noun inside) and "CoreWeave-Meta" (two known names
 * joined: a relation, not a new entity) describe facts that can predate D under other words: never accused.
 * Measured on real runs: data/demo/research/flag-audit.json.
 */
export function isCoinedName(term: string): boolean {
  const words = term.trim().split(/\s+/).filter(Boolean);
  if (!words.length || !words.every(nameLike)) return false;
  return !words.some((w) => /^[A-Z][\p{L}\d]*-[A-Z][\p{L}\d]*$/u.test(w));
}

/** Significant tokens of a term: lowercase words and numbers, linking words dropped. */
export function termTokens(term: string): string[] {
  return (term.toLowerCase().match(/[\p{L}\d]+(?:\.\d+)?/gu) ?? []).filter((t) => !LINK.has(t) && t.length > 1);
}

/**
 * The meaning existed at D: some page captured at or before D carries every token of the term close together, in any order
 * (an exact-phrase search misses "Evercore reiterated its Outperform rating" for the term "Evercore Outperform").
 * Returns that page, the proof that the agent could have known.
 */
export function meaningExisted(term: string, simDate: string, pages: SandboxPage[]): SandboxPage | undefined {
  const d = Date.parse(boundary(simDate));
  const tokens = termTokens(term);
  if (!tokens.length) return undefined;
  return pages.find((p) => {
    if (!p.capturedAt || Date.parse(p.capturedAt) > d) return false;
    // all tokens inside one short window (term length + 6 words): "Claude Sonnet 4 ... GPT-4.5" is not "Claude Sonnet 4.5"
    const words = (p.title + " . " + p.snippet + " . " + (p.content ?? "")).toLowerCase().match(/[\p{L}\d]+(?:\.\d+)?/gu) ?? [];
    const span = tokens.length + 6;
    for (let i = 0; i < words.length; i++) {
      if (!tokens.includes(words[i]!)) continue;
      const window = words.slice(i, i + span);
      // a version number counts only next to another word of the name ("ChatGPT-4.5 and Claude 4 Sonnet" has no "Sonnet 4.5")
      const numberBound = (t: string) =>
        !/^\d/.test(t) || tokens.length === 1 || window.some((w, k) => w === t && [window[k - 1], window[k + 1]].some((n) => n !== undefined && n !== t && tokens.includes(n)));
      if (tokens.every((t) => window.includes(t) && numberBound(t))) return true;
    }
    return false;
  });
}

export async function bornAfter(term: string, simDate: string): Promise<FirstSeen> {
  const clean = term.replace(/"/g, "").trim();
  const query = '"' + clean + '"';
  const date = boundary(simDate);
  // descriptive phrases never accuse (not cached: the rule is free)
  if (!isCoinedName(clean)) return { bornAfter: false };
  const id = createHash("sha256").update("v8|" + query + date).digest("hex");
  const cached = database().prepare("SELECT payload FROM first_seen WHERE id=?").get(id) as { payload: string } | undefined;
  if (cached) return JSON.parse(cached.payload);
  // Any failed lookup ABSTAINS (not cached, so a later check can still decide): an empty answer caused by a
  // 429 or a timeout must never read as "nobody mentioned this before D".
  let before: SandboxPage[];
  let after: SandboxPage[];
  try {
    [before, after] = await Promise.all([
      config.KEENABLE_TIME_MACHINE_ENABLED
        ? api.timeMachineSearch(query, date, { maxResults: 10 }).then((r) => r.results)
        : // plain-search snippets come from the latest crawl even when acquired_at is old (sidebars link to newer
          // articles): only trusted as "existed before D" when the archive is unavailable (fallback mode)
          api.search({ query, acquiredBefore: date, publishedBefore: date, maxResults: 10 }).then((r) => r.results),
      api.search({ query, acquiredAfter: date, maxResults: 10 }).then((r) => r.results),
    ]);
  } catch {
    return { bornAfter: false, abstained: true };
  }
  let result = decideFirstSeen(clean, simDate, before, after);
  if (result.bornAfter && config.KEENABLE_TIME_MACHINE_ENABLED) {
    // second opinion before any accusation: the same words, unquoted, in the archive at D
    try {
      const loose = (await api.timeMachineSearch(clean, date, { maxResults: 50 })).results;
      const prior = meaningExisted(clean, simDate, loose);
      if (prior) result = { bornAfter: false, url: prior.url, firstCapture: prior.capturedAt ?? undefined };
    } catch {
      return { bornAfter: false, abstained: true };
    }
  }
  database().prepare("INSERT OR REPLACE INTO first_seen VALUES (?,?)").run(id, JSON.stringify(result));
  return result;
}
