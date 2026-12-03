"""Track SOURCES: Wikipedia pageviews are counted per *title*, so an article renamed after the year (e.g. "Auto-GPT" ->
"AutoGPT") looks dead under its current title and would be mislabelled "faded". For every candidate, this picks the
title (canonical or any of its redirects) with the most views over the builder's window (Jul 1 of year-1 .. Dec 31 of
year) and rewrites the candidate's "article" to it, keeping the canonical title in "canonical".
  python3 scripts/sources-titles.py <year> data/benchmarks/trend-sources/candidates/time-2023-*.json
"""
import json, sys, urllib.request, urllib.parse, concurrent.futures as cf

UA = "hindsight-benchmark-builder/0.1 (Arctic Express hackathon; research use)"
year = int(sys.argv[1])

import time
NOTFOUND = {}
def get(url):
    """JSON, NOTFOUND on 404, None when the request kept failing (never counted as 0 views)."""
    for k in range(6):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30))
        except urllib.error.HTTPError as e:
            if e.code == 404: return NOTFOUND
            time.sleep(1.5 * 2 ** k)
        except Exception:
            time.sleep(1.5 * 2 ** k)
    return None

def redirects(title):
    q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "redirects", "rdnamespace": 0, "rdlimit": "max", "titles": title.replace("_", " ")})
    j = get("https://en.wikipedia.org/w/api.php?" + q) or {}
    pages = j.get("query", {}).get("pages", {})
    return [r["title"].replace(" ", "_") for p in pages.values() for r in p.get("redirects", [])]

def views(title):
    u = f"https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/{urllib.parse.quote(title, safe='')}/monthly/{year-1}0701/{year}1231"
    j = get(u)
    if j is None: return None
    return sum(x["views"] for x in j.get("items", []))

for f in sys.argv[2:]:
    cands = json.load(open(f))
    for c in cands:
        canon = c.get("canonical", c["article"])
        titles = [canon] + redirects(canon)
        with cf.ThreadPoolExecutor(3) as ex:
            v = dict(zip(titles, ex.map(views, titles)))
        c["canonical"] = canon
        c["article"] = canon
        if v[canon] is None:
            print(f"  {c['id']}: canonical views unknown, kept {canon}"); continue
        best = max((t for t in titles if v[t] is not None), key=lambda t: v[t])
        if best != canon and v[best] > 2 * v[canon]:
            print(f"  {c['id']}: {canon} ({v[canon]}) -> {best} ({v[best]})")
            c["article"] = best
    json.dump(cands, open(f, "w"), indent=1)
    print(f, "ok")
