/**
 * Offline catalog (owner: SHOW): the benchmark definitions versioned by HARNESS in data/benchmarks/<id>/benchmark.json,
 * bundled so the catalog renders when GET /api/v1/benchmarks is not reachable. Same data as the API, not invented.
 */
import type { Benchmark } from "@/contracts/types";
import markets from "../../../data/benchmarks/markets/benchmark.json";
import marketsPro from "../../../data/benchmarks/markets-pro/benchmark.json";
import mini from "../../../data/benchmarks/mini/benchmark.json";
import predictionMarkets from "../../../data/benchmarks/prediction-markets/benchmark.json";
import startups from "../../../data/benchmarks/startups/benchmark.json";
import trends from "../../../data/benchmarks/trends/benchmark.json";
import year from "../../../data/benchmarks/year/benchmark.json";

export const SAMPLE_BENCHMARKS: Benchmark[] = [mini, markets, trends, year, marketsPro, predictionMarkets, startups].map(
  (b) => b as unknown as Benchmark,
);

export const AUDIENCE: Record<Benchmark["kind"], string> = {
  markets: "Trading agents, quant funds",
  trends: "Research and market-intelligence agents",
  prediction: "Forecasting agents",
  startups: "VC scouting agents",
  sources: "Research agents, trend scouts, market-intelligence teams",
};
