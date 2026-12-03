/**
 * Builds the Trends benchmark data (track HARNESS) from the public Wikimedia pageviews API (en.wikipedia, user agents).
 *   npm run fetch-trends
 * Attention A(D) = mean daily views over the 14 days BEFORE D ([D−14, D−1]); it is written as the "close" of the term
 * on date D in data/benchmarks/trends/prices.csv, so the harness scores a step exactly like markets:
 * the outcome of step D is A(D + 14) / A(D) − 1 = attention over the next 14 days vs the previous 14.
 * long = "will blow up" (attention grows), short = "will fade". Also writes trends.json: the outcome of each term over
 * each period (exploded = attention at the end ≥ 1.5 × at the start, faded = ≤ 0.67 ×, else steady).
 * Requests are throttled (Wikimedia rate-limits bursts) and retried.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Benchmark } from "../src/contracts/types";
import { addDays, gridDates } from "../src/bench/dates";

const DIR = join(process.cwd(), "data/benchmarks/trends");
const UA = "hindsight-benchmark-builder/0.1 (Arctic Express hackathon; research use)";

/** itemId → English Wikipedia article. */
export const ARTICLES: Record<string, string> = {
  "term:labubu": "Labubu",
  "term:deepseek": "DeepSeek",
  "term:squid-game": "Squid_Game",
  "term:studio-ghibli": "Studio_Ghibli",
  "term:bluesky": "Bluesky",
  "term:perplexity-ai": "Perplexity_AI",
  "term:cursor": "Cursor_(code_editor)",
  "term:ozempic": "Semaglutide",
  "term:nintendo-switch-2": "Nintendo_Switch_2",
  "term:severance": "Severance_(TV_series)",
  "term:grok": "Grok_(chatbot)",
  "term:matcha": "Matcha",
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ymd = (d: string) => d.replace(/-/g, "");

async function daily(article: string, from: string, to: string): Promise<Map<string, number>> {
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(article)}/daily/${ymd(from)}/${ymd(to)}`;
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.status === 429 || res.status >= 500) {
      await sleep(2000 * 2 ** attempt);
      continue;
    }
    if (!res.ok) throw new Error(`${article}: HTTP ${res.status}`);
    const j = (await res.json()) as { items: { timestamp: string; views: number }[] };
    return new Map(j.items.map((x) => [`${x.timestamp.slice(0, 4)}-${x.timestamp.slice(4, 6)}-${x.timestamp.slice(6, 8)}`, x.views]));
  }
  throw new Error(`${article}: rate limited`);
}

/** Mean daily views over [D − 14, D − 1]; null if fewer than 10 days of data. */
function attention(views: Map<string, number>, d: string): number | null {
  const xs: number[] = [];
  for (let i = 1; i <= 14; i++) {
    const v = views.get(addDays(d, -i));
    if (v != null) xs.push(v);
  }
  return xs.length >= 10 ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

async function main() {
  const b = JSON.parse(readFileSync(join(DIR, "benchmark.json"), "utf8")) as Benchmark;
  const dates = [...new Set([...gridDates(b.dev, b.stepDays, true), ...gridDates(b.holdout, b.stepDays, true)])].sort();
  const from = addDays(dates[0]!, -15);
  const to = dates[dates.length - 1]!;
  const rows = ["date,itemId,close"];
  const outcomes: { itemId: string; period: "dev" | "holdout"; outcome: "exploded" | "faded" | "steady"; ratio: number; measuredAt: string }[] = [];
  for (const item of b.universe) {
    const article = ARTICLES[item.id];
    if (!article) throw new Error(`no Wikipedia article for ${item.id}`);
    const views = await daily(article, from, to);
    await sleep(1200);
    for (const d of dates) {
      const a = attention(views, d);
      if (a == null) throw new Error(`${item.id}: not enough pageview data before ${d}`);
      rows.push(`${d},${item.id},${a.toFixed(2)}`);
    }
    for (const [period, p] of [["dev", b.dev], ["holdout", b.holdout]] as const) {
      const g = gridDates(p, b.stepDays, true);
      const ratio = attention(views, g[g.length - 1]!)! / attention(views, g[0]!)!;
      outcomes.push({ itemId: item.id, period, outcome: ratio >= 1.5 ? "exploded" : ratio <= 0.67 ? "faded" : "steady", ratio: Math.round(ratio * 100) / 100, measuredAt: g[g.length - 1]! });
    }
    console.log(`  ${item.id} (${article}): ${dates.length} points, ${views.size} days`);
  }
  writeFileSync(join(DIR, "prices.csv"), rows.join("\n") + "\n");
  writeFileSync(join(DIR, "trends.json"), JSON.stringify(outcomes, null, 1) + "\n");
  const count = (p: string, o: string) => outcomes.filter((x) => x.period === p && x.outcome === o).length;
  console.log(`trends: ${rows.length - 1} rows; dev exploded ${count("dev", "exploded")} / faded ${count("dev", "faded")} / steady ${count("dev", "steady")}; holdout exploded ${count("holdout", "exploded")} / faded ${count("holdout", "faded")} / steady ${count("holdout", "steady")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
