# Shard time-2023-5 (track SOURCES)

Ground truth of the right places to spot past trends early, same schema as the core set ([docs/BENCHMARK-SOURCES.md](../../../../../docs/BENCHMARK-SOURCES.md)).

## Coverage
- Year labelled: **2023** · domains: games 17, health 5, social 5, finance 4, ai 1, dev 1
- **33 trends**: 18 exploded, 15 faded
- **655 dated places** (1987 candidates mined), median lead time 146 days before the reference date
- Place types: news 379, web 177, blog 71, forum 18, social 4, reddit 2, paper 2, github 1, hn 1 — early-community types (hn, reddit, github, forum, blog, paper): 95
- Flagged `year-start-boundary` (already mainstream when the year began): none
- Flagged `low-pageviews` (peak 7-day mean < 100/day, weak label evidence): cohost, damus, opentofu
- Trends with 0 places:arm-ipo, opentofu

## Method
1. Candidates: `data/benchmarks/trend-sources/candidates/time-2023-5.json` (resolved to canonical Wikipedia articles by `scripts/sources-candidates.py`; ids never reused).
2. Built with HARNESS's unchanged builder through `scripts/sources-build.ts` (adds the cost meter): Wikipedia pageviews label (mainstream = first day of the year whose 7-day mean ≥ max(5 × baseline, 3,000/day), else faded), Keenable Time Machine search as of the reference date, pages captured in the 365 days before it, Verda Flash relevance judge in batches of 20, earliest 25 kept.
3. Finished by `scripts/sources-finish.ts`: place typing v2 (167 places retyped, old type kept in `typeV1`) and an independent, stricter Verda Flash re-check of every place (`agentCheck`).

## Quality
- **Agent-checked** (deepseek-4-1-flash-1017, 655 places): 20 rejected → error rate **3.1%**.
- **Human-checked**: see `data/benchmarks/trend-sources/human-check-sources.json` (50 places across the SOURCES shards, checked by Kushaal; rate reported in docs/TRACKS.md once done).

## Cost (measured)
- Build: $0.807 (Keenable $0.792, Verda $0.0150), 105 judge calls, 1405s
- Check: $0.0068 (55 Verda calls)
- Not metered: a first batch attempt that crashed on Wikimedia rate limits (its Keenable reads are cached and show as $0 here).
