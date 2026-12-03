# Shard time-2025-5 (track SOURCES)

Ground truth of the right places to spot past trends early, same schema as the core set ([docs/BENCHMARK-SOURCES.md](../../../../../docs/BENCHMARK-SOURCES.md)).

## Coverage
- Year labelled: **2025** · domains: games 18, science 3, culture 2, ai 1
- **24 trends**: 20 exploded, 4 faded
- **408 dated places** (1496 candidates mined), median lead time 188 days before the reference date
- Place types: news 215, web 111, forum 33, social 27, blog 20, reddit 2 — early-community types (hn, reddit, github, forum, blog, paper): 55
- Flagged `year-start-boundary` (already mainstream when the year began): none
- Flagged `low-pageviews` (peak 7-day mean < 100/day, weak label evidence): none
- Trends with 0 places:2024-yr4, 3i-atlas, dk-bananza, lost-records, pope-leo

## Method
1. Candidates: `data/benchmarks/trend-sources/candidates/time-2025-5.json` (resolved to canonical Wikipedia articles by `scripts/sources-candidates.py`; ids never reused).
2. Built with HARNESS's unchanged builder through `scripts/sources-build.ts` (adds the cost meter): Wikipedia pageviews label (mainstream = first day of the year whose 7-day mean ≥ max(5 × baseline, 3,000/day), else faded), Keenable Time Machine search as of the reference date, pages captured in the 365 days before it, Verda Flash relevance judge in batches of 20, earliest 25 kept.
3. Finished by `scripts/sources-finish.ts`: place typing v2 (91 places retyped, old type kept in `typeV1`) and an independent, stricter Verda Flash re-check of every place (`agentCheck`).

## Quality
- **Agent-checked** (deepseek-4-1-flash-1017, 408 places): 5 rejected → error rate **1.2%**.
- **Human-checked**: see `data/benchmarks/trend-sources/human-check-sources.json` (50 places across the SOURCES shards, checked by Kushaal; rate reported in docs/TRACKS.md once done).

## Cost (measured)
- Build: $0.544 (Keenable $0.532, Verda $0.0120), 79 judge calls, 1159s
- Check: $0.0044 (35 Verda calls)
- Not metered: a first batch attempt that crashed on Wikimedia rate limits (its Keenable reads are cached and show as $0 here).
