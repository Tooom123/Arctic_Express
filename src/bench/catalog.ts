/**
 * Benchmark catalog (owner: track HARNESS). ARCHITECTURE §3. Loads data/benchmarks/<id>/benchmark.json at startup.
 * The public listing hides holdout dates and outcomes.
 */
import type { Benchmark } from "@/contracts/types";

export async function listBenchmarks(): Promise<Benchmark[]> {
  throw new Error("TODO(HARNESS)");
}

export async function getBenchmark(_id: string): Promise<Benchmark | null> {
  throw new Error("TODO(HARNESS)");
}
