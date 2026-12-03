# Shard time-2024-domains-2 (track SOURCES)

Ground truth of the right places to spot past trends early, same schema as the core set ([docs/BENCHMARK-SOURCES.md](../../../../../docs/BENCHMARK-SOURCES.md)).

## Coverage
- Year labelled: **2024** · domains: ai 5, science 4, crypto 3, finance 1
- **13 trends**: 6 exploded, 7 faded
- **325 dated places** (854 candidates mined), median lead time 98 days before the reference date
- Place types: news 163, web 113, blog 39, forum 6, social 2, paper 1, github 1 — early-community types (hn, reddit, github, forum, blog, paper): 47
- Flagged `year-start-boundary` (already mainstream when the year began): none
- Flagged `low-pageviews` (peak 7-day mean < 100/day, weak label evidence): gemini-chatbot, kling
- Trends with 0 places:none

## Method
1. Candidates: `data/benchmarks/trend-sources/candidates/time-2024-domains-2.json` (resolved to canonical Wikipedia articles by `scripts/sources-candidates.py`; ids never reused).
2. Built with HARNESS's unchanged builder through `scripts/sources-build.ts` (adds the cost meter): Wikipedia pageviews label (mainstream = first day of the year whose 7-day mean ≥ max(5 × baseline, 3,000/day), else faded), Keenable Time Machine search as of the reference date, pages captured in the 365 days before it, Verda Flash relevance judge in batches of 20, earliest 25 kept.
3. Finished by `scripts/sources-finish.ts`: place typing v2 (129 places retyped, old type kept in `typeV1`) and an independent, stricter Verda Flash re-check of every place (`agentCheck`).

## Quality
- **Agent-checked** (deepseek-4-1-flash-1017, 325 places): 29 rejected → error rate **8.9%**.
- **Human-checked**: see `data/benchmarks/trend-sources/human-check-sources.json` (50 places across the SOURCES shards, checked by Kushaal; rate reported in docs/TRACKS.md once done).

## Cost (measured)
- Build: $0.303 (Keenable $0.296, Verda $0.0072), 49 judge calls, 503s
- Check: $0.0033 (26 Verda calls)
- Not metered: a first batch attempt that crashed on Wikimedia rate limits (its Keenable reads are cached and show as $0 here).
