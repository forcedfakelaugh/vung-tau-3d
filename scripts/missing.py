"""Real buildings that the Overture file leaves out, each with the evidence that it stands there. Called by prepare.py; files from fetch_footprints.py and fetch_presence.py.
Evidence kinds: "osm", "google" (Open Buildings v3), "microsoft" (newest release): a polygon of that source, clipped by what already stands. "raster": no polygon, but Google 2.5D saw a building in 2023;
"address": the same with a weaker trace, at a shop that has no house. The plots of the last two are guessed: tube houses along the road front, as wide as real ones near by.
Land built over since 2023 stays empty: Sentinel-2 (new_built.py) cannot tell a new house from a new road."""
import gzip, json, math, random
from collections import Counter
import numpy as np
import shapely
from pyproj import Transformer
from scipy.ndimage import binary_dilation, binary_opening, label
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.strtree import STRtree

KX, KY, LON0, LAT0 = 111320 * math.cos(math.radians(10.337)), 110574, 107.083, 10.337
RAW = "data/raw/extra/"
utm = Transformer.from_crs("EPSG:4326", "EPSG:32648", always_xy=True)
load = lambda n: json.load(gzip.open(f"{RAW}{n}.json.gz"))
def ring(r): a = np.reshape(r, (-1, 2)); return Polygon(np.c_[(a[:, 0] - LON0) * KX, -(a[:, 1] - LAT0) * KY]).buffer(0)
def pieces(g): return [p for p in getattr(g, "geoms", [g]) if isinstance(p, Polygon)]
arr = lambda l: np.array(l, dtype=object)

class Raster:                                           # presence of 2023, 0..1, looked up in world metres
    def __init__(s): z = np.load(RAW + "presence.npz"); s.P = z["p2023"] / 255; s.x, s.y, s.r = z["origin"]
    def at(s, x, z):
        e, n = utm.transform(LON0 + np.asarray(x) / KX, LAT0 - np.asarray(z) / KY)
        return s.P[np.clip(((s.y - n) / s.r).astype(int), 0, s.P.shape[0] - 1), np.clip(((e - s.x) / s.r).astype(int), 0, s.P.shape[1] - 1)]
    def mean(s, Q, k=5, shift=True):                                # inside every polygon; the best of a few small shifts, for the sources lie 1 to 5 m apart
        if not len(Q): return np.zeros(0)
        b = shapely.bounds(Q); u = (np.arange(k) + .5) / k; gx, gz = (v.ravel() for v in np.meshgrid(u, u)); X, Z = b[:, :1] + (b[:, 2:3] - b[:, :1]) * gx, b[:, 1:2] + (b[:, 3:] - b[:, 1:2]) * gz
        c = shapely.get_coordinates(shapely.point_on_surface(Q)); X, Z = np.c_[X, c[:, 0]], np.c_[Z, c[:, 1]]; i = shapely.contains_xy(np.repeat(Q, k * k + 1), X.ravel(), Z.ravel()).reshape(X.shape); i[:, -1] = True
        return np.max([(s.at(X + a, Z + d) * i).sum(1) / i.sum(1) for a in ((-2, 0, 2) if shift else (0,)) for d in ((-3, 0, 2) if shift else (0,))], 0)

def fits(p, area, wide):                                # large and wide enough for a house
    return p.area >= area and not p.buffer(-wide / 2).is_empty
class Ground:                                           # what already stands, plus the carriageways: a new footprint keeps to what they leave free
    def __init__(s, solid): s.fix = arr(solid); s.tree = STRtree(s.fix); s.new, s.cell = [], {}
    def cells(s, p): a, b, c, d = p.bounds; return [(i, j) for i in range(int(a // 40), int(c // 40) + 1) for j in range(int(b // 40), int(d // 40) + 1)]
    def near(s, p): return [s.fix[i] for i in s.tree.query(p, predicate="intersects")] + [s.new[i] for i in {i for k in s.cells(p) for i in s.cell.get(k, ())} if s.new[i].intersects(p)]
    def add(s, p):
        for k in s.cells(p): s.cell.setdefault(k, []).append(len(s.new))
        s.new.append(p)
    def rest(s, p, share, area=20, wide=2.6):           # the free pieces that are large enough; all of a big building, else only the main one
        n = s.near(p)
        if not n: return [p] if not p.interiors and fits(p, area, wide) else []
        q = MultiPolygon(pieces(shapely.difference(p, shapely.union_all(n), grid_size=.01))); q = pieces(shapely.intersection(q.buffer(-.8, join_style="mitre").buffer(.8, join_style="mitre"), q, grid_size=.01))
        q = sorted((v for u in q for w in solid(u) for v in pieces(w.simplify(.2))), key=lambda v: -v.area); big = p.area > 200
        return [v for v in (q if big else q[:1]) if (v.area >= 40 if big else v.area >= share * p.area) and fits(v, area, wide)]
def solid(p):                                           # a ring round something else, cut in two until no hole is left
    if not p.interiors: return [p]
    a, b, c, d = p.bounds; m = Polygon(p.interiors[0]).centroid; cut = (box(a, b, m.x, d), box(m.x, b, c, d)) if c - a > d - b else (box(a, b, c, m.y), box(a, m.y, c, d))
    return [w for h in cut for v in pieces(p.intersection(h)) for w in solid(v)]

def mapped(ground, banned, raster, out, skip=(), need=(.35, .45, .45, .45), share=.5):       # polygons of the three sources, best evidence first
    cand = []
    for i, t, r in load("osm"): cand.append(("osm", 2, i, ring(r)))
    for s, r in load("google"): cand.append(("google", s, "", ring(r)))
    for _, h, r in load("microsoft"): cand.append(("microsoft", .74, "", ring(r)))
    cand = [c for c in cand if isinstance(c[3], Polygon) and c[3].area >= 20 and c[2] not in skip]; Q = arr([c[3] for c in cand])
    ok = ~shapely.intersects(banned, shapely.centroid(Q)) & shapely.contains(ground.area, Q); pr = raster.mean(Q)
    least = np.array([0 if k == "osm" else need[0] if s >= .75 else need[1] if k == "google" else need[2] for k, s, _, _ in cand])
    for n in sorted(np.flatnonzero(ok & (pr >= least)), key=lambda n: (-round(min(cand[n][1], 1) + pr[n] * .3, 3) - (cand[n][1] == 2), n)):
        kind, s, i, p = cand[n]
        for q in ground.rest(p, share):
            v = pr[n] if q is p else float(raster.mean(arr([q]), shift=False)[0])      # what is left of a clipped one must be seen by itself
            if v >= (least[n] if q is p else max(least[n], need[3])): ground.add(q); out.append((kind, q, round(float(v), 2), i or f"{s:.2f}"))

class Mask:                                             # cells of the 2 m raster where something is still to be explained
    def __init__(s, raster, cells): s.r, s.M = raster, cells
    def at(s, x, z):
        e, n = utm.transform(LON0 + np.asarray(x) / KX, LAT0 - np.asarray(z) / KY)
        return s.M[np.clip(((s.r.y - n) / s.r.r).astype(int), 0, s.M.shape[0] - 1), np.clip(((e - s.r.x) / s.r.r).astype(int), 0, s.M.shape[1] - 1)]
def world(raster, cells):                               # centres of the cells that are set, and their places in the raster
    i, j = np.nonzero(cells); lon, lat = utm.transform(raster.x + (j + .5) * raster.r, raster.y - (i + .5) * raster.r, direction="INVERSE")
    return (lon - LON0) * KX, -(lat - LAT0) * KY, i, j
def unexplained(raster, cells, ground, banned, size=4):         # minus houses, roads and forbidden ground; crumbs under 8 m are the blur of the raster round real houses
    x, z, i, j = world(raster, cells); q = shapely.points(x, z); k = ~shapely.contains_xy(banned, x, z)
    k[ground.tree.query(q, predicate="within")[0]] = False
    if ground.new: k[STRtree(ground.new).query(q, predicate="within")[0]] = False
    M = np.zeros(cells.shape, bool); M[i[k], j[k]] = True; return Mask(raster, binary_opening(M, np.ones((size, size))))

def tubes(houses):                                      # widths of real tube houses, to draw from the ones near by
    r = shapely.get_coordinates(shapely.minimum_rotated_rectangle(arr(houses))).reshape(-1, 5, 2); a, b = (np.hypot(*(r[:, k + 1] - r[:, k]).T) for k in (0, 1)); w, d = np.minimum(a, b), np.maximum(a, b)
    k = (w > 3.6) & (w < 6.5) & (d > 8) & (d < 24); t = STRtree(shapely.centroid(arr(houses)[k])); w = w[k]
    def width(x, z, rng): n = t.query(Point(x, z).buffer(70)); return float(np.clip(w[n[rng.randrange(len(n))]], 3.8, 5.6)) if len(n) > 4 else rng.uniform(4, 5)
    return width

def along(kind, mask, lanes, ground, banned, width, out, least=.7):      # rows of plots that face a road or an alley
    U = np.arange(0, 26, 1.)
    for c, l, w in lanes:
        if l.length < 6: continue
        S = np.arange(0, l.length, .5); p, q = (shapely.get_coordinates(shapely.line_interpolate_point(l, np.clip(S + k, 0, l.length))) for k in (-.5, .5)); D = (q - p) / np.maximum(np.hypot(*(q - p).T), 1e-6)[:, None]; P = (p + q) / 2
        for side in (1, -1):
            N = np.c_[-D[:, 1], D[:, 0]] * side; e = w / 2 + .4 + U; hit = mask.at(P[:, :1] + N[:, :1] * e, P[:, 1:] + N[:, 1:] * e)
            if not hit.any(): continue
            rng = random.Random(f"{P[0].round(1).tolist()}{side}"); s = 0
            while s < len(S):
                f = int(np.argmax(hit[s])) if hit[s, :9].any() else -1      # the row stands at most 9 m behind the kerb
                if f < 0: s += 1; continue
                x, z = P[s]; W = width(x, z, rng); m = min(s + round(W), len(S) - 1); mid = min(s + round(W / 2), len(S) - 1); h = hit[s:m + 1]; f = max(0, int(np.median(np.argmax(h[h[:, :9].any(1)], 1))))
                run = h[:, f:].mean(0) > .5; stop = np.flatnonzero(~run & ~np.r_[run[1:], False]); d = min(int(stop[0]) if len(stop) else len(run), 20)
                if d < 7: s += 1; continue
                a, t, n = P[mid], D[mid], N[mid]; u, v = a + n * (w / 2 + .4 + f), a + n * (w / 2 + .4 + f + d - rng.random() * .8); r = Polygon([u - t * W / 2, u + t * W / 2, v + t * W / 2, v - t * W / 2])
                if plot(kind, r, mask, ground, banned, out, least): s += round(W * 2)
                else: s += 1
def plot(kind, r, mask, ground, banned, out, least):
    if banned.intersects(r) or not ground.area.contains(r): return False
    v = float(share(mask, r)); q = ground.rest(r, .75, 26, 3.4) if v >= least else []
    if q: ground.add(q[0]); out.append((kind, q[0], round(v, 2), ""))
    return bool(q)
def share(mask, r):
    a, b, c, d = r.bounds; x, z = (v.ravel() for v in np.meshgrid(np.arange(a + .5, c, 1.), np.arange(b + .5, d, 1.))); k = shapely.contains_xy(r, x, z); return mask.at(x[k], z[k]).mean() if k.any() else 0
def inner(kind, mask, solid, ground, banned, width, out, least=.75):     # what is left lies inside the blocks: plots in line with the nearest house
    L, n = label(mask.M); x, z, i, j = world(mask.r, mask.M); g = L[i, j]; o = np.argsort(g, kind="stable"); x, z, g = x[o], z[o], g[o]; first = np.searchsorted(g, np.arange(1, n + 2)); tree = STRtree(solid)
    for k in range(n):
        X = np.c_[x[first[k]:first[k + 1]], z[first[k]:first[k + 1]]]
        if len(X) < 10: continue
        m = X.mean(0); r = shapely.get_coordinates(solid[tree.nearest(Point(m))].minimum_rotated_rectangle); a, b = r[1] - r[0], r[2] - r[1]; u = a if np.hypot(*a) < np.hypot(*b) else b; u = u / np.hypot(*u); v = np.array([-u[1], u[0]])
        q = (X - m) @ np.c_[u, v]; lo, hi = q.min(0) - 1, q.max(0) + 1; rng = random.Random(f"{m.round(1).tolist()}"); rows = max(1, round((hi[1] - lo[1]) / 14)); deep = min((hi[1] - lo[1]) / rows, 18)
        for t in range(rows):
            s = lo[0]
            while s < hi[0] - 3:
                W = width(*m, rng); c = lo[1] + (t + .5) * (hi[1] - lo[1]) / rows; k_ = np.abs(q[:, 0] - s - W / 2) < W / 2; y = q[k_ & (np.abs(q[:, 1] - c) <= deep / 2 + 1), 1]
                if len(y) < 5: s += 1; continue
                y0, y1 = y.min() - 1, y.max() + 1; e = [m + u * a + v * b for a, b in ((s, y0), (s + W, y0), (s + W, y1), (s, y1))]; s += W if y1 - y0 >= 7 and plot(kind, Polygon(e), mask, ground, banned, out, least) else 1

YARD = {"amenity": ("school", "kindergarten", "university", "college", "hospital", "place_of_worship"), "landuse": ("military", "religious", "recreation_ground", "farmland", "basin", "reservoir", "salt_pond", "aquaculture")}
ESTATE = box(-450, -2950, 450, -2300)                   # Khu 5 tầng, OSM way 35923544: modelled by hand, nothing to guess there
def grounds(cover, water, clear):                       # where nothing new may stand, and where nothing may be guessed
    G = [(t, ring(r)) for _, t, r in load("grounds")]; never = [p for k in ("sand", "water", "pitch", "mangrove", "paved") for p in cover.get(k, [])] + [water, clear] + [g for t, g in G if t.get("landuse") == "cemetery" or t.get("amenity") == "grave_yard" or t.get("leisure") in ("golf_course", "pitch")]
    never = shapely.union_all(never); rarely = shapely.union_all([never, ESTATE] + cover.get("wood", []) + [g for t, g in G if "leisure" in t or "military" in t or any(t.get(k) in v for k, v in YARD.items())])
    shapely.prepare(never); shapely.prepare(rarely); return never, rarely

def shops():                                             # places drawn on the map as points, and the surer ones of Overture
    P = [(p["lon"], p["lat"]) for p in json.load(open("data/raw/osm_places.json")) if p["id"][0] == "n"] + [(p["lon"], p["lat"]) for p in json.load(open("data/raw/places.json")) if p["conf"] >= .6 and p.get("status") in (None, "open")]
    return shapely.points([((x - LON0) * KX, -(y - LAT0) * KY) for x, y in P])
def find(houses, streets, alleys, strips, area, cover, water, clear, skip=()):
    """Returns [(kind, footprint, presence, source id or score)]."""
    out, raster, ground = [], Raster(), Ground([*houses, *strips, *(l.buffer(w / 2, cap_style="flat") for _, l, w in alleys)]); ground.area = area; shapely.prepare(area); never, rarely = grounds(cover, water, clear); built = raster.P > .5
    mapped(ground, never, raster, out, skip); real = arr([*houses, *(q for _, q, *_ in out)]); width = tubes(real); ways = streets + alleys
    along("raster", unexplained(raster, built, ground, rarely), ways, ground, rarely, width, out)
    inner("raster", unexplained(raster, built, ground, rarely), real, ground, rarely, width, out)
    q = shops(); q = q[STRtree(arr([*real, *ground.new])).query_nearest(q, return_distance=True, all_matches=False)[1] > 8]      # a shop without a house, where the raster has at least a hint of one
    x, z, i, j = world(raster, raster.P > .3); k = np.zeros(len(x), bool); k[STRtree(q).query(shapely.points(x, z), predicate="dwithin", distance=12)[0]] = True; M = np.zeros(built.shape, bool); M[i[k], j[k]] = True
    along("address", unexplained(raster, M, ground, rarely, 3), ways, ground, rarely, width, out)
    return out

def missing(out, shapes, ids, boxes, measured, hits, **scene):
    """Adds the buildings that find() finds to the lists of prepare.py. Ids are "kind:lon,lat", so they can be told from those of Overture; data/raw/missing.json.gz has the evidence of each."""
    found = find([b if o[1] else p for o, p, b in zip(out, shapes, boxes)], **scene)      # a gable roof is drawn over the whole box
    tree = STRtree(shapes); known = np.array([o[0] for o in out]); log = []
    for kind, p, seen, src in found:
        c = p.centroid; id_ = f"{kind}:{LON0 + c.x / KX:.6f},{LAT0 - c.y / KY:.6f}"; rng = random.Random(id_); h = measured(p); near = known[tree.query(c.buffer(40))]
        if kind == "address" or not h: h = float(rng.choice(near[near < 22])) if (near < 22).any() else rng.choice((3.9, 7.2, 10.5))
        h = max(h, 3.2); r = p.minimum_rotated_rectangle; gable = h < 13 and p.area < 450 and p.area / r.area > .95 and rng.random() < .5 and not hits(r) and kind in ("google", "microsoft", "osm"); q = r if gable else p
        a = list(q.exterior.coords)[:-1]; a = a if q.exterior.is_ccw else a[::-1]
        out.append([round(h, 1), int(gable), [round(v, 1) for c_ in a for v in c_]]); shapes.append(p); ids.append(id_); boxes.append(r); log.append([id_, round(p.area), round(h, 1), seen, src])
    with gzip.GzipFile("data/raw/missing.json.gz", "w", mtime=0) as z: z.write(json.dumps(log, separators=(",", ":")).encode())
    n = Counter(f[0] for f in found); print("missing buildings added:", dict(n), "| guessed plots", sum(n[k] for k in ("raster", "address")), "| m2", {k: round(sum(f[1].area for f in found if f[0] == k)) for k in n})
