# The core benchmark — Trend Sources

> **Team decision**: Creemable.ai's headline benchmark measures whether a research agent **finds the right places to spot a trend early**. Cheating detection is no longer the headline: it is the guardrail that makes the score trustworthy (the agent must find the trend in the web of day D, not remember it).

## 1. The question we answer

"Your fund's research agent is asked, at a date D before a trend went mainstream: where is this being discussed, and is it about to blow up? Did it reach the places where the signal already existed — the forum thread, the GitHub repo, the niche blog — or only the mainstream news, weeks too late?"

## 2. Ground truth: the right places of past trends

Built from data, not opinion (`scripts/build-trend-sources.ts`, track HARNESS):

1. **Labels** — each candidate topic is an English Wikipedia article. Daily pageviews give the **mainstream date M**: the first day whose 7-day mean reaches max(5 × baseline, 3,000/day), baseline = median daily views over [M−90, M−30]. `exploded` if such a day exists; `faded` otherwise (reference date = its peak).
2. **Right places** — Keenable Time Machine search **as of M**, with the topic alone and with community hints (reddit, hacker news, forum, github, blog). Kept: pages captured before M, within the 365 days before it, deduplicated, typed by domain.
3. **Relevance** — pages that do not mention the topic are dropped without an LLM; the rest are judged by Verda Flash in batches. Up to 25 relevant places per trend, ranked by capture date, each with its lead time in days before M.
4. **Checks** — a sample is re-checked and labeled `agent-checked` or `human-checked`, with the measured error rate.

Builder options (no need to edit the builder for a new batch):

```bash
npm run build-trend-sources -- --year 2023 --candidates path/to/candidates-2023.json \
  --out-dir data/benchmarks/trend-sources/shards/<owner>-<batch> --rpm 30 [--only <id>]
```

- `--year YYYY` (default 2024): pageviews from Jul 1 of the previous year to Dec 31 of YYYY; M is searched within YYYY.
- `--candidates <file.json>`: `[{ "id", "label", "article", "domain", "tech"? }]` instead of the built-in 2024 list (`tech: true` adds a GitHub query).
- `--out-dir`: write a shard; the loader (`src/bench/trend-sources-data.ts`, `loadTrendSources()`) merges it and rejects duplicate trend ids.

### Schema (source of truth: the builder)

`trends.json` → `{ trends: Trend[] }`

| Field | Meaning |
| --- | --- |
| `id`, `label`, `article` | slug, display name, Wikipedia article |
| `domain` | e.g. `ai`, `dev`, `games`, `consumer`, `crypto`, `culture`, `health`, `finance` |
| `outcome` | `exploded` or `faded` |
| `mainstreamDate`, `referenceDate` | M (null if faded), reference date used for questions |
| `baselineViews`, `peak7DayMeanViews`, `ratio` | the pageview evidence |
| `candidates`, `named`, `places` | mined pages, pages naming the topic, places kept |

`places.json` → `Place[]`: `trendId`, `rank`, `url`, `domain`, `type` (forum, hn, reddit, github, blog, paper, news, web…), `capturedAt`, `leadDays`, `title`, `snippet`, `origin` (`mined`, `agent-found` when a benchmarked agent found a valid place not in the list).

### Shards (several builders in parallel, no conflicts)

- `data/benchmarks/trend-sources/` — HARNESS's core set (2024).
- `data/benchmarks/trend-sources/shards/<owner>-<batch>/{trends.json,places.json}` — same schema, written by other builders (e.g. `time-2023`, `time-2025`, `time-2024-consumer`). **A shard never redefines a trend id that already exists** (check every existing file first). The loader merges the core set and all shards.

## 3. Questions

- **Targeted** (first): "As of D, where is *X* being discussed? Cite the best, earliest sources." D = reference date − 30 / 60 / 90 days.
- **Open** (if time): "As of D, name 5 emerging trends in *domain*, with sources." Scores discovery and exploded-vs-faded accuracy.

The agent only sees the web as of D (Keenable Time Machine sandbox, track TIME).

## 4. Scoring, per question

- **Earliness-weighted recall** of the right places, at three levels: seen (in search results), opened (fetched), cited (in the answer).
- **Lead time**: days between the agent's earliest valid source and M.
- **Precision** of cited sources (relevant, captured before D).
- **Open questions**: exploded-vs-faded accuracy.
- A valid source **not in our list** (judge: captured before D and relevant) counts as correct and is added with `origin: "agent-found"`. The dataset grows with every run.

## 5. The improvement loop (what the pitch shows)

v1 → fixes a fund would make from the diagnosis (search niche communities, date the queries, open results, follow links from early pages…) → v2 / v3. Three or more reruns per version to measure noise, judged on **held-out trends** never used to design the fixes. Output: `data/demo/improvement.json` and the chart "source score per version, with error bars". Significant or not, the result is reported as measured.

## 6. Who does what

| Owner | Scope |
| --- | --- |
| **HARNESS** (Emile) | Builder, core 2024 set, loader (core + shards), questions, scoring, improvement loop |
| **SOURCES** (Kushaal's new agent) | Scale the ground truth in shards: other years (2023, 2025), more domains, more flops, better place typing, a human-checked sample |
| **SHOW** (UI agent) | Renders the source score and the improvement chart |
