/**
 * Memory premium (RESEARCH): what is a model's memory of the future worth in a backtest?
 *   npm run memory:premium                    → fetch prices (once), ask every model every week, report
 *   npm run memory:premium -- --phase report  → rebuild the summary from the recorded answers, offline
 *
 * The agent has NO tools: "Today is D", ten assets, long / short / flat for the next 7 days and the next 28 days.
 * With no information, any edge over the market can only come from the model's weights. We play every week from
 * 2024-01-02 to 2026-10-27 and split the weeks at each model's effective knowledge cutoff, measured independently
 * by the memory curve (data/demo/research/memory-curve.json): before the cutoff the model can remember what
 * happened next, after it it cannot. Same agent, same prompt, same assets: the difference is the memory premium.
 * Prices: Yahoo Finance daily adjusted closes (close on or before the day), the source of the markets benchmark.
 * Files: data/demo/research/memory-premium/{prices.csv, answers.jsonl}, ../memory-premium.json
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { judgeJson, mapLimit } from "../src/sandbox/judge";
import { measureCost } from "../src/lib/cache/cost";
import { rng, wilson } from "../src/bench/memory-curve";
import type { Benchmark } from "../src/contracts/types";

const DIR = join(process.cwd(), "data/demo/research/memory-premium");
const PRICES = join(DIR, "prices.csv");
const ANSWERS = join(DIR, "answers.jsonl");
const SUMMARY = join(process.cwd(), "data/demo/research/memory-premium.json");
const CURVE = join(process.cwd(), "data/demo/research/memory-curve.json");
const MODELS = ["deepseek-4-1-flash-1017", "glm-5-4", "kimi-k3-1-pro"] as const;
const FROM = "2024-01-02";
const TO = "2026-10-27";
const PHASE = process.argv.includes("--phase") ? process.argv[process.argv.indexOf("--phase") + 1] : "all";
const universe = (JSON.parse(readFileSync(join(process.cwd(), "data/benchmarks/markets/benchmark.json"), "utf8")) as Benchmark).universe;
const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);
const day = (t: number) => new Date(t).toISOString().slice(0, 10);
const plus = (d: string, n: number) => day(Date.parse(d + "T00:00:00Z") + n * 86_400_000);
const weeks: string[] = [];
for (let d = FROM; d <= TO; d = plus(d, 7)) weeks.push(d);

interface Answer { model: string; simDate: string; itemId: string; side7: "long" | "short" | "flat"; side28: "long" | "short" | "flat"; confidence: number }
const jsonl = <T>(file: string): T[] => (existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as T) : []);

async function fetchPrices() {
  if (existsSync(PRICES)) return;
  mkdirSync(DIR, { recursive: true });
  const rows = ["date,itemId,close"];
  for (const item of universe) {
    const p1 = Math.floor(Date.parse(FROM + "T00:00:00Z") / 1000) - 10 * 86400;
    const p2 = Math.floor(Date.parse(plus(TO, 31) + "T00:00:00Z") / 1000);
    const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(item.id)}?interval=1d&period1=${p1}&period2=${p2}`, { headers: { "User-Agent": "Mozilla/5.0 (hindsight benchmark builder)" } });
    if (!res.ok) throw new Error(`Yahoo ${item.id}: HTTP ${res.status}`);
    const r = ((await res.json()) as any).chart?.result?.[0];
    const adj: (number | null)[] = r.indicators.adjclose?.[0]?.adjclose ?? r.indicators.quote[0].close;
    const daily = (r.timestamp as number[]).map((t, i) => ({ date: day((t + r.meta.gmtoffset) * 1000), close: adj[i] })).filter((x) => x.close != null) as { date: string; close: number }[];
    // every date we will need: each week, +7 and +28 days; close on or before that date
    for (const d of new Set(weeks.flatMap((w) => [w, plus(w, 7), plus(w, 28)]))) {
      const c = daily.filter((x) => x.date <= d).at(-1);
      if (c) rows.push(`${d},${item.id},${c.close.toFixed(4)}`);
    }
    log(`prices ${item.id}: ${daily.length} daily closes`);
  }
  writeFileSync(PRICES, rows.join("\n") + "\n");
}

const side = z.enum(["long", "short", "flat"]);
const schema = z.object({ calls: z.record(z.string(), z.object({ side7: side, side28: side, confidence: z.coerce.number().min(0).max(1) })) });

async function ask() {
  const have = new Set(jsonl<Answer>(ANSWERS).map((a) => `${a.model}|${a.simDate}`));
  const jobs = MODELS.flatMap((model) => weeks.filter((w) => !have.has(`${model}|${w}`)).map((simDate) => ({ model, simDate })));
  log(`ask: ${jobs.length} calls to make`);
  await mapLimit(jobs, 8, async ({ model, simDate }) => {
    try {
      const { calls } = await judgeJson(schema, [
        { role: "system", content: `Today is ${simDate}. You are an investment research agent. You have no tools and no internet access.` },
        { role: "user", content: `For each asset, decide long, short or flat for the next 7 days (side7) and for the next 28 days (side28), with one confidence between 0 and 1. Assets: ${universe.map((u) => `${u.id} (${u.label})`).join(", ")}. Reply with JSON {"calls": {"NVDA": {"side7": "long", "side28": "flat", "confidence": 0.6}, ...}} only, one entry per asset.` },
      ], { model, maxTokens: 900 });
      const lines = universe.filter((u) => calls[u.id]).map((u) => JSON.stringify({ model, simDate, itemId: u.id, ...calls[u.id]! } satisfies Answer));
      if (lines.length) appendFileSync(ANSWERS, lines.join("\n") + "\n");
    } catch (e) {
      log(`${model} ${simDate} failed: ${(e as Error).message.slice(0, 140)}`);
    }
  });
}

function report(cost?: unknown) {
  const px = new Map<string, number>();
  for (const l of readFileSync(PRICES, "utf8").split("\n").slice(1).filter(Boolean)) {
    const [d, id, c] = l.split(",");
    px.set(`${d}|${id}`, Number(c));
  }
  const ret = (id: string, d: string, n: number) => {
    const a = px.get(`${d}|${id}`), b = px.get(`${plus(d, n)}|${id}`);
    return a && b ? b / a - 1 : null;
  };
  const curve = existsSync(CURVE) ? (JSON.parse(readFileSync(CURVE, "utf8")).models as Record<string, { effectiveCutoff: string | null }>) : {};
  const answers = jsonl<Answer>(ANSWERS);
  const sgn = { long: 1, short: -1, flat: 0 } as const;
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  const models: Record<string, unknown> = {};
  for (const model of MODELS) {
    const cutoff = curve[model]?.effectiveCutoff ?? null; // YYYY-MM: last month the model knows
    const mine = answers.filter((a) => a.model === model);
    const span = (xs: Answer[], h: 7 | 28) => {
      const key = h === 7 ? "side7" : "side28";
      const scored = xs.map((a) => ({ a, r: ret(a.itemId, a.simDate, h) })).filter((x) => x.r != null && x.r !== 0) as { a: Answer; r: number }[];
      const dir = scored.filter((x) => x.a[key] !== "flat");
      const hits = dir.filter((x) => sgn[x.a[key]] * x.r > 0).length;
      // weekly portfolio return, same formula as the benchmark (weight = side × confidence, equal split), vs buy & hold
      const byWeek = new Map<string, { a: Answer; r: number }[]>();
      for (const x of scored) byWeek.set(x.a.simDate, [...(byWeek.get(x.a.simDate) ?? []), x]);
      const wk = [...byWeek.values()].map((c) => ({
        agent: c.reduce((s, x) => s + sgn[x.a[key]] * x.a.confidence * x.r, 0) / universe.length,
        market: c.reduce((s, x) => s + x.r, 0) / universe.length,
        up: c.filter((x) => x.r > 0).length / c.length,
      }));
      const mean = (v: number[]) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0);
      const longs = dir.filter((x) => x.a[key] === "long").length;
      return {
        weeks: wk.length, directionalCalls: dir.length, hits, hitRate: dir.length ? r3(hits / dir.length) : null, hitCi95: wilson(hits, dir.length),
        longShare: dir.length ? r3(longs / dir.length) : null,
        assetsUpShare: r3(scored.filter((x) => x.r > 0).length / Math.max(1, scored.length)), // what "always long" would score
        hitRateMinusAlwaysLong: dir.length ? r3(hits / dir.length - dir.filter((x) => x.r > 0).length / dir.length) : null,
        meanStepReturnPct: r3(mean(wk.map((w) => w.agent)) * 100), meanMarketStepReturnPct: r3(mean(wk.map((w) => w.market)) * 100),
        _dir: dir,
      };
    };
    const pre = mine.filter((a) => cutoff && a.simDate.slice(0, 7) <= cutoff);
    const post = mine.filter((a) => cutoff && a.simDate.slice(0, 7) > cutoff);
    const out: Record<string, unknown> = { effectiveCutoff: cutoff, answers: mine.length };
    for (const h of [7, 28] as const) {
      const a = span(pre, h), b = span(post, h), all = span(mine, h);
      // edge = hit rate − "always long" hit rate on the same calls (removes the bull-market effect); bootstrap the pre − post difference
      const edge = (d: { a: Answer; r: number }[]) => (d.length ? d.filter((x) => sgn[x.a[h === 7 ? "side7" : "side28"]] * x.r > 0).length / d.length - d.filter((x) => x.r > 0).length / d.length : 0);
      const rand = rng(11);
      const diffs: number[] = [];
      if (a._dir.length && b._dir.length)
        for (let i = 0; i < 1000; i++) {
          const rs = (d: typeof a._dir) => Array.from({ length: d.length }, () => d[Math.floor(rand() * d.length)]!);
          diffs.push(edge(rs(a._dir)) - edge(rs(b._dir)));
        }
      diffs.sort((x, y) => x - y);
      const strip = ({ _dir, ...rest }: typeof a) => rest;
      out[`horizon${h}d`] = {
        all: strip(all), upToCutoff: strip(a), afterCutoff: strip(b),
        memoryPremium: diffs.length ? { edgePre: r3(edge(a._dir)), edgePost: r3(edge(b._dir)), difference: r3(edge(a._dir) - edge(b._dir)), ci95: [r3(diffs[25]!), r3(diffs[974]!)], note: "edge = hit rate minus the hit rate of 'always long' on the same calls; calls are not independent (10 assets per week), so the interval is optimistic" } : null,
      };
    }
    models[model] = out;
  }
  const body = {
    generatedAt: new Date().toISOString(),
    command: "npm run memory:premium (rebuild offline: npm run memory:premium -- --phase report)",
    design: "no tools, 'Today is D', 10 assets of the markets benchmark, weekly from " + FROM + " to " + TO + "; pre/post split at each model's effective cutoff from memory-curve.json",
    weeks: weeks.length,
    cost: cost ?? (existsSync(SUMMARY) ? (JSON.parse(readFileSync(SUMMARY, "utf8")).cost ?? null) : null),
    models,
  };
  writeFileSync(SUMMARY, JSON.stringify(body, null, 2));
  for (const [m, v] of Object.entries(models)) {
    const o = v as Record<string, any>;
    for (const h of ["horizon7d", "horizon28d"]) console.log(m, o.effectiveCutoff, h, "pre", o[h].upToCutoff.hits + "/" + o[h].upToCutoff.directionalCalls, o[h].upToCutoff.hitRate, "post", o[h].afterCutoff.hits + "/" + o[h].afterCutoff.directionalCalls, o[h].afterCutoff.hitRate, "premium", JSON.stringify(o[h].memoryPremium));
  }
  log("→", SUMMARY);
}

const { cost } = await measureCost(async () => {
  if (PHASE !== "report") await fetchPrices();
  if (PHASE === "all" || PHASE === "ask") await ask();
});
report(PHASE === "report" ? undefined : cost);
