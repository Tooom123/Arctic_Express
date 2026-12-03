"""Track SOURCES: fixes labels broken by article renames. Wikipedia pageviews are counted per title, so a trend whose
article was renamed after its year shows ~0 views under today's title and gets a false "faded" label. For every SOURCES
trend flagged low-pageviews, this looks (gently, sequentially) for the redirect title that carried the views during
that year; when it had > 10x the views of the current title, the trend is taken out of its shard (its per-trend run is
moved to .sources-runs/_superseded/) and queued in candidates/<batch>-relabel.json with the historical title, to be
rebuilt by scripts/sources-lane.sh. Prints what it changed.
  python3 scripts/sources-relabel.py
"""
import json, glob, os, time, shutil, urllib.request, urllib.parse

UA = "hindsight-benchmark-builder/0.1 (Arctic Express hackathon; research use)"

def get(url):
    for k in range(5):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30))
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return {}
            time.sleep(3 * 2 ** k)
        except Exception:
            time.sleep(3 * 2 ** k)
    return None

def views(title, year):
    j = get(f"https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/{urllib.parse.quote(title, safe='')}/monthly/{year-1}0701/{year}1231")
    time.sleep(0.3)
    return None if j is None else sum(x["views"] for x in j.get("items", []))

BATCH = {"time-2023": "time-2023", "time-2024-domains": "time-2024-domains", "time-2025": "time-2025"}
queued = {}
for d in sorted(glob.glob("data/benchmarks/trend-sources/shards/time-*")):
    tj = json.load(open(f"{d}/trends.json"))
    year = tj.get("year", 2024)
    batch = os.path.basename(d).rsplit("-", 1)[0]
    drop = []
    for t in tj["trends"]:
        if "low-pageviews" not in (t.get("sourcesFlags") or []):
            continue
        q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "redirects", "rdnamespace": 0, "rdlimit": "max", "titles": t["article"].replace("_", " ")})
        j = get("https://en.wikipedia.org/w/api.php?" + q) or {}
        reds = [r["title"].replace(" ", "_") for p in j.get("query", {}).get("pages", {}).values() for r in p.get("redirects", [])]
        cur = views(t["article"], year)
        best, bv = None, -1
        for r in reds:
            v = views(r, year)
            if v is not None and v > bv:
                best, bv = r, v
        print(f"  {t['id']}: {t['article']} {cur} views; best redirect {best} {bv}")
        if cur is not None and best and bv > 10 * max(cur, 1):
            drop.append(t["id"])
            cand = {"id": t["id"], "label": t["label"], "article": best, "domain": t["domain"], "canonical": t["article"], "relabel": "historical title (renamed after the year)"}
            runs = f".sources-runs/{batch}"
            prev = json.load(open(f"{runs}/{t['id']}/trends.json")) if os.path.exists(f"{runs}/{t['id']}/trends.json") else None
            if os.path.exists(f"{runs}/{t['id']}"):
                os.makedirs(".sources-runs/_superseded", exist_ok=True)
                shutil.move(f"{runs}/{t['id']}", f".sources-runs/_superseded/{t['id']}")
                shutil.move(f"{runs}/{t['id']}.log", f".sources-runs/_superseded/{t['id']}.log")
            queued.setdefault(batch, []).append(cand)
    if drop:
        tj["trends"] = [t for t in tj["trends"] if t["id"] not in drop]
        json.dump(tj, open(f"{d}/trends.json", "w"), indent=1)
        places = [p for p in json.load(open(f"{d}/places.json")) if p["trendId"] not in drop]
        json.dump(places, open(f"{d}/places.json", "w"), indent=1)
        print(f"{d}: removed {drop} (to rebuild with their historical titles)")
for batch, cands in queued.items():
    f = f"data/benchmarks/trend-sources/candidates/{batch}-relabel.json"
    old = json.load(open(f)) if os.path.exists(f) else []
    json.dump(old + cands, open(f, "w"), indent=1)
    print(f, len(old + cands))
