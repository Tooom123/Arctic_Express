# Shard time-2024-domains-5 (track SOURCES)

Ground truth of the right places to spot past trends early, same schema as the core set ([docs/BENCHMARK-SOURCES.md](../../../../../docs/BENCHMARK-SOURCES.md)).

## Coverage
- Year labelled: **2024** · domains: games 7, consumer 5, ai 3, dev 2, health 1, hardware 1, software 1
- **20 trends**: 5 exploded, 15 faded
- **466 dated places** (1102 candidates mined), median lead time 134 days before the reference date
- Place types: news 217, web 154, blog 54, forum 30, social 10, reddit 1 — early-community types (hn, reddit, github, forum, blog, paper): 85
- Flagged `year-start-boundary` (already mainstream when the year began): none
- Flagged `low-pageviews` (peak 7-day mean < 100/day, weak label evidence): gemma, owala, windows-recall
- Trends with 0 places:liquid-death

## Method
1. Candidates: `data/benchmarks/trend-sources/candidates/time-2024-domains-5.json` (resolved to canonical Wikipedia articles by `scripts/sources-candidates.py`; ids never reused).
2. Built with HARNESS's unchanged builder through `scripts/sources-build.ts` (adds the cost meter): Wikipedia pageviews label (mainstream = first day of the year whose 7-day mean ≥ max(5 × baseline, 3,000/day), else faded), Keenable Time Machine search as of the reference date, pages captured in the 365 days before it, Verda Flash relevance judge in batches of 20, earliest 25 kept.
3. Finished by `scripts/sources-finish.ts`: place typing v2 (135 places retyped, old type kept in `typeV1`) and an independent, stricter Verda Flash re-check of every place (`agentCheck`).

## Quality
- **Agent-checked** (deepseek-4-1-flash-1017, 466 places): 16 rejected → error rate **3.4%**.
- **Human-checked**: see `data/benchmarks/trend-sources/human-check-sources.json` (50 places across the SOURCES shards, checked by Kushaal; rate reported in docs/TRACKS.md once done).

## Cost (measured)
- Build: $0.457 (Keenable $0.448, Verda $0.0091), 63 judge calls, 764s
- Check: $0.0048 (37 Verda calls)
- Not metered: a first batch attempt that crashed on Wikimedia rate limits (its Keenable reads are cached and show as $0 here).
