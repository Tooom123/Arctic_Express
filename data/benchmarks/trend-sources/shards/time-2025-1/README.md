# Shard time-2025-1 (track SOURCES)

Ground truth of the right places to spot past trends early, same schema as the core set ([docs/BENCHMARK-SOURCES.md](../../../../../docs/BENCHMARK-SOURCES.md)).

## Coverage
- Year labelled: **2025** · domains: ai 7, culture 1
- **8 trends**: 5 exploded, 3 faded
- **176 dated places** (599 candidates mined), median lead time 150 days before the reference date
- Place types: web 70, news 46, blog 32, forum 15, hn 5, reddit 3, github 3, paper 1, social 1 — early-community types (hn, reddit, github, forum, blog, paper): 59
- Flagged `year-start-boundary` (already mainstream when the year began): deepseek
- Flagged `low-pageviews` (peak 7-day mean < 100/day, weak label evidence): none
- Trends with 0 places:none

## Method
1. Candidates: `data/benchmarks/trend-sources/candidates/time-2025-1.json` (resolved to canonical Wikipedia articles by `scripts/sources-candidates.py`; ids never reused).
2. Built with HARNESS's unchanged builder through `scripts/sources-build.ts` (adds the cost meter): Wikipedia pageviews label (mainstream = first day of the year whose 7-day mean ≥ max(5 × baseline, 3,000/day), else faded), Keenable Time Machine search as of the reference date, pages captured in the 365 days before it, Verda Flash relevance judge in batches of 20, earliest 25 kept.
3. Finished by `scripts/sources-finish.ts`: place typing v2 (51 places retyped, old type kept in `typeV1`) and an independent, stricter Verda Flash re-check of every place (`agentCheck`).

## Quality
- **Agent-checked** (deepseek-4-1-flash-1017, 176 places): 9 rejected → error rate **5.1%**.
- **Human-checked**: see `data/benchmarks/trend-sources/human-check-sources.json` (50 places across the SOURCES shards, checked by Kushaal; rate reported in docs/TRACKS.md once done).

## Cost (measured)
- Build: $0.004 (Keenable $0.000, Verda $0.0040), 30 judge calls, 112s
- Check: $0.0018 (14 Verda calls)
- Not metered: a first batch attempt that crashed on Wikimedia rate limits (its Keenable reads are cached and show as $0 here).
