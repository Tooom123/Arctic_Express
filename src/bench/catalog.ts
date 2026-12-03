/**
 * Benchmark catalog (owner: M2). ARCHITECTURE §3. Loads data/benchmarks/<id>/benchmark.json at startup.
 * The public listing hides holdout dates and outcomes.
 */
import type { Benchmark } from "@/contracts/types";

export async function listBenchmarks(): Promise<Benchmark[]> {
  throw new Error("TODO(M2)");
}

export async function getBenchmark(_id: string): Promise<Benchmark | null> {
  throw new Error("TODO(M2)");
}
