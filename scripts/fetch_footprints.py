"""Footprints that Overture leaves out, for scripts/missing.py -> data/raw/extra/{google,microsoft,osm,grounds}.json.gz: [[lon, lat, ...], ...] rings, with what each source says of them.
Google Open Buildings v3 with its low scores (one 1.9 GB file, only streamed), the newest Microsoft release, the OSM buildings of today; grounds are the school yards, cemeteries, barracks and so on where no house is to be guessed. Run: python3 scripts/fetch_footprints.py [google] [microsoft] [osm] [grounds]"""
import csv, gzip, io, json, math, os, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from private import clean_tags
W, S, E, N = 107.048, 10.318, 107.178, 10.425
AGENT = {"User-Agent": "osm-city-prototype/0.1"}
os.makedirs("data/raw/extra", exist_ok=True)
get = lambda u, **k: urllib.request.urlopen(urllib.request.Request(u, headers=AGENT, **k), timeout=300)
inside = lambda x, y: W < x < E and S < y < N
def save(name, rows):
    rows.sort(key=lambda r: json.dumps(r))
    with gzip.GzipFile(f"data/raw/extra/{name}.json.gz", "w", mtime=0) as z: z.write(json.dumps(rows, separators=(",", ":"), ensure_ascii=False).encode())
    print(name, len(rows), os.path.getsize(f"data/raw/extra/{name}.json.gz"), flush=True)
flat = lambda ring: [round(v, 7) for q in ring for v in q[:2]]

def google():                                           # rows: score, ring
    out = []
    with gzip.open(io.BufferedReader(get("https://storage.googleapis.com/open-buildings-data/v3/polygons_s2_level_4_gzip/317_buildings.csv.gz"), 1 << 20), "rt") as f:
        next(f)
        for l in f:
            a, b, _ = l.split(",", 2)
            if a[:3] != "10." or b[:3] != "107" or not inside(float(b), float(a)): continue
            _, _, _, score, wkt, _ = next(csv.reader([l]))
            for ring in re.findall(r"\(\(([^()]+)\)", wkt): out.append([float(score), flat([tuple(map(float, q.split())) for q in ring.split(",")])])
    save("google", out)

def microsoft():                                        # rows: score, height or -1, ring
    def key(lon, lat, z=9):
        x, y = int((lon + 180) / 360 * 2**z), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2**z)
        return "".join(str((x >> i & 1) + 2 * (y >> i & 1)) for i in range(z - 1, -1, -1))
    keys = {key(x, y) for x in (W, E) for y in (S, N)}; out = []
    links = csv.DictReader(io.StringIO(get("https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv").read().decode()))
    for r in links:
        if r["Location"] != "Vietnam" or r["QuadKey"] not in keys: continue
        print(r["QuadKey"], r["Size"], r["UploadDate"], flush=True)
        with gzip.open(io.BufferedReader(get(r["Url"]), 1 << 20), "rt") as f:
            for l in f:
                o = json.loads(l); c = o["geometry"]["coordinates"][0]
                if inside(*c[0]): out.append([o["properties"].get("confidence", -1), o["properties"].get("height", -1), flat(c)])
    save("microsoft", out)

def overpass(q, keep):                                  # rows: way or relation id, tags, ring
    for wait in (15, 30, 60, 120, 240, 0):
        try: d = json.load(get("https://overpass-api.de/api/interpreter", data=f"[out:json][timeout:180][bbox:{S},{W},{N},{E}];({q});out body geom;".encode())); break
        except Exception as e:
            if not wait: raise
            print("overpass:", e, flush=True); time.sleep(wait)
    out = []
    for e in d["elements"]:
        for g in [e["geometry"]] if e["type"] == "way" else [m["geometry"] for m in e["members"] if m["role"] == "outer" and m.get("geometry")]:
            if len(g) > 3 and g[0] == g[-1]: out.append([e["type"][0] + str(e["id"]), {k: e["tags"][k] for k in keep if k in e["tags"]}, flat([(p["lon"], p["lat"]) for p in g])])
    return out
def osm(): save("osm", [[r[0], clean_tags(r[1]), *r[2:]] for r in overpass("way[building];relation[building];", ("building", "building:levels", "height", "name", "start_date"))])
GROUND = ("amenity", "landuse", "leisure", "military", "natural", "aeroway")
def grounds(): save("grounds", overpass('wr[amenity~"^(school|kindergarten|university|college|hospital|parking|grave_yard|place_of_worship)$"];wr[landuse~"^(cemetery|military|religious|recreation_ground|construction|brownfield|greenfield|farmland|basin|reservoir|salt_pond|aquaculture)$"];wr[leisure];wr[military];', GROUND))

list(ThreadPoolExecutor(3).map(lambda n: globals()[n](), sys.argv[1:] or ["google", "microsoft", "osm", "grounds"]))
