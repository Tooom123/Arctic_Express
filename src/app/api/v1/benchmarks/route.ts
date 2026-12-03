/** GET /api/v1/benchmarks → Benchmark[] without holdout dates (MONEY route, data from HARNESS catalog). */
import { listBenchmarks, publicBenchmark } from "@/api/runs";
import { handle, json } from "@/api/http";

export const GET = handle(async () => json((await listBenchmarks()).map(publicBenchmark)));
