# Benchmarks

One folder per benchmark: `data/benchmarks/<id>/` (owner: M2). Format: [ARCHITECTURE.md §3](../../docs/ARCHITECTURE.md).

- `benchmark.json`: a `Benchmark` object (`src/contracts/types.ts`).
- `prices.csv` (markets): `date,itemId,close`, weekly closes covering dev + holdout + one step.
- `trends.json` (trends): `[{ "itemId", "outcome": "exploded" | "faded", "measuredAt" }]`.

These files are versioned (exception in `.gitignore`). Cite the price source in the README Credits.
