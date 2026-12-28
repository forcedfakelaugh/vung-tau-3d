"""How wide every road is: OSM width and lanes first, then what the map leaves free: the other half of a divided road, and the house fronts.
The page reads much from the width: >= 8 has 3 m pavements, 5 to 8 has 1.5 m, 11 and 22 are the two forms of Thùy Vân, 13 one way has four lanes."""
import re
from collections import Counter, defaultdict
import numpy as np
import shapely
from shapely.geometry import LineString
from shapely.strtree import STRtree

CLASS = dict(primary=13, secondary=10, tertiary=8, residential=5.5, unclassified=5.5, living_street=5.5, service=3.5, primary_link=7, secondary_link=6, tertiary_link=6,
             cycleway=2.4, pedestrian=4, footway=1.8, path=1.4, steps=2.4, track=3)
MAIN = ("primary", "secondary", "tertiary")
ONE, TWO = {1: 5, 2: 8, 3: 10.5, 4: 13, 5: 16, 6: 19}, {1: 4, 2: 8, 3: 10, 4: 14, 5: 17, 6: 20}      # metres for so many lanes, with the edge strips
LANES1 = dict(primary=3, secondary=2, tertiary=2)      # one-way half without a lane count
STREET = MAIN + ("residential", "unclassified", "living_street", "service", "primary_link", "secondary_link", "tertiary_link")
number = lambda v: float(m[0]) if v and (m := re.match(r"[\d.]+", v)) else None

def widths(ways, houses):
    """ways: [(tags, LineString)], houses: footprints. Returns the widths and why each one changed."""
    n = len(ways); W = np.zeros(n); floor = np.zeros(n); why = [""] * n; cls = [t["highway"] for t, _ in ways]
    one = [t.get("oneway") == "yes" or t.get("junction") == "roundabout" for t, _ in ways]; fixed = [t.get("name") == "Thùy Vân" for t, _ in ways]
    usual = defaultdict(Counter)                        # lanes of the same street elsewhere
    for (t, l), o in zip(ways, one):
        if t.get("name") and number(t.get("lanes")): usual[t["name"], t["highway"], o][int(number(t["lanes"]))] += l.length
    for i, (t, l) in enumerate(ways):
        c, o = cls[i], one[i]; W[i] = CLASS[c]; floor[i] = 3
        if fixed[i]: W[i] = 11 if t.get("oneway") else 22; continue
        k = number(t.get("lanes")); k = int(k) if k else None; own = k is not None
        if not k and (u := usual.get((t.get("name"), c, o))): k = u.most_common(1)[0][0]
        if c in MAIN:
            if not k and o: k = LANES1[c]
            if k: W[i] = (ONE if o else TWO)[min(max(k, 1), 6)]
            floor[i] = max(5, 2.75 * k if own else 0, 5.5 if c == "tertiary" else 6)
        elif c.endswith("_link") or c in ("residential", "unclassified"):
            if o and c != "residential" and (k or 1) < 2: W[i] = min(W[i], 5)
            elif k and k > 2: W[i] = max(W[i], 3.25 * k)
        if (w := number(t.get("width"))) and c in STREET: W[i] = w - 12 if w > 18 else w; floor[i] = W[i] * .8; why[i] = "width tag"
        elif W[i] != CLASS[c]: why[i] = "lanes"
    # samples along every street, with the direction there
    P, D, I = [], [], []
    for i, (t, l) in enumerate(ways):
        if cls[i] not in STREET: continue
        a = min(6, l.length * .2); s = np.linspace(a, l.length - a, max(2, int((l.length - 2 * a) / 6) + 1)); q = shapely.get_coordinates(shapely.line_interpolate_point(l, s)); d = shapely.get_coordinates(shapely.line_interpolate_point(l, np.minimum(s + 1, l.length))) - shapely.get_coordinates(shapely.line_interpolate_point(l, np.maximum(s - 1, 0)))
        P.append(q); D.append(d / np.maximum(np.hypot(*d.T), 1e-6)[:, None]); I.append(np.full(len(q), i))
    P, D, I = np.vstack(P), np.vstack(D), np.concatenate(I); N = np.c_[-D[:, 1], D[:, 0]]; first = np.searchsorted(I, np.arange(n + 1))
    # the partner of a one-way half: both give way in proportion until a median is left
    halves = [i for i in range(n) if one[i] and cls[i] in STREET and ways[i][1].length > 12]; tree = STRtree([ways[i][1] for i in halves]); h_ = np.array(halves)
    room = np.full((len(P), 1), np.inf)[:, 0]; mine = np.flatnonzero(np.isin(I, h_))
    ray = shapely.linestrings(np.stack([P[mine] - N[mine] * 22, P[mine] + N[mine] * 22], 1)); a, b = tree.query(ray, predicate="intersects")
    want = W.copy()
    for k, j in zip(mine[a], h_[b]):
        i = I[k]
        if i == j or fixed[i] and fixed[j]: continue
        x = shapely.get_coordinates(ways[j][1].intersection(LineString([P[k] - N[k] * 22, P[k] + N[k] * 22])))
        if not len(x): continue
        gap = np.abs((x - P[k]) @ N[k]).min(); s = ways[j][1].project(shapely.Point(x[0])); u = shapely.get_coordinates([ways[j][1].interpolate(max(s - 2, 0)), ways[j][1].interpolate(s + 2)]); e = u[1] - u[0]
        if gap < 1.5 or abs(e @ D[k]) < .96 * np.hypot(*e): continue
        link = cls[i].endswith("_link"), cls[j].endswith("_link")
        if link[1] and not link[0]: continue            # the ramp gives way, not the avenue
        free = 2 * (gap - np.clip(gap * .1, .5, 2.5)); room[k] = min(room[k], free - want[j] if fixed[j] or link[0] and not link[1] else free * want[i] / (want[i] + want[j]))
    for i in halves:
        r = room[first[i]:first[i + 1]]
        if fixed[i] or not len(r): continue
        v = np.percentile(np.where(np.isinf(r), 99, r), 25)
        if v < W[i]: W[i] = max(v, 4 if cls[i] in MAIN else 3); floor[i] = min(floor[i], W[i]); why[i] = "median"
    # house fronts: free distance to the left and right of the centre line; a house that the line runs through says nothing about the width
    F = np.full((len(P), 2), 14.); tree = STRtree(houses); H = np.array(houses, object)
    inside = set(zip(*tree.query(shapely.points(P), predicate="within")))
    for side in (0, 1):
        ray = shapely.linestrings(np.stack([P, P + N * (14 if side else -14)], 1)); a, b = tree.query(ray, predicate="intersects")
        if inside: k = np.array([(x, y) not in inside for x, y in zip(a, b)]); a, b = a[k], b[k]
        np.minimum.at(F[:, side], a, shapely.distance(shapely.points(P[a]), shapely.intersection(ray[a], H[b])))
    for i in range(n):
        f = F[first[i]:first[i + 1]]
        if fixed[i] or not len(f) or ways[i][1].length < 12: continue
        both, near = f.sum(1), 2 * f.min(1); v = min(np.percentile(both, 25) - .6, np.percentile(near, 30) + .6)
        if W[i] >= 8 and not one[i]: v = min(v, max(8, np.percentile(both, 40) - 5))      # leave a pavement
        if v < W[i]: W[i] = max(v, floor[i]); why[i] = "fronts"
    # short pieces follow the street they belong to
    ends = defaultdict(list)
    for i, (t, l) in enumerate(ways):
        for q in (l.coords[0], l.coords[-1]): ends[round(q[0], 1), round(q[1], 1)].append(i)
    for i in sorted(range(n), key=lambda i: ways[i][1].length):
        t, l = ways[i]
        if l.length > 90 or fixed[i] or "width" in t or cls[i] not in STREET: continue
        near = [j for q in (l.coords[0], l.coords[-1]) for j in ends[round(q[0], 1), round(q[1], 1)] if j != i and cls[j] == cls[i] and one[j] == one[i] and ways[j][0].get("name") == t.get("name") and ways[j][1].length > l.length and not fixed[j]]
        if near and (not number(t.get("lanes")) or number(t["lanes"]) == number(ways[near[0]][0].get("lanes"))): W[i] = min(W[j] for j in near)
    W = np.where(fixed, W, np.floor(W * 2 + 1e-6) / 2)
    for i in range(n):
        if one[i] and cls[i] in MAIN and why[i] == "median" and 7.5 <= W[i] < 8: W[i] = 8      # these have full pavements; half a metre of line is left between the halves
    for i in range(n):                                  # numbers with a meaning of their own in the page
        if not fixed[i] and W[i] in (11, 22): W[i] -= .5
        if one[i] and 13 < W[i] < 14: W[i] = 13
    return [float(v) if v % 1 else int(v) for v in W], why
