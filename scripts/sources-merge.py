"""Track SOURCES: merges per-trend builder runs (scripts/sources-lane.sh, <runs-dir>/<id>/) that are not yet in any
trend-sources file into a new shard data/benchmarks/trend-sources/shards/<batch>-<n>/ (same schema as the builder's
output; judge calls, candidates mined and measured cost are summed). Prints the shard path, or nothing if no new trend.
  python3 scripts/sources-merge.py .sources-runs/time-2023 time-2023
"""
import json, sys, glob, os, datetime

runs, batch = sys.argv[1], sys.argv[2]
root = "data/benchmarks/trend-sources"
taken = set()
for f in glob.glob(f"{root}/**/trends.json", recursive=True):
    j = json.load(open(f))
    taken |= {t["id"] for t in (j["trends"] if isinstance(j, dict) else j)}

new = []
for d in sorted(glob.glob(f"{runs}/*/")):
    tf = os.path.join(d, "trends.json")
    if not os.path.exists(tf):
        continue
    j = json.load(open(tf))
    if not j["trends"] or j["trends"][0]["id"] in taken:
        continue
    new.append(d)
if not new:
    sys.exit(0)

n = 1
while os.path.exists(f"{root}/shards/{batch}-{n}"):
    n += 1
out = f"{root}/shards/{batch}-{n}"
os.makedirs(out)
trends, places, meta = [], [], None
cost = {"keenableUsd": 0.0, "llmUsd": 0.0, "totalUsd": 0.0, "seconds": 0}
for d in new:
    j = json.load(open(os.path.join(d, "trends.json")))
    if meta is None:
        meta = {k: j[k] for k in ("year", "rule", "judgeModel") if k in j}
        meta.update(judgeCalls=0, candidatesMined=0)
    meta["judgeCalls"] += j["judgeCalls"]
    meta["candidatesMined"] += j["candidatesMined"]
    trends += j["trends"]
    places += json.load(open(os.path.join(d, "places.json")))
    cf = os.path.join(d, "cost.json")
    if os.path.exists(cf):
        c = json.load(open(cf))
        for k in cost:
            cost[k] += c.get(k, 0)
meta = {"builtAt": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), **meta, "builtBy": "track SOURCES: scripts/sources-lane.sh (one build-trend-sources.ts run per trend) + scripts/sources-merge.py"}
json.dump({**meta, "trends": trends}, open(f"{out}/trends.json", "w"), indent=1)
open(f"{out}/trends.json", "a").write("\n")
json.dump(places, open(f"{out}/places.json", "w"), indent=1)
open(f"{out}/places.json", "a").write("\n")
cost["meter"] = "src/lib/cache/cost measureCost (Keenable usage.cost + Verda token prices), summed over per-trend runs"
json.dump(cost, open(f"{out}/cost.json", "w"), indent=1)
print(out)
