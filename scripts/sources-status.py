"""Track SOURCES: rewrites the "## SOURCES status" section of docs/TRACKS.md from the shard files (never by hand).
  python3 scripts/sources-status.py
"""
import json, glob, os, re, datetime, subprocess

T, P, cost, checked, rejected, types = [], [], 0.0, 0, 0, {}
shards = sorted(glob.glob("data/benchmarks/trend-sources/shards/time-*"))
for d in shards:
    T += json.load(open(f"{d}/trends.json"))["trends"]
    ps = json.load(open(f"{d}/places.json"))
    P += ps
    for p in ps:
        types[p["type"]] = types.get(p["type"], 0) + 1
    if os.path.exists(f"{d}/cost.json"):
        cost += json.load(open(f"{d}/cost.json"))["totalUsd"]
    if os.path.exists(f"{d}/check.json"):
        c = json.load(open(f"{d}/check.json"))
        cost += c["checkCostUsd"]
        checked += c["placesChecked"]
        rejected += c["placesRejected"]
ex = sum(t["outcome"] == "exploded" for t in T)
years = {}
for d in shards:
    y = json.load(open(f"{d}/trends.json")).get("year", 2024)
    years[y] = years.get(y, 0) + len(json.load(open(f"{d}/trends.json"))["trends"])
early = sum(v for k, v in types.items() if k in ("hn", "reddit", "github", "forum", "blog", "paper"))
hc = json.load(open("data/benchmarks/trend-sources/human-check-sources.json"))
hdone = [p for p in hc["places"] if p["check"] in ("relevant", "not_relevant")]
hbad = sum(p["check"] == "not_relevant" for p in hdone)
human = f"{hbad}/{len(hdone)} not relevant → **{hbad/len(hdone):.1%}**" if hdone else f"pending (sample of {len(hc['places'])} places ready for Kushaal: `data/benchmarks/trend-sources/human-check-sources.json`)"
now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=2))).strftime("%H:%M EET")
block = f"""## SOURCES status

_Updated {now} by `scripts/sources-status.py` from the shard files._

- **{len(T)} trends** ({ex} exploded, {len(T)-ex} faded) and **{len(P)} dated places** in {len(shards)} shards (`data/benchmarks/trend-sources/shards/time-*`); by year: {", ".join(f"{y} {n}" for y, n in sorted(years.items()))}.
- Place types: {", ".join(f"{k} {v}" for k, v in sorted(types.items(), key=lambda x: -x[1]))}; early-community types (hn, reddit, github, forum, blog, paper): {early} ({early/max(1,len(P)):.0%}).
- Error rate, **agent-checked** (Verda Flash, stricter independent re-judge of every place): {rejected}/{checked} rejected → **{rejected/max(1,checked):.1%}**.
- Error rate, **human-checked**: {human}.
- Relabelled (article renamed after its year, rebuilt from the historical title by `scripts/sources-relabel.py`): {", ".join(c["id"] + " (" + c["article"] + ")" for f in sorted(glob.glob("data/benchmarks/trend-sources/candidates/*-relabel.json")) for c in json.load(open(f))) or "none"}.
- For scoring (HARNESS): every SOURCES place carries `agentCheck` ("ok" | "rejected"); exclude or down-weight "rejected" places. Trends flagged `sourcesFlags: ["year-start-boundary"]` were already mainstream when their year began, and `["low-pageviews"]` marks weak label evidence (e.g. an article renamed after the year).
- Cost (measured, build + check): **${cost:.2f}**; a first batch attempt that crashed on Wikimedia rate limits was not metered.
- Method and per-shard counts: each shard's README.md. Pipeline: `scripts/sources-candidates.py` → `scripts/sources-lane.sh` (HARNESS's builder, one run per trend, via `scripts/sources-build.ts` cost meter) → `scripts/sources-merge.py` → `scripts/sources-finish.ts` (typing v2, agent check, README) → `scripts/sources-human-check.py`.
"""
s = open("docs/TRACKS.md").read()
if "## SOURCES status" in s:
    s = re.sub(r"## SOURCES status\n.*?(?=\n## |\Z)", block.rstrip("\n") + "\n", s, flags=re.S)
else:
    s = s.rstrip("\n") + "\n\n" + block
open("docs/TRACKS.md", "w").write(s)
print(block)
