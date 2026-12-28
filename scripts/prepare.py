"""Raw OSM + Overture + DEM -> public/data/{world.json,height.bin,far.bin,t/i_j.json}, data/raw/{building_ids,prepared}.json.gz; then scripts/rebuild.sh
Run: uv run --with numpy --with scipy --with pillow --with shapely --with pyproj python scripts/prepare.py
World axes: x = east, y = up, z = south, metres from ORIGIN."""
import glob, gzip, json, math, os, random, subprocess, zlib
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, label, maximum
from scipy.spatial import cKDTree
import shapely
from pyproj import Transformer
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import polygonize, unary_union, linemerge
from shapely.strtree import STRtree
from widths import CLASS, STREET, widths
from missing import missing
from walls import rows
from reviewed_houses import correct

W, S, E, N = 107.048, 10.318, 107.178, 10.425
LON0, LAT0 = 107.083, 10.337
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110574
STEP = 10
rnd = random.Random(7)
P = lambda lon, lat: ((lon - LON0) * KX, -(lat - LAT0) * KY)
TILE, SCALE = 500, .01
x1, z1 = P(E, S); (x0, _), (_, z0) = P(107.062, S), P(0, 10.356)      # grid nodes stay where the first, smaller map had them,
x0 -= math.ceil((x0 - P(W, S)[0]) / STEP) * STEP; z0 -= math.ceil((z0 - P(W, N)[1]) / STEP) * STEP      # so the old ground keeps its heights
nx, nz = int((x1 - x0) / STEP) + 1, int((z1 - z0) / STEP) + 1
area = box(x0, z0, x0 + (nx - 1) * STEP, z0 + (nz - 1) * STEP)

els = json.load(open("data/raw/osm.json"))["elements"]
line = lambda g: [P(p["lon"], p["lat"]) for p in g]
byid = {e["id"]: e for e in els}

# --- land: whatever lies to the left of an OSM coastline way (the OSM rule), inside a frame a little larger than the map
tag = lambda e, k: e.get("tags", {}).get(k)
frame = area.buffer(300, join_style="mitre")
coast = [LineString(line(e["geometry"])) for e in els if tag(e, "natural") == "coastline"]
faces = list(polygonize(unary_union([frame.exterior] + [c.intersection(frame.buffer(1)) for c in coast]))); vote = [0] * len(faces); ftree = STRtree(faces)
for c in coast:
    q = np.array(c.coords); d = np.diff(q, axis=0); mid = (q[:-1] + q[1:]) / 2; nrm = np.c_[d[:, 1], -d[:, 0]] / np.hypot(*d.T)[:, None] * .05
    for side, sign in ((nrm, 1), (-nrm, -1)):           # z points south, so left of (dx, dz) is (dz, -dx)
        for _, f in ftree.query(shapely.points(mid + side), predicate="within").T: vote[f] += sign
land = unary_union([f for f, v in zip(faces, vote) if v > 0])
shore = unary_union(coast).intersection(frame)

def shape(e):
    if e["type"] == "way":
        g = line(e.get("geometry", []))
        return Polygon(g).buffer(0) if len(g) > 3 and g[0] == g[-1] else None
    if e["type"] == "relation":
        ways = lambda r: unary_union(list(polygonize(unary_union([LineString(line(m["geometry"])) for m in e["members"] if m.get("geometry") and m["role"] == r and len(m["geometry"]) > 1] or [LineString()]))))
        return ways("outer").difference(ways("inner"))
def polys(g):                                           # simple rings only: a polygon with holes is cut through them
    out = []
    for p in getattr(g, "geoms", [g]):
        if not isinstance(p, Polygon) or p.area <= 4: continue
        if not p.interiors: out.append(p); continue
        a, b, c, d = p.bounds; m = Polygon(p.interiors[0]).centroid
        for half in ((box(a, b, m.x, d), box(m.x, b, c, d)) if c - a > d - b else (box(a, b, c, m.y), box(a, m.y, c, d))): out += polys(p.intersection(half))
    return out

# --- terrain
Z = 14
dem = np.block([[np.asarray(Image.open(f"data/raw/dem_{Z}_{x}_{y}.png").convert("RGB")).astype(float) @ [256, 1, 1/256] - 32768
                 for x in range(13063, 13070)] for y in range(7713, 7720)])
gx, gz = np.meshgrid(x0 + np.arange(nx) * STEP, z0 + np.arange(nz) * STEP)
lon, lat = LON0 + gx / KX, np.radians(LAT0 - gz / KY)
px = ((lon + 180) / 360 * 2**Z - 13063) * 256 - .5
py = ((1 - np.arcsinh(np.tan(lat)) / math.pi) / 2 * 2**Z - 7713) * 256 - .5
raw = map_coordinates(dem, [py, px], order=1, mode="nearest")
fine, flat = gaussian_filter(raw, 1.5), gaussian_filter(raw, 9)
hills, _ = label(flat > 8); top_ = maximum(flat, hills, range(hills.max() + 1)); real = (np.asarray(top_) > 30)[hills] & (hills > 0)
t = np.clip((flat - 8) / 14, 0, 1) * real             # radar DEM includes rooftops: flatten the plain, keep only what rises to a hill
h = fine * t + np.clip(flat * .55, 2.5, 7) * (1 - t)
# The radar cannot tell a road at the foot of a hill from the slope above it. Where rides measured the road, the ground takes that height at the road and returns to its own over 120 m.
for road in json.load(open("data/raw/road_heights.json"))["roads"]:
    q = np.array([[(o - LON0) * KX, (LAT0 - a) * KY, y] for o, a, y in road["points"]]); s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, :2], axis=0).T))]
    q = np.c_[[np.interp(np.arange(0, s_[-1], 4), s_, q[:, k]) for k in range(3)]].T; end = np.minimum(np.arange(len(q)), np.arange(len(q))[::-1]) * 4
    now = map_coordinates(h, [(q[:, 1] - z0) / STEP, (q[:, 0] - x0) / STEP], order=1); shift = (q[:, 2] - now) * np.clip(end / 40, 0, 1)
    d_, i_ = cKDTree(q[:, :2]).query(np.c_[gx.ravel(), gz.ravel()], distance_upper_bound=120); near = np.isfinite(d_); d_, i_ = d_[near], i_[near]
    w_ = np.clip((120 - d_) / 106, 0, 1); w_ = w_ * w_ * (3 - 2 * w_); old = h.ravel()[near]; new = old + shift[i_] * w_; y_ = now[i_] + shift[i_]
    h.ravel()[near] = np.where(shift[i_] < 0, np.maximum(new, np.minimum(old, y_)), np.minimum(new, np.maximum(old, y_)))   # never dig below the road, never pile above it
shapely.prepare(land)
within = lambda g: (shapely.prepare(g), shapely.contains_xy(g, gx, gz))[1]
def dist(g, most):                                    # distance of every grid node to the lines of g, exact below `most`
    segs = [LineString(q) for l in getattr(g, "geoms", [g]) if not l.is_empty for r in ([l] if isinstance(l, LineString) else [l.exterior, *l.interiors]) for q in zip(r.coords[:-1], r.coords[1:])]
    out = np.full(gx.size, float(most)); a, b, c, d = g.bounds
    near = np.flatnonzero(((gx > a - most) & (gx < c + most) & (gz > b - most) & (gz < d + most)).ravel())
    (i, _), v = STRtree(segs).query_nearest(shapely.points(gx.ravel()[near], gz.ravel()[near]), max_distance=most, return_distance=True, all_matches=False)
    out[near[i]] = v; return out.reshape(gx.shape)
# rivers, canals, ponds and lakes: real holes down to the sea level where the land is low, only painted on the hills
KW = {"natural": ("water",), "landuse": ("reservoir",)}
bodies = [g for e in els if any(tag(e, k) in v for k, v in KW.items()) and (g := shape(e)) is not None and not g.is_empty]
channels = [(LineString(line(e["geometry"])), float(tag(e, "width") or (12 if tag(e, "waterway") == "river" else 8)) / 2) for e in els
            if tag(e, "waterway") in ("river", "canal") and not tag(e, "tunnel") and e["type"] == "way" and len(e["geometry"]) > 1]
bodies += [l.buffer(r) for l, r in channels]
bodies = unary_union(bodies).intersection(frame).intersection(land)
def level(g):                                         # raw terrain at the middle of a polygon
    q = g.representative_point(); return float(map_coordinates(flat, [[(q.y - z0) / STEP], [(q.x - x0) / STEP]], order=1, mode="nearest")[0])
dug = unary_union([p for p in getattr(bodies, "geoms", [bodies]) if p.area > 1500 and level(p) < 11])
dug = unary_union([dug] + [q for l, r in channels if r < 5.5 and dug.intersects(l) for q in [l.intersection(dug).buffer(5.5)]])      # at least one grid step wide, or the bed breaks up
rim = dug.buffer(3); mouth = shore.intersection(rim)  # where a river meets the sea the coastline runs over open water: no bank there
sd = dist(shore.difference(rim), 400) * np.where(within(land), 1, -1)
h = np.where(sd > 0, np.minimum(np.maximum(h, 2.5), .3 + sd * np.where(raw > 12, .8, .09)), np.maximum(sd * .07, -14))
if not mouth.is_empty: h = np.where(sd > 0, h, np.maximum(h, -2.5 - dist(mouth, 400) * .06))      # the river bed deepens slowly into the sea
wet = unary_union([g for e in els if tag(e, "natural") == "wetland" and (g := shape(e)) is not None]).intersection(land).difference(dug)
wd, marsh = dist(dug.boundary.difference(shore.buffer(3)), 120), within(wet)
h = np.where(marsh, np.minimum(h, np.maximum(.6, 2.5 - dist(wet, 60) * .12)), h)
h = np.where(sd > 0, np.where(within(dug), -np.clip(wd * .1, .5, 3), np.where(wd < 120, np.minimum(h, .3 + wd * .2), h)), h)
# Hòn Bà is a rocky hill that the 30 m DEM misses: raise it to a summit at the temple, as in photos
isle = Polygon(line(byid[121194575]["geometry"])).buffer(0); top = Polygon(line(byid[221906193]["geometry"])).centroid
on = within(isle); edge = dist(isle, 400); far = np.hypot(gx - top.x, gz - top.y)
h = np.where(on, 1 + 20 * (edge / (edge + far + 1e-6)) ** .8, h)
# The old quarry in the south-east face of Núi Nhỏ: the 30 m DEM smears its two walls into one even slope. Brow and foot keep their
# heights; between them the ground falls in two steps, along the cliff lines and the bare rock of OSM.
quarry = Polygon(line(byid[788324497]["geometry"])).buffer(0); brow = LineString(line(byid[235599230]["geometry"]))
face = quarry.difference(Polygon(line(byid[1587203245]["geometry"])).buffer(0))
foot = LineString([(450, 1070), (441, 1091), (422, 1120), (396, 1165), (379, 1193), (372, 1228), (350, 1255), (317, 1283), (297, 1283), (255, 1310), (229, 1320)])
on, h0 = within(face) & (gz > 1062), h.copy()
for j, i in zip(*np.nonzero(on)):
    q = Point(gx[j, i], gz[j, i]); a, b = (l.interpolate(l.project(q)) for l in (brow, foot)); da, db = q.distance(a), q.distance(b)
    ya, yb = (float(map_coordinates(h0, [[(k.y - z0) / STEP], [(k.x - x0) / STEP]], order=1)[0]) for k in (a, b))
    if ya > yb + 5: h[j, i] = yb + (ya - yb) * np.interp(da / (da + db + 1e-6), (0, .05, .2, .48, .62, 1), (1, .96, .44, .38, .07, 0)); h[j, i] = h0[j, i] + (h[j, i] - h0[j, i]) * np.clip((q.y - 1062) / 60, 0, 1)      # the wall runs out toward the north
print("quarry nodes", int(on.sum()), "largest change", round(float(abs(h - h0).max()), 1), "steepest", round(float(np.hypot(*np.gradient(h, STEP))[on].max()), 2))
shapely.prepare(dug)
print("isle bounds", [round(v) for v in isle.bounds], "summit", round(top.x), round(top.y), "edge", round(isle.exterior.distance(top)), "h", h[on].max())
# hand-modelled landmarks: level the ground under them and keep generated buildings out (pad radius, clear radius)
LANDMARK = {235008112: ("christ", 20, 32), 229301316: ("lighthouse", 14, 18), 220753354: ("bachdinh", 18, 3), 221906193: ("honba", 3, 25)}
marks = {v[0]: Polygon(line(byid[k]["geometry"])) for k, v in LANDMARK.items()}
v = marks["bachdinh"].centroid; ca, sa = math.cos(-.617), math.sin(-.617)      # villa terraces, same turn as main.js
grounds = Polygon([(v.x + a * ca + b * sa, v.y - a * sa + b * ca) for a, b in ((-24, -19), (24, -19), (24, 33), (-24, 33))])
clear = unary_union([marks[n].buffer(c) for n, _, c in LANDMARK.values()] + [grounds])
for n, pad, _ in LANDMARK.values():
    m = marks[n].centroid; d = np.hypot(gx - m.x, gz - m.y)
    lvl = float(map_coordinates(h, [[(m.y - z0) / STEP], [(m.x - x0) / STEP]], order=1)[0])
    k = np.clip((pad + 22 - d) / 14, 0, 1) if n != "honba" else np.clip((20 - d) / 8, 0, 1) * (sd > 0); h = h * (1 - k) + lvl * k
# --- Bãi Sau seafront as rebuilt in 2025: a flat ribbon between Thùy Vân and the seawall, in (s, d) = along the wall, inland from it
TOP = 4.4                                             # paving level of park and square
new = json.load(open("data/raw/baisau.json"))["elements"]
O, AX, AZ = np.array([1559.5, -931]), np.array([.596, -.803]), np.array([.803, .596])      # Tam Thắng square: +x along shore, +z to sea
sq = lambda x, z: tuple(O + AX * x + AZ * z)
square = Polygon([sq(x, z) for x, z in ((-109, -50), (109, -50), (109, 31), (96, 32), (87, 22), (67, 22), (58, 32), (25, 32), (8, 47.5),
                                        (-8, 47.5), (-25, 32), (-58, 32), (-67, 22), (-87, 22), (-96, 32), (-109, 31))])
tv = [g if g[0][1] > g[-1][1] else g[::-1] for e in new if e["tags"].get("name") == "Thùy Vân" and e["id"] != 1554296480 for g in [line(e["geometry"])]]
kerb = LineString([q for g in sorted(tv, key=lambda g: -g[0][1]) for q in g]).simplify(1)
WALL = [[(613, 741), (647, 678), (690, 592), (733, 482), (774, 390), (812, 330), (842, 290), (866, 215), (899, 150), (962, 3), (1003, -57), (1093, -202), (1223, -414),
         (1263, -484), (1295, -519), (1374, -642), (1408, -690), (1453, -745), sq(-139, 31), sq(-109, 31)],
        [sq(109, 31), sq(139, 31), (1764, -1175), (1927, -1395), (1990, -1470), (2013, -1492), (2101, -1599), (2140, -1640), (2180, -1682), (2226, -1743), (2262, -1784)]]
def ribbon(w):
    l = LineString(w); n = int(l.length / 8); q = np.array([l.interpolate(i / n, normalized=True).coords[0] for i in range(n + 1)])
    ext = np.vstack([2 * q[0] - q[12:0:-1], q, 2 * q[-1] - q[-2:-14:-1]]); q = gaussian_filter(ext, (2.2, 0))[12:-12]
    t_ = np.gradient(q, axis=0); t_ /= np.hypot(*t_.T)[:, None]; nrm = np.c_[t_[:, 1], -t_[:, 0]]      # inland
    wid = []
    for a, m in zip(q, nrm):
        x = LineString([a, a + m * 160]).intersection(kerb); wid.append(Point(a).distance(x) - 11.5 if not x.is_empty else np.nan)
    wid = np.array(wid); ok = ~np.isnan(wid); wid = np.interp(np.arange(len(wid)), np.flatnonzero(ok), wid[ok])
    wid = gaussian_filter(wid, 1.2, mode="nearest"); s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    return q, nrm, wid, s_
ribbons = [ribbon(w) for w in WALL]
rpoly = [Polygon(np.vstack([q, (q + m * w[:, None])[::-1]])).buffer(0) for q, m, w, _ in ribbons]
park = unary_union([r.buffer(1) for r in rpoly] + [square]).buffer(0)
seaside = unary_union([Polygon(np.vstack([q, (q - m * 260)[::-1]])).buffer(0) for q, m, _, _ in ribbons] + [Polygon([sq(-109, 0), sq(109, 0), sq(109, 300), sq(-109, 300)])]).difference(park)
on, sea_ = within(park), within(seaside); dpark = np.where(on, 0, dist(park, 80))
land_side = ~on & ~sea_ & (dpark < 75)
h = np.where(land_side, h + (TOP - .15 - h) * np.clip((75 - dpark) / 45, 0, 1), h)
wallside = dist(unary_union([LineString(q) for q, *_ in ribbons] + [LineString([sq(-109, 31), sq(0, 47), sq(109, 31)])]), 80)
h = np.where(on, np.where((wallside > 13), TOP - .35, 1.2), h)
h = np.where(sea_ & (sd > 0), np.minimum(h, .15 + sd * .012), h)
def to_sd(g):                                         # world line -> per ribbon [(s, d), ...], broken where it leaves the ribbon
    l = LineString(g); g = [l.interpolate(v).coords[0] for v in np.arange(0, l.length, 4)] + [g[-1]]; runs = []
    for k, (q, m, w, s_) in enumerate(ribbons):
        run = []
        for p_ in g:
            v = np.array(p_) - q; along = v[:, 0] * m[:, 1] * -1 + v[:, 1] * m[:, 0]; i = int(np.argmin(np.hypot(*v.T)))
            d_ = float(v[i] @ m[i]); s0 = float(s_[i] + along[i] * SG)
            if -6 < d_ < w[i] + 6 and np.hypot(*v[i]) < 160 and -8 < s0 < s_[-1] + 8: run += [round(s0, 1), round(d_, 1)]
            else:
                if len(run) > 3: runs.append([k, run])
                run = []
        if len(run) > 3: runs.append([k, run])
    return runs
SG = 1                                                # tangent = (-n.z, n.x) -> checked below
assert np.allclose(np.c_[-ribbons[0][1][:, 1], ribbons[0][1][:, 0]][5] @ (ribbons[0][0][6] - ribbons[0][0][5]) > 0, True)
walks, plazas = [], []
for e in new:
    t_ = e["tags"]
    if e["id"] < 1575000000 or t_.get("footway") in ("crossing", "sidewalk") or t_.get("tourism"): continue
    g = line(e["geometry"])
    if t_.get("area") == "yes": plazas += to_sd(g + [g[0]])
    else: walks += [[k, r, 6 if len(g) > 14 else 3] for k, r in to_sd(g)]
# structures: name, world anchor, half sizes kept free of trees; "turn" faces local +z to the sea
FEATURES = [("loop", 1312, -585, 61, 18), ("shell", 1200, -446, 36, 18), ("arbor", 1123, -300, 31, 6), ("skate", 1926, -1432, 36, 17), ("wave", *sq(160, 5), 14, 9),
            ("arbor", 1792, -1262, 31, 6), ("wave", *sq(-160, 5), 14, 9), ("whale", 818, 303, 7, 5)]
feats, fbox = [], []
for name, x, z, a, b in FEATURES:
    q, m, w, _ = ribbons[0 if z > -931 else 1]; i = int(np.argmin(np.hypot(*(q - [x, z]).T))); n_ = m[i]; t_ = np.array([-n_[1], n_[0]]); c0 = np.array([x, z])
    feats.append([name, round(x, 1), round(z, 1), round(math.atan2(-n_[0], -n_[1]), 3)])
    fbox.append(Polygon([c0 + t_ * i_ * a + n_ * j_ * b for i_, j_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))
lots = [Polygon(line(e["geometry"])).buffer(0) for e in new if e["id"] in (1576259085, 1576259086)]        # paved squares across the road
clear = unary_union([clear, park.buffer(3), seaside] + lots)
def ground(x, z):                                       # after the roads below have been banked up
    return float(map_coordinates(h, [[(z - z0) / STEP], [(x - x0) / STEP]], order=1, mode="nearest")[0])

# --- land cover
KIND = {"wood": "wood", "forest": "wood", "scrub": "scrub", "grass": "grass", "grassland": "grass", "meadow": "grass", "greenfield": "grass",
        "park": "grass", "garden": "grass", "flowerbed": "grass", "orchard": "scrub", "beach": "sand", "shingle": "sand", "bare_rock": "rock", "scree": "rock",
        "heath": "scrub", "sand": "sand", "cemetery": "grass", "golf_course": "grass", "farmland": "grass", "plant_nursery": "scrub", "swimming_pool": "water", "pitch": "pitch", "construction": "dirt", "brownfield": "dirt"}
r1 = lambda cs: [round(v, 1) for c in cs for v in c[:2]]
cover = {}
for e in els:
    k = next((KIND[v] for key in ("natural", "leisure", "landuse") if (v := e.get("tags", {}).get(key)) in KIND), None)
    if k and (g := shape(e)) is not None:
        g = g.intersection(area)
        if k not in ("sand", "water"): g = g.intersection(land).difference(bodies)
        cover.setdefault(k, []).extend(polys(g))
cover["water"] += polys(bodies.intersection(area).simplify(.3))
tidal = [g for e in els if tag(e, "wetland") == "tidalflat" and (g := shape(e)) is not None]
cover["sand"] += [q for g in tidal for q in polys(g.intersection(area).difference(bodies))]
cover["mangrove"] = polys(wet.difference(unary_union(tidal)).intersection(area).simplify(.3))
air = {"runway": 45, "taxiway": 18}
paved = [LineString(line(e["geometry"])).buffer(float((tag(e, "width") or str(air[tag(e, "aeroway")])).split()[0]) / 2, cap_style="flat") for e in els
         if tag(e, "aeroway") in air and e["type"] == "way" and e["geometry"][0] != e["geometry"][-1]]
paved += [g for e in els if tag(e, "aeroway") in ("apron", "runway", "taxiway", "helipad") and (g := shape(e)) is not None]
cover["paved"] = polys(unary_union(paved).intersection(area).simplify(.2))

# --- roads
# footprints first: their fronts limit how wide a road can be
feet = []
for b in json.load(gzip.open("data/raw/overture.json.gz")):
    for part in [b["geom"]["coordinates"]] if b["geom"]["type"] == "Polygon" else b["geom"]["coordinates"]:
        p = Polygon([P(*c[:2]) for c in part[0]]).buffer(0).simplify(.4)
        if isinstance(p, Polygon) and p.area >= 12 and area.contains(p) and land.contains(p.centroid) and not dug.contains(p.centroid): feet.append((b, p))
rways = [(e, LineString(line(e["geometry"]))) for e in els if e["type"] == "way" and tag(e, "highway") in CLASS and tag(e, "area") != "yes" and len(e["geometry"]) > 1]
RW, why = widths([(e["tags"], l) for e, l in rways], [p for _, p in feet])
PIERS = {790529377, 235006085}                          # untagged ways that run along a mapped pier
roads, rshapes, bridges, banks, piers, dikes, tidal = [], [], [], [], [], [], []       # tidal: only dry at low tide, so no bridge (rocks out to Hòn Bà)
offland = unary_union([frame.difference(land), dug]); shapely.prepare(offland); shapely.prepare(bodies); shapely.prepare(wet)
BANKS = {245260736, 1351442633, 1374669416, 891746976, 934213260, 244952820, 525121604}      # over water without a bridge tag; aerial pictures show dams, quays and a jetty
raised, lanes_ = [], []                                # lanes_: carriageways that must stay free of houses: (class, centre line, width)
for (e, l), w_ in zip(rways, RW):
    t_ = e["tags"]; c = t_["highway"]
    if c in STREET and t_.get("tunnel") != "building_passage" and t_.get("covered") != "yes": lanes_.append((c, l, w_))
    span = tag(e, "bridge") not in (None, "no") or tag(e, "man_made") == "bridge"
    cl = l.intersection(area); parts = [l] if area.contains(l) else [p for p in getattr(cl, "geoms", [cl]) if isinstance(p, LineString) and p.length > 1]
    for p in parts:                                 # cut at the edge of the map
        if e["id"] in BANKS: raised.append((p, w_))
        elif span and (offland.intersects(p) or bodies.intersects(p)): bridges.append(len(roads))
        elif w_ >= 3.5 and not span and tag(e, "tunnel") != "yes" and (dug.distance(p) < 15 or wet.intersects(p)): banks.append((p, w_))
        if t_.get("man_made") == "pier" or e["id"] in PIERS: piers.append(len(roads))
        if t_.get("name", "").startswith("Đê "): dikes.append(len(roads))
        if e["id"] == 221906223: tidal.append(len(roads))
        roads.append([c, w_, r1(p.coords)]); rshapes.append(p.buffer(w_ / 2 + 1.5))
# a road through mangrove or over a small culvert runs on a bank
low = (wd < 25) | marsh; bank = np.zeros_like(low); inwater = within(dug)
for p, w_ in banks:
    a, b, c, d = p.bounds; i0, i1, j0, j1 = (max(0, int(v)) for v in ((a - x0) / STEP - 2, (c - x0) / STEP + 4, (b - z0) / STEP - 2, (d - z0) / STEP + 4))
    q = np.s_[j0:j1, i0:i1]; g = shapely.points(gx[q], gz[q]); over = p.intersection(bodies)
    bank[q] |= shapely.dwithin(g, p, w_ / 2 + 9) & ~inwater[q]
    if not over.is_empty: bank[q] |= shapely.dwithin(g, over, w_ / 2 + 7)      # fill the water only where the road crosses it, not along a quay
h = np.where(bank & low & (sd > 0), np.maximum(h, 1.6), h)
for p, w_ in raised:                                    # low earth banks: every ground triangle under the road gets dry corners
    strip = p.buffer(w_ / 2 + .5); a, b, c, d = strip.bounds
    for j in range(int((b - z0) / STEP), min(int((d - z0) / STEP) + 1, nz - 1)):
        for i in range(int((a - x0) / STEP), min(int((c - x0) / STEP) + 1, nx - 1)):
            for t_ in (((j, i), (j, i + 1), (j + 1, i)), ((j + 1, i + 1), (j + 1, i), (j, i + 1))):
                if strip.intersects(Polygon([(gx[q], gz[q]) for q in t_])):
                    for q in t_: h[q] = max(h[q], 1.2)
dips, deck = 0, {*bridges, *piers, *dikes, *tidal}
for k, (_, w_, q) in enumerate(roads):                  # small dips where a road only brushes the water; beaches stay as they are
    if k in deck: continue
    l = LineString(np.reshape(q, (-1, 2))); wetspot = [p for p in (l.interpolate(v) for v in np.arange(0, l.length + 1, 2)) if ground(p.x, p.y) < .35 and p.distance(shore) > 30]
    dips += bool(wetspot)
    for p in wetspot: i, j = int((p.x - x0) / STEP), int((p.y - z0) / STEP); h[j:j + 2, i:i + 2] = np.maximum(h[j:j + 2, i:i + 2], .5)
H16 = np.round(h / SCALE).astype("<i2"); H16.tofile("public/data/height.bin")

# --- buildings
# measured heights (Google Open Buildings 2.5D, satellite, 2023), sampled inside each footprint
hz = np.load("data/raw/heights.npz"); HH, HP, (hx, hy, hr) = hz["height"] / 4, hz["presence"] / 255, hz["origin"]
utm = Transformer.from_crs("EPSG:4326", "EPSG:32648", always_xy=True)
def measured(p):
    a, b, c, d = p.bounds; s = max(1.5, math.sqrt(p.area) / 14)
    qx, qz = (v.ravel() for v in np.meshgrid(np.arange(a + s / 2, c, s), np.arange(b + s / 2, d, s)))
    k = shapely.contains_xy(p, qx, qz)
    if k.sum() < 3: return None
    e, n = utm.transform(LON0 + qx[k] / KX, LAT0 - qz[k] / KY)
    j, i = ((e - hx) / hr).astype(int), ((hy - n) / hr).astype(int)
    ok = (i >= 0) & (j >= 0) & (i < HH.shape[0]) & (j < HH.shape[1]); v, q = HH[i[ok], j[ok]], HP[i[ok], j[ok]]
    v = v[(q > .25) & (v > 1.5)]
    return float(np.percentile(v, 70)) if len(v) >= max(2, .25 * k.sum()) else None
# nothing but traffic on a carriageway: footprints there are cut back to the kerb, or left out when the road runs through a small one or covers most of it
KERB = .3
strips = [l.buffer(w / 2 + KERB, cap_style="flat") for _, l, w in lanes_]; stree = STRtree(strips); cleared, doubt = dict(removed=0, trimmed=0, sliver=0), []
hits = lambda p: len(stree.query(p, predicate="intersects")) > 0
def seen(g):                                            # share of g that the satellite saw built over in 2023
    a, b, c, d = g.bounds; q = np.stack(np.meshgrid(np.arange(a, c + 1, 1.), np.arange(b, d + 1, 1.)), -1).reshape(-1, 2); q = q[shapely.contains_xy(g, *q.T)]
    if not len(q): return 0.
    e, n = utm.transform(LON0 + q[:, 0] / KX, LAT0 - q[:, 1] / KY); return float((HP[np.clip(((hy - n) / hr).astype(int), 0, HP.shape[0] - 1), np.clip(((e - hx) / hr).astype(int), 0, HP.shape[1] - 1)] > .5).mean())
def offroad(b, p, ht):                                  # what is left of a footprint, in one or more pieces, and what was done to it
    k = stree.query(p, predicate="intersects")
    if not len(k): return [p], None
    road = unary_union([strips[i] for i in k]); over = p.intersection(road); share = over.area / p.area; through = max([lanes_[i][1].intersection(p).length for i in k if lanes_[i][2] >= 5], default=0)
    left = p.difference(road).buffer(-.8, join_style="mitre").buffer(.8, join_style="mitre").intersection(p.difference(road))      # no thin tongues
    parts = [q for g in getattr(left, "geoms", [left]) if isinstance(g, Polygon) for q in [g.simplify(.15)] if isinstance(q, Polygon) and q.area >= 14 and not q.minimum_rotated_rectangle.buffer(-1).is_empty]
    parts = [q for q in sorted(parts, key=lambda q: -q.area) if q.area >= 40 or q.area > .4 * p.area or q.area == max(v.area for v in parts)]
    what = "removed" if share > .5 or through > 2 and p.area < 250 else "trimmed" if parts else "sliver"
    if (p.area > 250 or b.get("name")) and (what != "trimmed" or through > 2 or share > .25):
        c_ = p.centroid; doubt.append((what, b.get("name"), b["src"], round(p.area), round(ht), round(share, 2), "built", round(seen(over), 2), lanes_[k[0]][0], round(c_.x), round(c_.y)))
    return (parts if what == "trimmed" else []), what
check = []
out, bshapes, stats = [], [], dict(known=0, measured=0, guessed=0)
wood, sand = (unary_union(cover.get(k, [])) for k in ("wood", "sand")); [shapely.prepare(g) for g in (wood, sand, clear, area)]
ids, farbox = [], []
for b, p in feet:
    if clear.intersects(p): continue
    rng = random.Random(zlib.crc32(b["id"].encode()))
    if b.get("height") or b.get("floors"):
        ht = b.get("height") or b["floors"] * 3.3; stats["known"] += 1
        if (m := measured(p)): check.append((ht, m))
    elif (m := measured(p)):
        ht = max(m, 3.2); stats["measured"] += 1
    else:                                           # no survey data: plausible storeys from footprint
        a = p.area
        fl = rng.choices([1, 2, 3, 4, 5], [2, 3, 4, 2, 1] if a < 130 else [3, 4, 3, 1, 1] if a < 400 else [5, 3, 2, 1, 1])[0]
        if wood.contains(p.centroid) or sand.contains(p.centroid): fl = 1
        ht = fl * 3.3 + .6; stats["guessed"] += 1
    parts, what = offroad(b, p, ht)
    if what: cleared[what] += 1
    for p in parts:
        rect = p.minimum_rotated_rectangle
        gable = ht < 13 and p.area < 450 and p.area / rect.area > .82 and rng.random() < .5 and not hits(rect)
        ring = list((rect if gable else p).exterior.coords)[:-1]
        if not (rect if gable else p).exterior.is_ccw: ring.reverse()
        out.append([round(ht, 1), int(gable), r1(ring)]); bshapes.append(p); ids.append(b["id"]); farbox.append(rect)
missing(out, bshapes, ids, farbox, measured, hits, streets=lanes_, alleys=[(c, LineString(np.reshape(q, (-1, 2))), w_) for c, w_, q in roads if c in ("pedestrian", "footway", "path", "track")],
        strips=strips, area=area, cover=cover, water=dug, clear=clear)
# street rows: fronts in line, party walls, yard walls; last, once every building is there
yards = rows(out, bshapes, ids, farbox, feet, roads, els, P, [(e["tags"], shape(e)) for e in els if e["type"] != "node" and e.get("tags")], bodies, measured, seen, unary_union([wood, sand, wet, *paved, *(g for k in ("grass", "scrub", "pitch", "rock") for g in cover.get(k, []))]), clear)

cover.setdefault("scrub", []).append(isle.buffer(-13)); cover.setdefault("rock", []).append(isle.buffer(-1).difference(isle.buffer(-13)))
cover["rock"] = [q for p in cover["rock"] for q in polys(p)]; cover["scrub"] = [q for p in cover["scrub"] for q in polys(p)]
correct(json.load(open("data/raw/houses_3_thang_2.json")), ids, out, bshapes, farbox)
# Clipping the two carriageways separately can leave a house on the median.
# Exclude footprints wholly inside an open junction, including its zebra strips.
grid = dict(x0=x0, z0=z0, nx=nx, nz=nz, step=STEP, scale=SCALE)
crossings = json.loads(subprocess.check_output(["node", "scripts/crossings.mjs", "--stdin"], input=json.dumps(dict(grid=grid, roads=roads)), text=True))
def junction(ax, az, bx, bz, width):
    line = LineString([(ax, az), (bx, bz)])
    u = np.array([bx - ax, bz - az]) * (crossings["stripe"] / line.length)
    return LineString([(ax, az) - u, (bx, bz) + u]).buffer(width / 2, cap_style="flat")
junctions = [junction(*b) for b in crossings["boxes"]]
excluded = set(STRtree(junctions).query(bshapes, predicate="within")[0])
print("houses inside open junctions", [ids[k] for k in sorted(excluded)])
# --- trees: 0 = broadleaf, 1 = palm
block = STRtree([park, seaside] + lots + [grounds.buffer(3)] + [m.buffer(14) for m in marks.values()] + rshapes + [b.buffer(2) for b in bshapes] + [LineString([q[:2], q[2:4]]).buffer(.8) for q in yards])
free = lambda x, z: not len(block.query(Point(x, z), predicate="intersects"))
trees = []
def scatter(ps, every, kind):
    for p in ps:
        a, b, c, d = p.bounds; shapely.prepare(p); n = int((c - a) * (d - b) / every)
        if not n: continue
        q = np.array([(rnd.uniform(a, c), rnd.uniform(b, d)) for _ in range(n)]).round(1)
        q = q[shapely.contains_xy(p, *q.T) & shapely.contains_xy(land, *q.T) & ~shapely.contains_xy(dug, *q.T)]
        if not len(q): continue
        busy = np.zeros(len(q), bool); busy[block.query(shapely.points(q), predicate="intersects")[0]] = True
        for x, z in q[~busy].tolist(): trees.extend([x, z, kind])
scatter(polys(wood), 75, 0); scatter(cover.get("scrub", []), 160, 0); scatter(cover.get("grass", []), 260, 0)
scatter(cover.get("sand", []), 1500, 1); scatter(cover["mangrove"], 160, 0)
RWID = {e["id"]: w for (e, _), w in zip(rways, RW)}
for e in els:                                           # palms lining the seafront boulevards
    t_ = e.get("tags", {})
    if t_.get("highway") in ("primary", "secondary") and e["type"] == "way":
        l = LineString(line(e["geometry"]))
        if l.distance(shore) > 130 or tag(e, "bridge"): continue
        for side in (-1, 1):
            o = l.parallel_offset((RWID[e["id"]] / 2 + 2.5) * side)
            for s in np.arange(0, o.length, 14):
                q = o.interpolate(s)
                if area.contains(q) and land.contains(q) and not dug.contains(q) and free(q.x, q.y): trees.extend([round(q.x, 1), round(q.y, 1), 1])

# seafront: coconut rows on the promenade and pavement, shade trees along the walks and on the lawns
rnd = random.Random(7); [rnd.random() for _ in range(126690)]      # the park was planted after this many draws on the first, smaller map: keep every tree there
green, walkset = [], [[LineString(np.reshape(r, (-1, 2))).buffer(w / 2 + 1.2) for k, r, w in walks if k == n] + [Polygon(np.reshape(r, (-1, 2))).buffer(1) for k, r in plazas if k == n and len(r) > 7] for n in (0, 1)]
shut = unary_union(fbox).buffer(1)
def plant(k, s0, d0, kind):
    q, m, w, s_ = ribbons[k]; f = lambda a: np.interp(s0, s_, a)
    x, z = f(q[:, 0]) + f(m[:, 0]) * d0, f(q[:, 1]) + f(m[:, 1]) * d0
    if not shut.contains(Point(x, z)): green.extend([round(float(x), 1), round(float(z), 1), kind])
for k, (q, m, w, s_) in enumerate(ribbons):
    walk = unary_union(walkset[k])
    for s0 in np.arange(5, s_[-1] - 3, 9):
        wd = float(np.interp(s0, s_, w)); plant(k, s0, 8.5, 1)
        if wd > 24: plant(k, s0 + 4, wd - 9.6, 1)
        if wd > 45 and not walk.contains(Point(s0 + 2, 16)): plant(k, s0 + 2, 15 + rnd.random() * 2, 1)
    for _ in range(int(s_[-1] * .7)):
        s0 = rnd.uniform(4, s_[-1] - 4); wd = float(np.interp(s0, s_, w)); d0 = rnd.uniform(18, max(19, wd - 12))
        if wd > 45 and not walk.contains(Point(s0, d0)): plant(k, s0, d0, int(rnd.random() < .3))

at = lambda lon, lat: [round(v, 1) for v in P(lon, lat)]
c = lambda m: [round(marks[m].centroid.x, 1), round(marks[m].centroid.y, 1)]
# --- tiles: 500 m squares; everything belongs to the one that holds its centroid. Building id = far start of the tile + place in the tile.
tnx, tnz = math.ceil((nx - 1) * STEP / TILE), math.ceil((nz - 1) * STEP / TILE)
where = lambda x, z: (int((x - x0) // TILE), int((z - z0) // TILE))
tb, tt, tw = {}, {}, {}
for q in yards: tw.setdefault(where((q[0] + q[2]) / 2, (q[1] + q[3]) / 2), []).append(q)
for k, f in enumerate(farbox):
    if k in excluded: continue
    c_ = Polygon(np.reshape(out[k][2], (-1, 2))).centroid; tb.setdefault(where(c_.x, c_.y), []).append(k)
for k in range(0, len(trees), 3): tt.setdefault(where(trees[k], trees[k + 1]), []).extend(trees[k:k + 3])
save = lambda v, f: json.dump(v, open(f, "w"), separators=(",", ":"), ensure_ascii=False)
os.makedirs("public/data/t", exist_ok=True); [os.remove(f) for f in glob.glob("public/data/t/*_*.json")]
order, tiles, far, bid = [], {}, {}, {}
for i, j in sorted(tb.keys() | tt.keys() | tw.keys()):
    k, b_, t_ = f"{i}_{j}", tb.get((i, j), []), tt.get((i, j), [])
    tiles[k] = [len(b_), len(t_) // 3]; bid[k] = [ids[n] for n in b_]
    if b_: far[k] = [len(order), len(b_)]; order += b_
    save(dict(buildings=[out[n] for n in b_], trees=t_, yards=tw.get((i, j), [])), f"public/data/t/{k}.json")
# far.bin, n = number of buildings, columns one after another, all little endian, no header or padding:
#   Int16 cx[n], cz[n]          centre, 0.5 m
#   Uint16 halfw[n], halfd[n]   half sizes, 0.1 m; halfw is along the angle
#   Uint16 height[n]            0.1 m, from `ground` to the top (includes the slope under the house)
#   Int16 ground[n]             0.1 m, lowest terrain under the box
#   Uint8 angle[n]              0..255 = 0..pi; the halfw side points along (cos a, sin a) in (x, z)
#   Uint8 colour[n]             index into PALETTE of src/facadePlan.js, as wallColor / paintOf choose it from the building id
def ih(a, b):
    m = 0xFFFFFFFF; h_ = (a * 0x9E3779B1 & m) ^ ((b + 0x7F4A7C15 & m) * 0x85EBCA77 & m)
    h_ ^= h_ >> 15; h_ = h_ * 0x2C1B3C6D & m; h_ ^= h_ >> 12; h_ = h_ * 0x297A2D39 & m; return h_ ^ h_ >> 15
rows = []
for n, k in enumerate(order):
    q = np.array(farbox[k].exterior.coords); u, v = q[1] - q[0], q[2] - q[1]; c_ = (q[0] + q[2]) / 2
    if np.hypot(*u) < np.hypot(*v): u, v = v, u
    g = [ground(*p_) for p_ in q[:4]]; a = round(math.atan2(u[1], u[0]) % math.pi / math.pi * 256) % 256
    s_ = ih(n, 77) & 65535; col = int((ih(s_, 1) >> 8) / 16777216 * (11 if out[k][0] >= 14 else 24))
    rows.append((round(c_[0] * 2), round(c_[1] * 2), round(np.hypot(*u) * 5), round(np.hypot(*v) * 5), round((out[k][0] + max(g) - min(g)) * 10), round(min(g) * 10), a, col))
with open("public/data/far.bin", "wb") as f:
    for c_, ty in zip(zip(*rows), ("<i2", "<i2", "<u2", "<u2", "<u2", "<i2", "u1", "u1")): f.write(np.array(c_).astype(ty).tobytes())
with gzip.GzipFile("data/raw/building_ids.json.gz", "w", mtime=0) as f: f.write(json.dumps(bid, separators=(",", ":")).encode())      # Overture ids per tile, same order; not shipped
save(dict(grid=grid, tile=dict(size=TILE, x0=x0, z0=z0, nx=tnx, nz=tnz), tiles=tiles, far=far, roads=roads, tidal=tidal, piers=piers, dikes=dikes, bridges=bridges,
          cover={k: [r1(p.exterior.coords) for p in v] for k, v in cover.items()},
          seafront=dict(top=TOP, square=[*map(float, O), round(math.atan2(AZ[0], AZ[1]), 4)], features=feats, trees=green, walks=walks, plazas=plazas,
                        lots=[r1(p.exterior.coords) for p in lots],
                        ribbons=[np.c_[q, m, w, s_].round(3).tolist() for q, m, w, s_ in ribbons]),
          marks=dict({m: c(m) for m in marks},
                     baitruoc=at(107.0738, 10.3438), baisau=[1690., -1060.], tamthang=[float(v) for v in O])), "public/data/world.json")
subprocess.run(["node", "scripts/prepared.mjs", "save"], check=True)      # what later steps change in place: scripts/rebuild.sh starts from it
zipped = lambda f: len(gzip.compress(open(f, "rb").read(), 9))
for f in ("world.json", "height.bin", "far.bin"): print(f, os.path.getsize("public/data/" + f), "gzip", zipped("public/data/" + f))
ts = sorted((zipped(f), os.path.getsize(f), f) for f in glob.glob("public/data/t/*.json")); print("tiles", len(ts), "gzip sum", sum(a for a, *_ in ts), "raw sum", sum(b for _, b, _ in ts), "largest", ts[-1])
print("houses on carriageways:", cleared); print(*sorted(doubt, key=lambda d: (d[0], -d[3])), sep="\n")
json.dump([[e["id"], tag(e, "name"), tag(e, "highway"), tag(e, "lanes"), tag(e, "oneway"), round(l.length), CLASS[tag(e, "highway")], w, y] for (e, l), w, y in zip(rways, RW, why)], open(os.environ.get("ROADLOG", os.devnull), "w"), ensure_ascii=False)
print("dips filled on", dips, "roads"); print("bridges", len(bridges), "banked roads", len(banks), "cover", {k: len(v) for k, v in cover.items()})
ck = np.array(check); print("check vs surveyed heights: n", len(ck), "median error", round(float(np.median(ck[:, 1] - ck[:, 0])), 1), "median abs", round(float(np.median(abs(ck[:, 1] - ck[:, 0]))), 1), [tuple(map(lambda v: round(float(v)), c)) for c in sorted(check)[::6]])
print("ribbons", [(round(float(s_[-1])), round(float(w.min())), round(float(w.max()))) for _, _, w, s_ in ribbons], "park trees", len(green) // 3, "walks", len(walks), "plazas", len(plazas))
print("buildings", len(out), stats, "roads", len(roads), "trees", len(trees) // 3, "grid", nx, nz, "max h", h.max())
for m, p in marks.items():
    print(m, "ground", round(ground(p.centroid.x, p.centroid.y), 1), "rect", r1(p.minimum_rotated_rectangle.exterior.coords))
