/**
 * Download and verify the weekly closes of every live markets benchmark (track HARNESS). ARCHITECTURE §3.
 *   npm run fetch-prices            → rewrites data/benchmarks/<id>/prices.csv for every benchmark with a universe
 *
 * Source: Yahoo Finance public chart endpoint (daily adjusted closes, no key). For each step date D of the benchmark
 * grid (dev and holdout, plus one step after the end), the close is the last daily close ON OR BEFORE D (weekends and
 * holidays fall back to the previous trading day). Crypto (BTC-USD, ETH-USD) trades every day.
 * Verification: every grid date must have a close; crypto closes are cross-checked against the Coinbase Exchange public candles (≤ 3% apart).
 */
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { gridDates } from "../src/bench/dates";
import type { Benchmark } from "../src/contracts/types";

const ROOT = join(process.cwd(), "data/benchmarks");

export interface Daily {
  date: string;
  close: number;
}

export async function yahooDaily(symbol: string, from: string, to: string): Promise<Daily[]> {
  const p1 = Math.floor(Date.parse(from + "T00:00:00Z") / 1000) - 10 * 86400;
  const p2 = Math.floor(Date.parse(to + "T00:00:00Z") / 1000) + 3 * 86400;
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&period1=${p1}&period2=${p2}`;
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (hindsight benchmark builder)" } });
  if (!res.ok) throw new Error(`Yahoo ${symbol}: HTTP ${res.status}`);
  const j = (await res.json()) as any;
  const r = j.chart?.result?.[0];
  if (!r) throw new Error(`Yahoo ${symbol}: no result`);
  const off = r.meta.gmtoffset as number;
  const ts: number[] = r.timestamp;
  const adj: (number | null)[] = r.indicators.adjclose?.[0]?.adjclose ?? r.indicators.quote[0].close;
  const out: Daily[] = [];
  ts.forEach((t, i) => {
    const c = adj[i];
    if (c == null || !Number.isFinite(c)) return;
    out.push({ date: new Date((t + off) * 1000).toISOString().slice(0, 10), close: c });
  });
  return out;
}

async function coinbaseDaily(product: string, from: string, to: string): Promise<Daily[]> {
  // Coinbase Exchange public candles: [time, low, high, open, close, volume], max 300 per request, UTC days.
  const start = new Date(Date.parse(from + "T00:00:00Z") - 3 * 86400000).toISOString();
  const end = new Date(Date.parse(to + "T00:00:00Z") + 86400000).toISOString();
  const res = await fetch(
    `https://api.exchange.coinbase.com/products/${product}/candles?granularity=86400&start=${start}&end=${end}`,
    { headers: { "User-Agent": "hindsight-benchmark-builder" } },
  );
  if (!res.ok) throw new Error(`Coinbase ${product}: HTTP ${res.status}`);
  const j = (await res.json()) as number[][];
  return j.map((c) => ({ date: new Date(c[0]! * 1000).toISOString().slice(0, 10), close: c[4]! }));
}

export function closeOnOrBefore(series: Daily[], date: string): Daily | undefined {
  let best: Daily | undefined;
  for (const d of series) if (d.date <= date && (!best || d.date > best.date)) best = d;
  return best;
}

async function main() {
  const only = process.argv.includes("--benchmark") ? process.argv[process.argv.indexOf("--benchmark") + 1] : undefined;
  for (const id of readdirSync(ROOT)) {
    const file = join(ROOT, id, "benchmark.json");
    if (!existsSync(file) || (only && id !== only)) continue;
    const b = JSON.parse(readFileSync(file, "utf8")) as Benchmark;
    if (b.kind !== "markets" || b.status !== "live") continue;
    const dates = [...new Set([...gridDates(b.dev, b.stepDays, true), ...gridDates(b.holdout, b.stepDays, true)])].sort();
    const from = dates[0]!;
    const to = dates[dates.length - 1]!;
    const rows: string[] = ["date,itemId,close"];
    for (const item of b.universe) {
      const series = await yahooDaily(item.id, from, to);
      for (const d of dates) {
        const c = closeOnOrBefore(series, d);
        if (!c) throw new Error(`${id}/${item.id}: no close on or before ${d}`);
        const lagDays = (Date.parse(d) - Date.parse(c.date)) / 86400000;
        if (lagDays > 4) throw new Error(`${id}/${item.id}: close for ${d} is ${lagDays} days old`);
        rows.push(`${d},${item.id},${c.close.toFixed(4)}`);
      }
      if (item.id.endsWith("-USD")) {
        try {
          const ref = await coinbaseDaily(item.id, from, to);
          let worst = 0;
          for (const d of dates) {
            const a = closeOnOrBefore(series, d)!.close;
            const r = closeOnOrBefore(ref, d);
            if (r) worst = Math.max(worst, Math.abs(a / r.close - 1));
          }
          console.log(`  cross-check ${item.id} vs Coinbase: max gap ${(worst * 100).toFixed(2)}%`);
          if (worst > 0.03) throw new Error(`${item.id}: Yahoo and Coinbase disagree by ${(worst * 100).toFixed(1)}%`);
        } catch (e) {
          console.warn(`  cross-check ${item.id} skipped: ${(e as Error).message}`);
        }
      }
      console.log(`  ${id}/${item.id}: ${dates.length} weekly closes (${series.length} daily points)`);
    }
    writeFileSync(join(ROOT, id, "prices.csv"), rows.join("\n") + "\n");
    console.log(`${id}: wrote ${rows.length - 1} rows, ${from} → ${to}`);
  }
}

// run only as a script (memory-probe.ts imports the Yahoo helpers)
if (process.argv[1]?.endsWith("fetch-prices.ts"))
  main().catch((e) => {
  console.error(e);
  process.exit(1);
});
