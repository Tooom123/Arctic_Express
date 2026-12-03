"""Track SOURCES: human-checked sample of the SOURCES shards.
  python3 scripts/sources-human-check.py          # writes data/benchmarks/trend-sources/human-check-sources.json once (50 places)
  python3 scripts/sources-human-check.py --score  # human error rate once the "check" fields are filled
The sample is deterministic (sorted by URL hash) and stratified by place type, so early-community types are covered.
The checker opens each URL (or reads title/snippet) and sets "check" to "relevant" or "not_relevant": relevant = the page is
specifically about the trend and was plausibly published before the trend's reference date.
"""
import json, glob, hashlib, sys, os

OUT = "data/benchmarks/trend-sources/human-check-sources.json"
if "--score" in sys.argv:
    s = json.load(open(OUT))
    done = [p for p in s["places"] if p["check"] in ("relevant", "not_relevant")]
    bad = [p for p in done if p["check"] == "not_relevant"]
    agree = sum(1 for p in done if (p["check"] == "relevant") == (p.get("agentCheck") == "ok"))
    print(f"human-checked {len(done)}/{len(s['places'])}: {len(bad)} not relevant -> error rate {len(bad)/max(1,len(done)):.1%}; agent check agrees on {agree}/{len(done)}")
    sys.exit(0)
if os.path.exists(OUT):
    sys.exit(f"{OUT} exists (fixed sample): use --score")

trends, places = {}, []
for d in sorted(glob.glob("data/benchmarks/trend-sources/shards/time-*")):
    j = json.load(open(f"{d}/trends.json"))
    for t in j["trends"]:
        trends[t["id"]] = t
    places += [dict(p, shard=os.path.basename(d)) for p in json.load(open(f"{d}/places.json"))]
h = lambda p: hashlib.sha1(p["url"].encode()).hexdigest()
by = {}
for p in sorted(places, key=h):
    by.setdefault(p["type"], []).append(p)
# round-robin over types: every type represented, then the most common ones fill the rest
pick, i = [], 0
while len(pick) < 50 and any(by.values()):
    for t in sorted(by, key=lambda t: -len(by[t])):
        if by[t] and len(pick) < 50:
            pick.append(by[t].pop(0))
rows = [
    {
        "trendId": p["trendId"], "trendLabel": trends[p["trendId"]]["label"], "referenceDate": trends[p["trendId"]]["referenceDate"],
        "shard": p["shard"], "url": p["url"], "type": p["type"], "capturedAt": p["capturedAt"], "title": p["title"], "snippet": p["snippet"],
        "agentCheck": p.get("agentCheck"), "check": None, "note": "",
    }
    for p in pick
]
json.dump({"instructions": "For each place set check to 'relevant' or 'not_relevant' (specifically about the trend, published before its reference date). Leave note for doubts. Score: python3 scripts/sources-human-check.py --score",
           "checker": "Kushaal", "status": "pending", "places": rows}, open(OUT, "w"), indent=1)
print(f"{OUT}: {len(rows)} places from {len(set(r['shard'] for r in rows))} shards, types {sorted(set(r['type'] for r in rows))}")
