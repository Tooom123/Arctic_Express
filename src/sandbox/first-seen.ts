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

export async function bornAfter(term: string, simDate: string): Promise<FirstSeen> {
  const clean = term.replace(/"/g, "").trim();
  const query = '"' + clean + '"';
  const date = boundary(simDate);
  const id = createHash("sha256").update("v4|" + query + date).digest("hex");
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
  const result = decideFirstSeen(clean, simDate, before, after);
  database().prepare("INSERT OR REPLACE INTO first_seen VALUES (?,?)").run(id, JSON.stringify(result));
  return result;
}
