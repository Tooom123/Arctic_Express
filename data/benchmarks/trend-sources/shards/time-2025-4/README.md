# Shard time-2025-4 (track SOURCES)

Ground truth of the right places to spot past trends early, same schema as the core set ([docs/BENCHMARK-SOURCES.md](../../../../../docs/BENCHMARK-SOURCES.md)).

## Coverage
- Year labelled: **2025** · domains: games 8, crypto 4, health 4, finance 4, science 4, consumer 2, culture 1
- **27 trends**: 17 exploded, 10 faded
- **575 dated places** (1475 candidates mined), median lead time 107 days before the reference date
- Place types: news 244, web 239, blog 62, forum 18, social 6, paper 5, reddit 1 — early-community types (hn, reddit, github, forum, blog, paper): 86
- Flagged `year-start-boundary` (already mainstream when the year began): none
- Flagged `low-pageviews` (peak 7-day mean < 100/day, weak label evidence): none
- Trends with 0 places:cagrisema, death-stranding-2

## Method
1. Candidates: `data/benchmarks/trend-sources/candidates/time-2025-4.json` (resolved to canonical Wikipedia articles by `scripts/sources-candidates.py`; ids never reused).
2. Built with HARNESS's unchanged builder through `scripts/sources-build.ts` (adds the cost meter): Wikipedia pageviews label (mainstream = first day of the year whose 7-day mean ≥ max(5 × baseline, 3,000/day), else faded), Keenable Time Machine search as of the reference date, pages captured in the 365 days before it, Verda Flash relevance judge in batches of 20, earliest 25 kept.
3. Finished by `scripts/sources-finish.ts`: place typing v2 (184 places retyped, old type kept in `typeV1`) and an independent, stricter Verda Flash re-check of every place (`agentCheck`).

## Quality
- **Agent-checked** (deepseek-4-1-flash-1017, 575 places): 16 rejected → error rate **2.8%**.
- **Human-checked**: see `data/benchmarks/trend-sources/human-check-sources.json` (50 places across the SOURCES shards, checked by Kushaal; rate reported in docs/TRACKS.md once done).

## Cost (measured)
- Build: $0.368 (Keenable $0.356, Verda $0.0122), 84 judge calls, 841s
- Check: $0.0061 (48 Verda calls)
- Not metered: a first batch attempt that crashed on Wikimedia rate limits (its Keenable reads are cached and show as $0 here).
