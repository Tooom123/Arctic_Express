/**
 * Loader of the trend-sources ground truth (owner: track HARNESS). Merges the core set
 * (data/benchmarks/trend-sources/{trends.json,places.json}) with every shard
 * (data/benchmarks/trend-sources/shards/<owner>-<batch>/{trends.json,places.json}, same schema) and the agent-found
 * additions. A trend id present twice is rejected (error naming both files). Schema: docs/BENCHMARK-SOURCES.md.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { Place } from "./sources";

export const trendSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  article: z.string().optional(),
  domain: z.string(),
  outcome: z.enum(["exploded", "faded"]),
  mainstreamDate: z.string().nullable(),
  referenceDate: z.string(),
}).passthrough();
export const placeSchema = z.object({
  trendId: z.string(),
  url: z.string().url(),
  domain: z.string(),
  type: z.string(),
  capturedAt: z.string(),
  leadDays: z.number(),
}).passthrough();
export type TrendRow = z.infer<typeof trendSchema>;

export function loadTrendSources(root = join(process.cwd(), "data/benchmarks/trend-sources")): { trends: TrendRow[]; places: Place[]; sources: string[] } {
  const dirs = [root, ...(existsSync(join(root, "shards")) ? readdirSync(join(root, "shards"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => join(root, "shards", d.name)) : [])];
  const trends: TrendRow[] = [];
  const places: Place[] = [];
  const owner = new Map<string, string>();
  const sources: string[] = [];
  for (const dir of dirs) {
    const tf = join(dir, "trends.json");
    const pf = join(dir, "places.json");
    if (!existsSync(tf) || !existsSync(pf)) continue;
    const raw = JSON.parse(readFileSync(tf, "utf8")) as { trends: unknown[] } | unknown[];
    const ts = z.array(trendSchema).parse(Array.isArray(raw) ? raw : raw.trends);
    for (const t of ts) {
      if (owner.has(t.id)) throw new Error(`duplicate trend id "${t.id}" in ${tf} (already in ${owner.get(t.id)})`);
      owner.set(t.id, tf);
      trends.push(t);
    }
    const ids = new Set(ts.map((t) => t.id));
    places.push(...z.array(placeSchema).parse(JSON.parse(readFileSync(pf, "utf8"))).filter((p) => ids.has(p.trendId)) as Place[]);
    sources.push(dir);
  }
  return { trends, places, sources };
}
