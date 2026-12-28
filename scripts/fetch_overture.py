"""Overture buildings -> data/raw/overture.json.gz, sorted by id. prepare.py writes data/raw/building_ids.json.gz to find them again.
Run: uv run --with duckdb python scripts/fetch_overture.py"""
import duckdb, gzip, json, os
from collections import Counter
from private import private_house
W, S, E, N = 107.048, 10.318, 107.178, 10.425
# the one part that holds this area, found through stac.overturemaps.org/<release>/buildings/building/collection.json
PART = "2026-12-16.0/theme=buildings/type=building/part-00346-dd5292bf-96d9-5d7b-87c7-31c6f4b40996-c000.zstd.parquet"
c = duckdb.connect()
c.execute("install httpfs; load httpfs; install spatial; load spatial; set s3_region='us-west-2'; set http_retries=10; set http_timeout=120; set threads=8;")
rows = c.execute(f"""
select id, height, num_floors, sources[1].dataset, names.primary, ST_AsGeoJSON(geometry)
from read_parquet('s3://overturemaps-us-west-2/release/{PART}')
where bbox.xmin > {W} and bbox.xmax < {E} and bbox.ymin > {S} and bbox.ymax < {N}
order by id
""").fetchall()
cut = lambda v: [cut(q) for q in v] if isinstance(v, (list, tuple)) else round(v, 7)      # 1 cm
out = []
for i, h, f, s, n, g in rows:
    g = json.loads(g); o = dict(id=i, height=h, floors=f, src=s, name=None if private_house(n) else n, geom=dict(type=g["type"], coordinates=cut(g["coordinates"])))
    out.append({k: v for k, v in o.items() if v is not None})
with gzip.GzipFile("data/raw/overture.json.gz", "w", mtime=0) as z: z.write(json.dumps(out, ensure_ascii=False, separators=(",", ":")).encode())
print(len(out), Counter(o["src"] for o in out), "with height", sum("height" in o for o in out), "floors", sum("floors" in o for o in out), os.path.getsize("data/raw/overture.json.gz"))
