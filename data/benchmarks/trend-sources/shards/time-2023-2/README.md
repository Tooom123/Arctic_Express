# Shard time-2023-2 (track SOURCES)

Ground truth of the right places to spot past trends early, same schema as the core set ([docs/BENCHMARK-SOURCES.md](../../../../../docs/BENCHMARK-SOURCES.md)).

## Coverage
- Year labelled: **2023** · domains: ai 4, sports 3, film 3, dev 2, social 2, science 1
- **15 trends**: 8 exploded, 7 faded
- **322 dated places** (734 candidates mined), median lead time 61 days before the reference date
- Place types: news 167, web 83, blog 38, forum 23, github 4, social 3, reddit 2, hn 1, paper 1 — early-community types (hn, reddit, github, forum, blog, paper): 69
- Flagged `year-start-boundary` (already mainstream when the year began): none
- Flagged `low-pageviews` (peak 7-day mean < 100/day, weak label evidence): reddit-api
- Trends with 0 places:lk-99, unity-fee

## Method
1. Candidates: `data/benchmarks/trend-sources/candidates/time-2023-2.json` (resolved to canonical Wikipedia articles by `scripts/sources-candidates.py`; ids never reused).
2. Built with HARNESS's unchanged builder through `scripts/sources-build.ts` (adds the cost meter): Wikipedia pageviews label (mainstream = first day of the year whose 7-day mean ≥ max(5 × baseline, 3,000/day), else faded), Keenable Time Machine search as of the reference date, pages captured in the 365 days before it, Verda Flash relevance judge in batches of 20, earliest 25 kept.
3. Finished by `scripts/sources-finish.ts`: place typing v2 (109 places retyped, old type kept in `typeV1`) and an independent, stricter Verda Flash re-check of every place (`agentCheck`).

## Quality
- **Agent-checked** (deepseek-4-1-flash-1017, 322 places): 8 rejected → error rate **2.5%**.
- **Human-checked**: see `data/benchmarks/trend-sources/human-check-sources.json` (50 places across the SOURCES shards, checked by Kushaal; rate reported in docs/TRACKS.md once done).

## Cost (measured)
- Build: $0.318 (Keenable $0.312, Verda $0.0058), 42 judge calls, 454s
- Check: $0.0034 (26 Verda calls)
- Not metered: a first batch attempt that crashed on Wikimedia rate limits (its Keenable reads are cached and show as $0 here).
