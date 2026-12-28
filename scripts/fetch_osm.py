"""OpenStreetMap -> data/raw/osm.json (query in data/raw/query.txt); waits and retries when the public server is busy.
Run: python3 scripts/fetch_osm.py"""
import json, time, urllib.request, urllib.parse
from private import clean_tags
body = urllib.parse.urlencode({"data": open("data/raw/query.txt").read()}).encode()
for wait in (15, 30, 60, 120, 240, 0):
    try:
        req = urllib.request.Request("https://overpass-api.de/api/interpreter", body, {"User-Agent": "osm-city-prototype/0.1"})
        d = json.load(urllib.request.urlopen(req, timeout=240)); break
    except Exception as e:
        print("busy:", e, flush=True); time.sleep(wait)
els = [e for e in d["elements"] if e.get("tags")]
if "remark" in d or not els: raise SystemExit(d.get("remark", "empty answer"))
for e in els:                                           # 7 decimals are 1 cm: enough, and smaller in git
    for k in ("nodes", "bounds"): e.pop(k, None)
    e["tags"] = clean_tags(e["tags"])
json.dump(dict(elements=els), open("data/raw/osm.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(els), "elements")
