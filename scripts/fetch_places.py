"""Named places and house numbers for scripts/match_places.mjs -> data/raw/{places,osm_places}.json
Run: uv run --with duckdb python scripts/fetch_places.py [saved-overpass-answer.json]
Only what a passer-by reads on the street is kept: name, kind, address, position. No phones, mails, links or people."""
import json, re, sys, time, unicodedata, urllib.request
import duckdb
from private import private_house

AREA = W, S, E, N = 107.048, 10.318, 107.178, 10.425     # the only place where this step knows the area; match_places.mjs takes it from the map data
REL = "2026-12-16.0"
PHONE = re.compile(r"(?:\(?\+?84\)?|(?<!\d)0)[\s.\-]?\d(?:[\s.\-]?\d){7,9}(?!\d)")
LINK = re.compile(r"\S+@\S+|https?://\S+|www\.\S+")
clean = lambda s: re.sub(r"\s+", " ", PHONE.sub("", LINK.sub("", unicodedata.normalize("NFKC", s or "")))).strip(" -|:,._") or None

c = duckdb.connect()
c.execute("install httpfs; load httpfs; set s3_region='us-west-2'")
rows = c.execute(f"""
select names.primary, basic_category, confidence, addresses[1].freeform, bbox.xmin, bbox.ymin, operating_status, sources[1].update_time
from read_parquet('s3://overturemaps-us-west-2/release/{REL}/theme=places/type=place/*.parquet')
where bbox.xmin > {W} and bbox.xmax < {E} and bbox.ymin > {S} and bbox.ymax < {N}
""").fetchall()
out = [dict(name=clean(n), cat=k, conf=round(q or 0, 2), addr=clean(a), lon=round(x, 6), lat=round(y, 6), status=s, seen=str(t or "")[:10]) for n, k, q, a, x, y, s, t in rows if clean(n) and not private_house(n)]
json.dump(sorted(out, key=lambda p: (p["lon"], p["lat"], p["name"])), open("data/raw/places.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("overture", len(out), "with address", sum(bool(p["addr"]) for p in out))

KEEP = ["name", "name:vi", "brand", "shop", "amenity", "tourism", "office", "craft", "leisure", "healthcare", "building", "building:levels", "cuisine", "disused:shop", "disused:amenity"]
q = f"""[out:json][timeout:120][bbox:{S},{W},{N},{E}];
(nwr["addr:housenumber"];nwr[name][shop];nwr[name][amenity];nwr[name][tourism];nwr[name][office];nwr[name][craft];nwr[name][leisure];nwr[name][healthcare];nwr[name][building];);
out tags center;"""
req = urllib.request.Request("https://overpass-api.de/api/interpreter", data=q.encode(), headers={"User-Agent": "osm-city-prototype/0.1"})
def overpass():
    for wait in (15, 30, 60, 120, 0):                         # the public server is often busy
        try: return json.load(urllib.request.urlopen(req, timeout=180))
        except OSError as e:
            if not wait: raise
            print("overpass:", e, "- again in", wait, "s"); time.sleep(wait)
els = []
for e in (json.load(open(sys.argv[1])) if len(sys.argv) > 1 else overpass())["elements"]:
    t, p = e["tags"], e.get("center", e)
    if private_house(t.get("name"), t): t = {k: v for k, v in t.items() if not k.startswith(("name", "addr:"))}
    els.append(dict(id=f'{e["type"][0]}{e["id"]}', lon=p["lon"], lat=p["lat"], no=t.get("addr:housenumber"), street=t.get("addr:street"),
                    tags={k: clean(t[k]) for k in KEEP if t.get(k)}))
json.dump(sorted(els, key=lambda e: e["id"]), open("data/raw/osm_places.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("osm", len(els), "with number", sum(bool(e["no"]) for e in els))
