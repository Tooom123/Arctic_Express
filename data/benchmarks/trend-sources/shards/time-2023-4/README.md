# Shard time-2023-4 (track SOURCES)

Ground truth of the right places to spot past trends early, same schema as the core set ([docs/BENCHMARK-SOURCES.md](../../../../../docs/BENCHMARK-SOURCES.md)).

## Coverage
- Year labelled: **2023** · domains: games 5, culture 4, ai 2, software 1, consumer 1, social 1, dev 1
- **15 trends**: 6 exploded, 9 faded
- **316 dated places** (760 candidates mined), median lead time 161 days before the reference date
- Place types: news 147, web 134, blog 19, forum 12, social 2, reddit 1, paper 1 — early-community types (hn, reddit, github, forum, blog, paper): 33
- Flagged `year-start-boundary` (already mainstream when the year began): none
- Flagged `low-pageviews` (peak 7-day mean < 100/day, weak label evidence): artifact-app, runway-ai
- Trends with 0 places:ice-spice, zig-lang

## Method
1. Candidates: `data/benchmarks/trend-sources/candidates/time-2023-4.json` (resolved to canonical Wikipedia articles by `scripts/sources-candidates.py`; ids never reused).
2. Built with HARNESS's unchanged builder through `scripts/sources-build.ts` (adds the cost meter): Wikipedia pageviews label (mainstream = first day of the year whose 7-day mean ≥ max(5 × baseline, 3,000/day), else faded), Keenable Time Machine search as of the reference date, pages captured in the 365 days before it, Verda Flash relevance judge in batches of 20, earliest 25 kept.
3. Finished by `scripts/sources-finish.ts`: place typing v2 (92 places retyped, old type kept in `typeV1`) and an independent, stricter Verda Flash re-check of every place (`agentCheck`).

## Quality
- **Agent-checked** (deepseek-4-1-flash-1017, 316 places): 10 rejected → error rate **3.2%**.
- **Human-checked**: see `data/benchmarks/trend-sources/human-check-sources.json` (50 places across the SOURCES shards, checked by Kushaal; rate reported in docs/TRACKS.md once done).

## Cost (measured)
- Build: $0.326 (Keenable $0.320, Verda $0.0058), 41 judge calls, 679s
- Check: $0.0032 (25 Verda calls)
- Not metered: a first batch attempt that crashed on Wikimedia rate limits (its Keenable reads are cached and show as $0 here).
