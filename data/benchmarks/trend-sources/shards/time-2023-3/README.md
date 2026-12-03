# Shard time-2023-3 (track SOURCES)

Ground truth of the right places to spot past trends early, same schema as the core set ([docs/BENCHMARK-SOURCES.md](../../../../../docs/BENCHMARK-SOURCES.md)).

## Coverage
- Year labelled: **2023** · domains: games 9, film 6, science 4, culture 2, tv 1, social 1, consumer 1
- **24 trends**: 23 exploded, 1 faded
- **528 dated places** (1479 candidates mined), median lead time 155 days before the reference date
- Place types: news 287, web 155, blog 57, forum 22, reddit 4, social 3 — early-community types (hn, reddit, github, forum, blog, paper): 83
- Flagged `year-start-boundary` (already mainstream when the year began): none
- Flagged `low-pageviews` (peak 7-day mean < 100/day, weak label evidence): none
- Trends with 0 places:hi-fi-rush, rich-men-north

## Method
1. Candidates: `data/benchmarks/trend-sources/candidates/time-2023-3.json` (resolved to canonical Wikipedia articles by `scripts/sources-candidates.py`; ids never reused).
2. Built with HARNESS's unchanged builder through `scripts/sources-build.ts` (adds the cost meter): Wikipedia pageviews label (mainstream = first day of the year whose 7-day mean ≥ max(5 × baseline, 3,000/day), else faded), Keenable Time Machine search as of the reference date, pages captured in the 365 days before it, Verda Flash relevance judge in batches of 20, earliest 25 kept.
3. Finished by `scripts/sources-finish.ts`: place typing v2 (138 places retyped, old type kept in `typeV1`) and an independent, stricter Verda Flash re-check of every place (`agentCheck`).

## Quality
- **Agent-checked** (deepseek-4-1-flash-1017, 528 places): 14 rejected → error rate **2.7%**.
- **Human-checked**: see `data/benchmarks/trend-sources/human-check-sources.json` (50 places across the SOURCES shards, checked by Kushaal; rate reported in docs/TRACKS.md once done).

## Cost (measured)
- Build: $0.300 (Keenable $0.288, Verda $0.0120), 81 judge calls, 642s
- Check: $0.0055 (43 Verda calls)
- Not metered: a first batch attempt that crashed on Wikimedia rate limits (its Keenable reads are cached and show as $0 here).
