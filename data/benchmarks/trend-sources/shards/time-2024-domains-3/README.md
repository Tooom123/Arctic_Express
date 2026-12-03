# Shard time-2024-domains-3 (track SOURCES)

Ground truth of the right places to spot past trends early, same schema as the core set ([docs/BENCHMARK-SOURCES.md](../../../../../docs/BENCHMARK-SOURCES.md)).

## Coverage
- Year labelled: **2024** · domains: games 10, sports 6, science 3, film 2, culture 2, ai 1, software 1
- **25 trends**: 22 exploded, 3 faded
- **488 dated places** (1302 candidates mined), median lead time 128 days before the reference date
- Place types: news 276, web 161, blog 23, forum 18, social 7, reddit 2, github 1 — early-community types (hn, reddit, github, forum, blog, paper): 44
- Flagged `year-start-boundary` (already mainstream when the year began): none
- Flagged `low-pageviews` (peak 7-day mean < 100/day, weak label evidence): ai-overviews, foamstars, windows-recall
- Trends with 0 places:ufo-50, willys-chocolate, yusuf-dikec

## Method
1. Candidates: `data/benchmarks/trend-sources/candidates/time-2024-domains-3.json` (resolved to canonical Wikipedia articles by `scripts/sources-candidates.py`; ids never reused).
2. Built with HARNESS's unchanged builder through `scripts/sources-build.ts` (adds the cost meter): Wikipedia pageviews label (mainstream = first day of the year whose 7-day mean ≥ max(5 × baseline, 3,000/day), else faded), Keenable Time Machine search as of the reference date, pages captured in the 365 days before it, Verda Flash relevance judge in batches of 20, earliest 25 kept.
3. Finished by `scripts/sources-finish.ts`: place typing v2 (141 places retyped, old type kept in `typeV1`) and an independent, stricter Verda Flash re-check of every place (`agentCheck`).

## Quality
- **Agent-checked** (deepseek-4-1-flash-1017, 488 places): 17 rejected → error rate **3.5%**.
- **Human-checked**: see `data/benchmarks/trend-sources/human-check-sources.json` (50 places across the SOURCES shards, checked by Kushaal; rate reported in docs/TRACKS.md once done).

## Cost (measured)
- Build: $0.371 (Keenable $0.360, Verda $0.0105), 72 judge calls, 657s
- Check: $0.0050 (40 Verda calls)
- Not metered: a first batch attempt that crashed on Wikimedia rate limits (its Keenable reads are cached and show as $0 here).
