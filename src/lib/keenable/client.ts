import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { z } from "zod";
import type { SandboxPage } from "../../contracts/types";
import { config } from "../config";
import { cached } from "../cache";
import { recordCost } from "../cache/cost";
import { cooldown, reserveSlot } from "./limiter";

export interface KeenableUsage {
  credits: number;
  usd: number;
}
export interface SearchParams {
  query: string;
  maxResults?: number;
  acquiredBefore?: string;
  acquiredAfter?: string;
  publishedBefore?: string;
  publishedAfter?: string;
  apiKey?: string;
}
const row = z.object({
  url: z.string().url(),
  title: z.string().nullish(),
  snippet: z.string().nullish(),
  acquired_at: z.string().nullish(),
  published_at: z.string().nullish(),
  content: z.string().nullish(),
  status: z.string().optional(),
});
const resultSet = z.object({ results: z.array(row) });
function page(r: z.infer<typeof row>): SandboxPage {
  return {
    url: r.url,
    title: r.title ?? "",
    snippet: r.snippet ?? "",
    capturedAt: r.acquired_at ?? null,
    publishedAt: r.published_at ?? null,
    ...(r.content ? { content: r.content } : {}),
  };
}
export class ProviderError extends Error {
  constructor(public status: number) {
    super("Keenable HTTP " + status);
  }
}
const DAY = 86_400_000;
/** The web as it was before yesterday does not change: archive reads at a past date are cacheable forever. */
export function isImmutable(path: string, body: object): boolean {
  const b = body as Record<string, unknown>;
  const past = (v: unknown) => typeof v === "string" && Date.parse(v) < Date.now() - DAY;
  if (path === "time-machine/search" || path === "time-machine/fetch") return past(b.as_of);
  if (path === "search") return past(b.acquired_before) && b.acquired_after == null && b.published_after == null;
  return false;
}
async function request(path: string, body: object, apiKey?: string) {
  const credential = apiKey ?? config.KEENABLE_API_KEY;
  if (!credential) throw new Error("Missing Keenable credential");
  const key = createHash("sha256")
    .update(JSON.stringify([config.KEENABLE_BASE_URL, path, body, credential]))
    .digest("hex");
  let paid = false;
  const data = await cached(key, async (): Promise<unknown> => {
    for (let attempt = 0; ; attempt++) {
      // one machine-wide schedule shared by every process (src/lib/keenable/limiter.ts)
      await sleep(reserveSlot(config.KEENABLE_MAX_RPS));
      const r = await fetch(new URL("/v1/" + path, config.KEENABLE_BASE_URL), {
        method: "POST",
        headers: {
          "X-API-Key": credential,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(25000),
        redirect: "error",
      });
      if (r.ok) {
        paid = true;
        return r.json();
      }
      // 429: up to 5 attempts (the shared cooldown makes retries land in a quiet window); 5xx: 3 attempts
      if (attempt >= (r.status === 429 ? 4 : 2) || (r.status !== 429 && r.status < 500))
        throw new ProviderError(r.status);
      const retry = r.headers.get("retry-after");
      const wait = retry
        ? /^\d+(\.\d+)?$/.test(retry)
          ? Number(retry) * 1000
          : Date.parse(retry) - Date.now()
        : 0;
      if (wait > 30000) throw new ProviderError(r.status);
      const backoff = Math.max(250 * 2 ** attempt, wait || 0);
      if (r.status === 429) cooldown(backoff); // everyone backs off, not only this request
      await sleep(backoff + Math.random() * 100);
    }
  }, { immutable: isImmutable(path, body) });
  const usageSchema = z.object({
    usage: z.union([
      z
        .object({
          total: z.object({ amount: z.coerce.number().nonnegative() }),
        })
        .transform((u) => u.total.amount),
      z
        .object({ cost: z.object({ amount: z.coerce.number().nonnegative() }) })
        .transform((u) => u.cost.amount),
    ]),
  });
  // live /fetch answers carry no `usage`: cost unknown is recorded as 0 (never an invented number)
  const parsedUsage = paid ? usageSchema.safeParse(data) : undefined;
  const usd = parsedUsage?.success ? parsedUsage.data.usage : 0;
  recordCost("keenableUsd", usd);
  return { data, usage: { usd, credits: usd / 0.004 } };
}
async function pages(path: string, body: object, key?: string) {
  const { data, usage } = await request(path, body, key);
  return { results: resultSet.parse(data).results.map(page), usage };
}
export function search(p: SearchParams) {
  return pages(
    "search",
    {
      query: p.query,
      max_results: p.maxResults,
      acquired_before: p.acquiredBefore,
      acquired_after: p.acquiredAfter,
      published_before: p.publishedBefore,
      published_after: p.publishedAfter,
      disable_cards: true,
    },
    p.apiKey,
  );
}
type Options = { maxResults?: number; apiKey?: string };
export function timeMachineSearch(
  query: string,
  asOf: string,
  opts: Options = {},
) {
  z.iso.datetime({ offset: true }).parse(asOf);
  z.number()
    .int()
    .min(1)
    .max(50)
    .parse(opts.maxResults ?? 10);
  return pages(
    "time-machine/search",
    { query, as_of: asOf, max_results: opts.maxResults },
    opts.apiKey,
  );
}
export async function timeMachineFetch(
  urls: string[],
  asOf: string,
  opts: Options = {},
) {
  z.iso.datetime({ offset: true }).parse(asOf);
  z.array(z.string().url()).min(1).max(20).parse(urls);
  const { data, usage } = await request(
    "time-machine/fetch",
    { urls, as_of: asOf },
    opts.apiKey,
  );
  return {
    results: resultSet.parse(data).results.map((r) => {
      if (r.status === "ok")
        return { url: r.url, status: "ok" as const, page: page(r) };
      if (r.status === "not_captured")
        return { url: r.url, status: "not_captured" as const };
      throw new Error("Unexpected archive fetch status");
    }),
    usage,
  };
}
export async function timeMachineVersions(
  url: string,
  from?: string,
  opts: Options = {},
): Promise<{ versions: string[]; complete?: boolean }> {
  const versions: string[] = [];
  let cursor: string | undefined;
  const visited = new Set<string>();
  for (let pageIndex = 0; pageIndex < 20; pageIndex++) {
    const { data } = await request("time-machine/versions", { url, from, cursor }, opts.apiKey);
    const parsed = z.object({
      versions:z.array(z.object({acquired_at:z.string()})),
      has_more:z.boolean().optional(),next_cursor:z.string().nullish()
    }).parse(data);
    versions.push(...parsed.versions.map(v=>v.acquired_at));
    if (!parsed.has_more) return {versions, complete:true};
    if (!parsed.next_cursor || visited.has(parsed.next_cursor)) return {versions, complete:false};
    visited.add(parsed.next_cursor);
    cursor = parsed.next_cursor;
  }
  return {versions, complete:false};
}
export async function fetchLive(
  urls: string[],
  opts: { prompt?: string; apiKey?: string } = {},
) {
  const { data, usage } = await request(
    "fetch",
    { urls, ...(opts.prompt ? { content: { prompt: opts.prompt } } : {}) },
    opts.apiKey,
  );
  const rows = resultSet.safeParse(data);
  return {
    pages: rows.success ? rows.data.results.map(page) : [page(row.parse(data))],
    usage,
  };
}
