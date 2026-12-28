"""Land, water and main roads round the modelled area, only for the drawn map -> public/data/around.json
Run: uv run --with duckdb --with shapely python scripts/fetch_around.py"""
import json, math, urllib.parse, urllib.request
import duckdb, shapely
from shapely.geometry import LineString, Polygon, box
from shapely.ops import linemerge, unary_union
W, S, E, N = 106.90, 10.22, 107.36, 10.60
LON0, LAT0, REL = 107.083, 10.337, "2026-12-16.0"          # same axes as prepare.py
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110574
to = lambda g: shapely.transform(g, lambda c: (c - [LON0, LAT0]) * [KX, -KY])
c = duckdb.connect()
c.execute("install httpfs; load httpfs; install spatial; load spatial; set s3_region='us-west-2'; set http_retries=8; set threads=8;")
rows = c.execute(f"""select subtype, ST_AsText(ST_Intersection(geometry, ST_MakeEnvelope({W},{S},{E},{N}))) from read_parquet('s3://overturemaps-us-west-2/release/{REL}/theme=base/type=water/*.parquet')
where bbox.xmin < {E} and bbox.xmax > {W} and bbox.ymin < {N} and bbox.ymax > {S} and ST_GeometryType(geometry) in ('POLYGON','MULTIPOLYGON')""").fetchall()
frame = to(box(W, S, E, N))
water = unary_union([to(shapely.from_wkt(g)).buffer(0) for _, g in rows]).buffer(0)
inner = box(*json.loads(json.dumps(to(box(107.048, 10.318, 107.178, 10.425)).bounds)))
land = frame.difference(water).simplify(18).buffer(0)
polys = lambda g: [p for p in getattr(g, "geoms", [g]) if isinstance(p, Polygon)]
r = lambda cs: [round(v) for q in cs for v in q[:2]]
out = [[r(p.exterior.coords)] + [r(h.coords) for h in p.interiors if Polygon(h).area > 60000] for p in polys(land) if p.area > 60000]
q = f'[out:json][timeout:60];way[highway~"^(motorway|trunk|primary|secondary)$"]({S},{W},{N},{E});out geom;'
req = urllib.request.Request("https://overpass-api.de/api/interpreter", urllib.parse.urlencode({"data": q}).encode(), {"User-Agent": "osm-city-prototype/0.1"})
ways = [to(LineString([(p["lon"], p["lat"]) for p in e["geometry"]])) for e in json.load(urllib.request.urlopen(req, timeout=80))["elements"] if len(e["geometry"]) > 1]
m = linemerge(unary_union(ways).difference(inner.buffer(-20))); roads = [r(l.simplify(15).coords) for l in getattr(m, "geoms", [m]) if l.length > 150]
json.dump(dict(land=out, roads=roads), open("public/data/around.json", "w"), separators=(",", ":"))
print("water shapes", len(rows), "land", len(out), "roads", len(roads), "bytes", len(open("public/data/around.json").read()), "frame", [round(v) for v in frame.bounds])
