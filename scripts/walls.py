"""Street rows as they stand: satellite footprints are shrunken, a little turned and full of false gaps, or a whole row in one blob.
Fronts are turned to the street and set on one line, blobs are cut into narrow lots, neighbours meet at a shared party wall, and what stays open
on a built-up street gets a yard wall with a gate. Everything is checked against all roads, alleys and water before it is taken; else the house stays as it was."""
import json, math, random, zlib
from collections import defaultdict
import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.strtree import STRtree

LANE = ("primary", "secondary", "tertiary", "residential", "unclassified", "living_street", "service", "primary_link", "secondary_link", "tertiary_link")
KEEP = {"amenity": ("place_of_worship", "school", "college", "university", "kindergarten", "hospital", "clinic", "marketplace", "townhall", "police", "fire_station", "library", "theatre", "cinema", "community_centre", "fuel", "bus_station"),
        "landuse": ("religious", "industrial", "military", "education", "cemetery"), "leisure": ("resort", "beach_resort", "stadium", "sports_centre", "water_park"), "tourism": ("hotel", "museum", "attraction", "theme_park")}
GAP, SURE = 5.2, 1.6                                    # widest false gap; from SURE on it must not lead anywhere
pave = lambda w: 3 if w >= 8 else 1.5 if w >= 5 else 0   # as paveWidth in src/roads.js

def rows(out, bshapes, ids, farbox, feet, roads, els, P, landuses, water, measured, seen, wild, clear):
    """Rewrites the four parallel lists in place. Returns the yard walls: [x1, z1, x2, z2, 0 wall | 1 gate]."""
    n = len(out); info = defaultdict(lambda: dict(src=""), {b["id"]: b for b, _ in feet}); R = [(c, w, LineString(np.reshape(q, (-1, 2)))) for c, w, q in roads]
    S = [Polygon(np.reshape(o[2], (-1, 2))) for o in out]; rng = lambda i, k: random.Random(zlib.crc32(f"{ids[i]}{k}".encode()))
    for i, g in enumerate(S):                            # rounding can cross two edges of a small outline
        if not g.is_valid:
            g = shapely.make_valid(g); S[i] = g = shapely.geometry.polygon.orient(max((q for q in shapely.get_parts(shapely.get_parts(g)) if q.geom_type == "Polygon"), key=lambda q: q.area)); out[i][2] = [round(v, 1) for c in list(g.exterior.coords)[:-1] for v in c]; bshapes[i] = g
    strips = [l.buffer(w / 2 + (.3 if c in LANE else .15), cap_style="flat") for c, w, l in R] + [water]; stree = STRtree(strips); rtree = STRtree([l for *_, l in R])
    # --- what must stay as it is
    fixed = [bool(info[k].get("name")) or o[0] >= 26 or s.area > (400 if info[k]["src"] == "OpenStreetMap" else 1500) for k, o, s in zip(ids, out, S)]
    tree = STRtree(S); keep = [g for t, g in landuses if any(t.get(k) in v for k, v in KEEP.items()) and g is not None and not g.is_empty]; big = 40
    for i in np.unique(tree.query(keep, predicate="intersects")[1]): fixed[i] = True
    for e in json.load(open("data/raw/osm_places.json")):
        if any(e["tags"].get(k) in v for k, v in KEEP.items()):
            for i in tree.query(Point(P(e["lon"], e["lat"])), predicate="dwithin", distance=.5): fixed[i] = True
    for i in tree.query(box(-450, -2950, 450, -2300), predicate="intersects"):      # Khu 5 tầng is built by hand elsewhere
        a, b, c, _, _ = S[i].minimum_rotated_rectangle.exterior.coords
        if max(math.dist(a, b), math.dist(b, c)) > 60: fixed[i] = True

    # --- living set of outlines, looked up by 12 m cells
    C, cells, live = 12, defaultdict(set), dict(enumerate(S))
    span = lambda g: [(i, j) for a, b, c, d in [g.bounds] for i in range(int(a // C), int(c // C) + 1) for j in range(int(b // C), int(d // C) + 1)]
    for i, g in live.items():
        for k in span(g): cells[k].add(i)
    def near(g, skip=()): return [j for j in {j for k in span(g) for j in cells.get(k, ())} if j not in skip and live[j].intersects(g)]
    def swap(i, g):
        for k in span(live[i]): cells[k].discard(i)
        live[i] = g
        for k in span(g): cells[k].add(i)
    onroad = lambda g: sum(strips[k].intersection(g).area for k in stree.query(g, predicate="intersects"))
    def fits(i, g, skip=()):                             # nothing worse than before
        if not g.is_valid or g.area < 10: return False
        new = g.difference(live[i]) if i in live else g
        if new.area < .05: return True
        return onroad(new) < .05 and all(live[j].intersection(new).area < .15 for j in near(new, {i, *skip}))

    # --- the street each house looks at: point on it, normal away from it, distance of the front to its edge
    def frame(c, k):
        w, l = R[k][1:]; s = l.project(Point(c)); p = np.array(l.interpolate(s).coords[0]); d = np.array(l.interpolate(min(s + 4, l.length)).coords[0]) - np.array(l.interpolate(max(s - 4, 0)).coords[0]); d /= math.hypot(*d) or 1
        m = np.array([-d[1], d[0]]); m = m if (c - p) @ m > 0 else -m; return p, m, np.array([m[1], -m[0]]), w / 2
    F, Q, used = {}, {}, [k for k, (c, w, l) in enumerate(R) if c not in ("track", "steps", "cycleway") and l.length > 6]; usable = set(used)
    cen = {i: np.array(g.centroid.coords[0]) for i, g in live.items()}
    a, b = rtree.query(S, predicate="dwithin", distance=24); cand = defaultdict(list)
    for i, k in zip(a.tolist(), b.tolist()):
        if k in usable: cand[i].append(k)
    for i, l in cand.items():
        r = S[i].minimum_rotated_rectangle; e = np.subtract(*r.exterior.coords[:2]) if r.geom_type == "Polygon" else np.array([1., 0]); e = e / (math.hypot(*e) or 1)
        def cost(k):
            p, m, u, h = frame(cen[i], k); t = cen[i] - p; a = abs(e @ u); return S[i].distance(R[k][2]) - h + (0 if R[k][1] >= 3 else 4) + abs(t @ u) * .5 + 12 * min(a, math.sqrt(max(1 - a * a, 0)))      # near, and square to it
        F[i] = min(l, key=cost)
    def quad(c, u, m, fw, fd): return [c - u * fw / 2 - m * fd / 2, c + u * fw / 2 - m * fd / 2, c + u * fw / 2 + m * fd / 2, c - u * fw / 2 + m * fd / 2]      # front left, front right, back right, back left
    stats = defaultdict(int); front = lambda i: float(((Q[i][0] + Q[i][1]) / 2 - frm[i][0]) @ frm[i][1] - frm[i][3]); frm = {}

    # --- turn to the street
    for i, k in F.items():
        g = live[i]; r = g.minimum_rotated_rectangle
        if fixed[i] or r.geom_type != "Polygon": continue
        if g.area < .78 * r.area or len(g.exterior.coords) > 5 and g.area < 250:      # ragged or cut back at the kerb: a box of the same size and front
            p, m, u, h = frame(cen[i], k); x = np.array(g.exterior.coords) - p; a0, a1, b0, b1 = (x @ u).min(), (x @ u).max(), (x @ m).min(), (x @ m).max()
            for s in (0, .5, 1, 2) if g.area < 250 or g.area > .78 * r.area else ():
                fw = max(a1 - a0, 2.5) if s < 1 else max((a1 - a0) * .9, 2.5); v = quad(p + u * (a0 + a1) / 2 + m * (b0 + s + g.area / fw / 2), u, m, fw, g.area / fw); t = Polygon(v)
                if t.intersection(g).area > .7 * g.area and fits(i, t): swap(i, t); Q[i] = v; frm[i] = p, m, u, h; stats["squared"] += 1; break
            if i in Q or g.area < .78 * r.area: continue
        p, m, u, h = frm[i] = frame(cen[i], k); q = np.array(r.exterior.coords); e, f = q[1] - q[0], q[2] - q[1]; c = (q[0] + q[2]) / 2; le, lf = math.hypot(*e), math.hypot(*f)
        if abs(e @ u) / le < abs(f @ u) / lf: e, f, le, lf = f, e, lf, le
        s = math.sqrt(g.area / r.area); off = abs(e @ u) / le
        if off > math.cos(math.radians(22)): v = quad(c, u, m, le * s, lf * s); t = Polygon(v)
        else: t = None
        if t is not None and fits(i, t): Q[i] = v; stats["turned"] += int(off < math.cos(math.radians(1))); swap(i, t)
        else:
            e = e / le * (1 if e @ u > 0 else -1); f = f / lf * (1 if f @ m > 0 else -1)
            for z in (1, .95, .88):
                v = quad(c, e, f, le * s * z, lf * s * z); t = Polygon(v)
                if fits(i, t): swap(i, t); Q[i] = v; break
        if i in Q and abs((Q[i][1] - Q[i][0]) @ u) < .8 * math.hypot(*(Q[i][1] - Q[i][0])): del Q[i]      # stands askew: keep out of the row

    # --- overlaps that were in the data: the smaller one gives way
    for i in sorted(live, key=lambda i: live[i].area):
        if fixed[i]: continue
        g = live[i]; o = [j for j in near(g, {i}) if live[j].area >= g.area and live[j].intersection(g).area > .3]
        if not o: continue
        rest = g.difference(shapely.union_all([live[j] for j in o])).buffer(-.6, join_style="mitre").buffer(.6, join_style="mitre").intersection(g); rest = max(getattr(rest, "geoms", [rest]), key=lambda q: q.area).simplify(.1)
        for j in o: rest = rest if rest.is_empty else rest.difference(live[j])
        stats["overlap"] += 1; Q.pop(i, None)
        if rest.geom_type == "Polygon" and rest.area > max(12, .3 * g.area):
            swap(i, rest)
            if i in frm:                                # a box again, if there is room for one
                p, m, u, h = frm[i]; x = np.array(rest.exterior.coords) - p; a0, a1, b0, b1 = (x @ u).min(), (x @ u).max(), (x @ m).min(), (x @ m).max()
                for z in (1, .93, .85):
                    v = quad(p + u * (a0 + a1) / 2 + m * (b0 + b1) / 2, u, m, (a1 - a0) * z, (b1 - b0) * z); t = Polygon(v)
                    if t.area < 1.3 * rest.area and fits(i, t): swap(i, t); Q[i] = v; break
        else:
            for k in span(g): cells[k].discard(i)
            del live[i]; stats["swallowed"] += 1

    # --- a wide blob on a street is a row: cut it into lots
    lots = {}; ht = {i: o[0] for i, o in enumerate(out)}; src = {i: i for i in live}
    for i in sorted(live):
        if fixed[i] or i not in F or ht[i] >= 14: continue
        g = live[i]; k = F[i]; c, w, _ = R[k]; p, m, u, h = frm.get(i) or frame(cen[i], k)
        x = np.array(g.exterior.coords) - p; a0, a1, b0, b1 = (x @ u).min(), (x @ u).max(), (x @ m).min(), (x @ m).max()
        if a1 - a0 < 8.6 or g.area < 75 or b0 - h > 16 or w < 2.4: continue
        if i in Q: a0, a1 = sorted(((Q[i][0] - p) @ u, (Q[i][1] - p) @ u)); b0 = float((Q[i][0] - p) @ m); b1 = float((Q[i][3] - p) @ m)
        if a1 - a0 < 13 and b1 - b0 < 15 and not near(g.buffer(1.5), {i}): stats["villas"] += 1; continue
        r = rng(i, "lots"); deep = b1 - b0; tiers = max(1, round(deep / 19)); new = []
        for t in range(tiers):
            f0, f1 = b0 + deep * t / tiers, b0 + deep * (t + 1) / tiers; back = t and not any(R[q][1] >= 2.4 and frame(p + u * (a0 + a1) / 2 + m * f1, q)[1] @ m < -.8 for q in (cand[i] if t == tiers - 1 else []))
            wide = max(1, round((a1 - a0) / (11 if back else 4.5 + 1.2 * r.random()))); cut = np.cumsum([0] + [1 + .35 * (r.random() - .5) for _ in range(wide)]); cut = a0 + (a1 - a0) * cut / cut[-1]
            for l0, l1 in zip(cut[:-1], cut[1:]):
                v = quad(p + u * (l0 + l1) / 2 + m * (f0 + f1) / 2, u, m, l1 - l0, f1 - f0); q = Polygon(v)
                if i not in Q or q.difference(g).area > .5:
                    y = q.intersection(g); y = max(getattr(y, "geoms", [y]), key=lambda z: z.area)
                    if y.geom_type != "Polygon" or y.area < 14: continue
                    z = np.array(y.exterior.coords) - p; e0, e1, d0, d1 = (z @ u).min(), (z @ u).max(), (z @ m).min(), (z @ m).max()
                    if e1 - e0 < 2.6: continue
                    if d0 > f0 + 1 and d1 > f1 - 1: d0 = d1 - y.area / (e1 - e0)
                    else: d1 = d0 + y.area / (e1 - e0)
                    v = quad(p + u * (e0 + e1) / 2 + m * (d0 + d1) / 2, u, m, e1 - e0, d1 - d0); q = Polygon(v)
                new.append((v, q, t))
        if len(new) < 2: continue
        old = live[i]; ok = [z for z in new if onroad(z[1]) < .05 and all(live[j].intersection(z[1]).area < .15 for j in near(z[1], {i}))]
        if sum(z[1].area for z in ok) < .85 * old.area: continue
        for q_ in span(old): cells[q_].discard(i)
        del live[i]; Q.pop(i, None); stats["cut"] += 1; stats["lots"] += len(ok)
        for v, q, t in ok:
            j = n; n += 1; live[j] = q; Q[j] = v; F[j] = k; frm[j] = frame(np.array(q.centroid.coords[0]), k); src[j] = i; fixed.append(False); cand[j] = cand[i]
            h_ = measured(q) or ht[i]; ht[j] = round(max(3.2, .5 * h_ + .5 * ht[i] + (r.choice((-3.3, 0, 0, 0, 0, 3.3)) if h_ > 6 else 0)), 1)      # one storey up or down here and there: a guess
            for q_ in span(q): cells[q_].add(j)

    # --- who stands next to whom: the nearest house beyond each side wall that looks at the street the same way
    for i in list(Q):
        if i not in live or i not in frm: Q.pop(i)
    wide_ = lambda i: math.hypot(*(Q[i][1] - Q[i][0]))
    def beside(i, reach):                                # -> (j, gap) to the right of i
        p, m, u, h = frm[i]; a, b = Q[i][1], Q[i][2]; best = None; probe = Polygon([a - u * .8, a + u * reach, b + u * reach, b - u * .8])
        for j in near(probe, {i}) if probe.is_valid else ():
            if j not in Q or frm[j][1] @ m < .95: continue
            g = min((Q[j][0] - a) @ u, (Q[j][3] - b) @ u); o = min((b - a) @ m, (Q[j][3] - a) @ m) - max(0, (Q[j][0] - a) @ m)
            if o < 3 or g < -1.2 or (Q[j][1] - Q[i][1]) @ u < 1.5: continue
            if best is None or g < best[1]: best = j, g
        return best
    # --- one line for the fronts of a row
    root = {i: i for i in Q}
    def find(i):
        while root[i] != i: root[i] = root[root[i]]; i = root[i]
        return i
    for i in Q:
        if (r := beside(i, 6)) and abs(front(i) - front(r[0])) < 5: root[find(i)] = find(r[0])
    group = defaultdict(list)
    for i in Q: group[find(i)].append(i)
    for l in group.values():
        if len(l) < 2: continue
        x = np.array([(Q[i][0] + Q[i][1]) / 2 for i in l]); d = np.array([front(i) for i in l])
        for i, c, d_ in zip(l, x, d):
            v = d[(np.hypot(*(x - c).T) < 45) & (abs(d - d_) < 4.5)]; o = float(np.percentile(v, 35)); lo = pave(2 * frm[i][3]) + .1; o = max(o, lo) if d_ > lo else d_
            t = d_ - o
            if abs(t) < .05 or t > 3.6 or t < -1.3: continue
            m = frm[i][1]
            for s in (1, .6, .3):
                v = [Q[i][0] - m * t * s, Q[i][1] - m * t * s, Q[i][2], Q[i][3]]; g = Polygon(v)
                if math.dist(v[1], v[2]) > 3.5 and fits(i, g): swap(i, g); Q[i] = v; stats["lined up"] += 1; break
    # --- party walls
    pairs = sorted(((g, i, j) for i in Q if (r := beside(i, GAP)) for j, g in [r]), key=lambda t: t[0]); left, right = set(), set()
    built = lambda hole, g: g < 2.4 or seen(hole) > (.3 if g < 3.4 else .6)      # the satellite saw roof there
    def closed(i, j, g):                                # nothing passes between them
        a, b, c, d = Q[i][1], Q[i][2], Q[j][3], Q[j][0]; hole = Polygon([a, b, c, d])
        if not hole.is_valid: hole = hole.convex_hull
        if hole.area > .1 and onroad(hole) > .02: return False
        if g < SURE: return True
        m = frm[i][1]; s = min((b - a) @ m, (c - a) @ m); e = (b + c) / 2; e = e + m * (s - (e - a) @ m); lane = LineString([(a + d) / 2, e + m * 12]).buffer(.45, cap_style="flat")
        return len(near(lane, {i, j})) > 0 and built(hole, g)
    def onto(x, a, d, m): return a + d * ((x - a) @ m) / (d @ m)      # same depth, on the line through a along d
    for g, i, j in pairs:
        if i in right or j in left: continue
        if g < .06 and g > -.03: right.add(i); left.add(j); continue
        if not closed(i, j, g): stats["kept open"] += 1; continue
        m = frm[i][1] + frm[j][1]; m /= math.hypot(*m); done = False
        for share in (.5, 0, 1):                        # meet half way, else one of them takes it all
            a = Q[i][1] + (Q[j][0] - Q[i][1]) * share; e = Q[i][2] + (Q[j][3] - Q[i][2]) * share; d = e - a
            if d @ m < 2 or abs(d @ m) < .96 * math.hypot(*d): d = m
            v = [Q[i][0], onto(Q[i][1], a, d, m), onto(Q[i][2], a, d, m), Q[i][3]]; w = [onto(Q[j][0], a, d, m), Q[j][1], Q[j][2], onto(Q[j][3], a, d, m)]; A, B = Polygon(v), Polygon(w)
            if min(math.dist(v[0], v[1]), math.dist(v[2], v[3]), math.dist(w[0], w[1]), math.dist(w[2], w[3])) < 2.2: continue
            if A.is_valid and B.is_valid and fits(i, A, {j}) and fits(j, B, {i}) and A.intersection(B).area < .1: done = True; break
        if done: swap(i, A); swap(j, B); Q[i], Q[j] = v, w; right.add(i); left.add(j); stats["party walls"] += 1
    for i in Q:                                         # beside a house that must not move: up to its wall
        for side in (0, 1):
            if i in (right if side else left): continue
            p, m, u, h = frm[i]; u = u if side else -u; f, b = (1, 2) if side else (0, 3); a, e = Q[i][f], Q[i][b]
            d = [min((LineString([s, s + u * GAP]).intersection(live[j]).distance(Point(s)) for j in near(LineString([s, s + u * GAP]), {i})), default=99) for s in (a + (e - a) * .1, a + (e - a) * .5, a + (e - a) * .9)]
            t = min(d) - .04
            if not .15 < t < GAP or sorted(d)[1] > GAP + .5: continue
            v = list(Q[i]); v[f] = a + u * t; v[b] = e + u * t; hole = Polygon([a, e, v[b], v[f]])
            if t > SURE and (not built(hole, t) or not near(LineString([e + u * t / 2 + m * .5, e + u * t / 2 + m * 12]).buffer(.45), {i})): continue
            if fits(i, g := Polygon(v)): swap(i, g); Q[i] = v; stats["up to a fixed house"] += 1

    # --- back into the lists
    N = [[], [], [], []]
    for i in sorted(live, key=lambda i: (src[i], i)):
        g, s = live[i], src[i]
        if i == s and g is S[i]: row = out[s], bshapes[s], ids[s], farbox[s]
        else:
            q = [tuple(p) for p in Q[i]] if i in Q else list(g.exterior.coords)[:-1]
            if not Polygon(q).exterior.is_ccw: q.reverse()
            gable = (out[s][1] if i == s else ht[i] < 9 and rng(s, i - s).random() < .4) if len(q) == 4 else 0
            row = [ht[i], int(gable), [round(float(v), 1) for p in q for v in p]], g, ids[s], g.minimum_rotated_rectangle
        for l, v in zip(N, row): l.append(v)
    out[:], bshapes[:], ids[:], farbox[:] = N
    fences = yards(R, [Polygon(np.reshape(o[2], (-1, 2))) for o in N[0]], strips, stree, wild, clear, stats); print("rows:", dict(stats)); return fences

def yards(R, S, strips, stree, wild, clear, stats):      # walls with a gate where a built-up street front stays open
    tree = STRtree(S); H = np.array(S, object); out, taken = [], []; bad = shapely.union_all([wild, clear]); shapely.prepare(bad)
    for k, (c, w, l) in enumerate(R):
        if c not in LANE or w < 3 or c.endswith("_link") or l.length < 12: continue
        s = np.arange(.5, l.length, 1.); P = shapely.get_coordinates(shapely.line_interpolate_point(l, s)); D = shapely.get_coordinates(shapely.line_interpolate_point(l, np.minimum(s + 2, l.length))) - shapely.get_coordinates(shapely.line_interpolate_point(l, np.maximum(s - 2, 0))); D /= np.hypot(*D.T)[:, None] + 1e-9
        for side in (-1, 1):
            M = np.c_[-D[:, 1], D[:, 0]] * side; ray = shapely.linestrings(np.stack([P + M * w / 2, P + M * (w / 2 + 24)], 1)); i, j = tree.query(ray, predicate="intersects"); d = np.full(len(s), 99.)
            np.minimum.at(d, i, shapely.distance(shapely.points(P[i] + M[i] * w / 2), shapely.intersection(ray[i], H[j])))
            lo = pave(w) + .3; line = np.full(len(s), np.nan)
            for q in range(len(s)):
                v = d[max(0, q - 45):q + 46]; v = v[v < (12 if w >= 8 else 9)]
                if len(v) >= .28 * min(91, len(s)): line[q] = max(np.percentile(v, 30), lo)
            if np.isnan(line).all(): continue
            line = np.interp(s, s[~np.isnan(line)], line[~np.isnan(line)]) * np.where(np.isnan(line), np.nan, 1)
            X = P + M * (w / 2 + line[:, None]); good = ~np.isnan(line); g = np.flatnonzero(good)
            if len(g) == 0: continue
            hit = np.zeros(len(s), bool); a, b = stree.query(shapely.points(X[g]), predicate="dwithin", distance=.5); hit[g[a]] = True; good &= ~hit      # another road, an alley or water
            good[g] &= ~shapely.contains_xy(bad, *X[g].T); a, _ = tree.query(shapely.points(X[g]), predicate="dwithin", distance=.25); good[g[a]] = False
            need = good & (d > line + 4.5); q = 0
            while q < len(s):
                if not need[q]: q += 1; continue
                e = q
                while e + 1 < len(s) and need[e + 1]: e += 1
                f, q = q, e + 1; run = e - f + 1
                ends = [0 <= v < len(s) and d[v] < line[v] + 4.5 if not np.isnan(line[min(max(v, 0), len(s) - 1)]) else False for v in (f - 1, e + 1)]
                stop = [e_ or 0 <= v < len(s) and hit[v] for e_, v in zip(ends, (f - 1, e + 1))]      # a house, or the corner of a side street
                if run < 3 or run < 6 and not all(ends) or run > 90 or run > 35 and not all(stop) or not any(stop): continue
                if run < 5 and (d[f:e + 1] > 23).any() or run < 8 and (d[f:e + 1] > 23).mean() > .6: stats["maybe an alley, left open"] += 1; continue
                pts = [X[f] - D[f] * .5 * ends[0]] + [X[v] for v in range(f + 6, e - 2, 6)] + [X[e] + D[e] * .5 * ends[1]]; path = LineString(pts).simplify(.08)
                if path.length < 2.5 or len(stree.query(path, predicate="dwithin", distance=.35)) or any(H[v].intersection(path).length > .8 for v in tree.query(path, predicate="intersects")): continue
                if any(path.distance(t) < 2.5 for t in taken[-40:]) or bad.intersects(path): continue
                taken.append(path); gate = min(3.2, path.length * .6); r = random.Random(zlib.crc32(str(round(X[f][0])).encode())); a0 = (path.length - gate) * (.15 + .7 * r.random()); stats["yards"] += 1
                q0 = [0, *(path.project(Point(v)) for v in path.coords[1:-1]), path.length]
                cuts = sorted({round(v, 2) for v in q0 if not a0 - .5 < v < a0 + gate + .5} | {round(a0, 2), round(a0 + gate, 2)})
                for u, v in zip(cuts[:-1], cuts[1:]):
                    if v - u > .15: a, b = path.interpolate(u), path.interpolate(v); out.append([round(a.x, 1), round(a.y, 1), round(b.x, 1), round(b.y, 1), int(abs(u - round(a0, 2)) < .01)]); stats["yard wall m"] += round(v - u)
    return out
