/**
 * Benchmark catalog (owner: track HARNESS). ARCHITECTURE §3. Loads data/benchmarks/<id>/benchmark.json once,
 * validates every file with zod (a broken file fails loudly), and loads prices.csv for live markets benchmarks.
 * The public listing hides holdout dates and outcomes.
 */
import { config } from "@/lib/config";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Benchmark } from "@/contracts/types";
import { benchmarkSchema } from "./schemas";
import { parsePricesCsv, type PriceTable } from "./score";
import { gridDates, stepDates } from "./dates";

export const BENCHMARKS_DIR = join(process.cwd(), "data/benchmarks");

/** What anyone (agents, UI, API) may see: no holdout dates, no outcomes. */
export type PublicBenchmark = Omit<Benchmark, "holdout"> & {
  holdout: { steps: number; hidden: true };
  devSteps: number;
};

interface Loaded {
  benchmark: Benchmark;
  prices: PriceTable | null;
}

let cache: Map<string, Loaded> | null = null;

export function loadCatalog(dir = BENCHMARKS_DIR): Map<string, Loaded> {
  const m = new Map<string, Loaded>();
  for (const id of readdirSync(dir).sort()) {
    const file = join(dir, id, "benchmark.json");
    if (!existsSync(file)) continue;
    const parsed = benchmarkSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
    if (!parsed.success) throw new Error(`benchmark ${id}: ${parsed.error.message}`);
    const b = parsed.data as Benchmark;
    if (b.id !== id) throw new Error(`benchmark ${id}: id "${b.id}" does not match its folder`);
    let prices: PriceTable | null = null;
    const csv = join(dir, id, "prices.csv");
    // markets: closes; trends: attention level (Wikipedia pageviews, scripts/fetch-trends.ts) — scored the same way
    if ((b.kind === "markets" || b.kind === "trends") && b.status === "live") {
      if (!existsSync(csv)) throw new Error(`benchmark ${id}: live ${b.kind} benchmark without prices.csv`);
      prices = parsePricesCsv(readFileSync(csv, "utf8"));
      const missing: string[] = [];
      for (const p of [b.dev, b.holdout])
        for (const d of gridDates(p, b.stepDays, true))
          for (const it of b.universe) if (!prices.get(d)?.has(it.id)) missing.push(`${d}/${it.id}`);
      if (missing.length) throw new Error(`benchmark ${id}: missing prices ${missing.slice(0, 5).join(", ")}…`);
    }
    m.set(id, { benchmark: b, prices });
  }
  return m;
}

function catalog(): Map<string, Loaded> {
  if (!cache) {
    cache = loadCatalog();
    // research-only benchmarks (BENCHMARKS_EXTRA_DIR, set by research scripts): never shadow a product benchmark
    if (config.BENCHMARKS_EXTRA_DIR && existsSync(config.BENCHMARKS_EXTRA_DIR))
      for (const [id, b] of loadCatalog(config.BENCHMARKS_EXTRA_DIR)) if (!cache.has(id)) cache.set(id, b);
  }
  return cache;
}

/** Internal: full benchmark, holdout included. Never send this to an agent or a browser. */
export function getBenchmarkSync(id: string): Benchmark | null {
  return catalog().get(id)?.benchmark ?? null;
}

export async function getBenchmark(id: string): Promise<Benchmark | null> {
  return getBenchmarkSync(id);
}

export function getPrices(id: string): PriceTable {
  const p = catalog().get(id)?.prices;
  if (!p) throw new Error(`benchmark ${id} has no prices`);
  return p;
}

export function toPublic(b: Benchmark): PublicBenchmark {
  const { holdout, ...rest } = b;
  return {
    ...rest,
    devSteps: stepDates(b.dev, b.stepDays).length,
    holdout: { steps: stepDates(holdout, b.stepDays).length, hidden: true },
  };
}

/** INTERNAL listing (full objects, holdout included): for the orchestrator and billing. Live first. */
export async function listBenchmarks(): Promise<Benchmark[]> {
  return [...catalog().values()]
    .map((l) => l.benchmark)
    .sort((a, b) => (a.status === b.status ? 0 : a.status === "live" ? -1 : 1));
}

/** PUBLIC listing for GET /api/v1/benchmarks, MCP list_benchmarks and the UI: holdout dates are hidden. */
export async function listPublicBenchmarks(): Promise<PublicBenchmark[]> {
  return [...catalog().values()]
    .map((l) => toPublic(l.benchmark))
    .sort((a, b) => (a.status === b.status ? 0 : a.status === "live" ? -1 : 1));
}

/** Price estimate in credits (ARCHITECTURE §9.3): steps × items × creditsPerStepItem. */
export function estimateCredits(b: Benchmark, kind: "dev" | "holdout"): number {
  return stepDates(kind === "dev" ? b.dev : b.holdout, b.stepDays).length * b.universe.length * b.creditsPerStepItem;
}
