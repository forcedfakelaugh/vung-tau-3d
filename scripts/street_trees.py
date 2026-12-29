"""Real street trees: crowns measured from the air, checked against street photos, then set on the pavement or median of our streets.
  uv run --with rasterio python scripts/fetch_street_trees.py WORK
  uv run --with numpy,scipy,scikit-image,shapely python scripts/street_trees.py build WORK    -> data/raw/street_trees.json.gz
  uv run --with numpy,scipy,scikit-image,shapely python scripts/street_trees.py tiles         -> `street` in public/data/t/*.json
Run `tiles` again whenever houses or road widths change (after prepare.py or any step that writes widths into world.json); running it twice changes nothing more.
WORK/photos.json (optional: `build`, then scripts/street_photos.py, then `build` again): what photos say of each crown, and trees they show beside it.

data/raw/street_trees.json.gz: { kinds, src, rows: [x, z, kind, height m, crown diameter m, src, sure] }, x and z in world metres where the crown is, not yet moved off the road.
  src 0 crown in the canopy map; 1 the same, seen in photos too; 2 inside an unbroken crown row, set at the spacing of its neighbours; 3 seen in photos only.
  sure 0..100. Kinds: seen in photos on the streets listed in LOOK, elsewhere GUESSED from height, coast and neighbours.
Tile: street = flat whole numbers, five a tree: x and z from the tile corner in decimetres, kind (low four bits index STREET in src/plants-street.js; add 16 round pit, 32 unpaved), height and crown diameter in decimetres."""
import collections, glob, gzip, json, math, os, pathlib, subprocess, sys
import numpy as np, shapely
from shapely.strtree import STRtree

ROOT = pathlib.Path(__file__).resolve().parent.parent
K = math.cos(math.radians(10.337)) * 111320
KINDS = ['sao', 'dau', 'bang', 'phuong', 'muong', 'xacu', 'keo', 'cau', 'codau', 'dua', 'su', 'bangdl']; N = {k: i for i, k in enumerate(KINDS)}
CODE = N | {'banglang': 12, 'me': 13, 'tung': 14, 'thong': 15}      # index in STREET of src/plants-street.js: only photos give the last four, the map never does
W = json.loads((ROOT / 'public/data/world.json').read_text()); NAMES = json.loads((ROOT / 'public/data/p/streets.json').read_text()); G = W['grid']; X0, Z0 = G['x0'], G['z0']; X1, Z1 = X0 + (G['nx'] - 1) * 10, Z0 + (G['nz'] - 1) * 10
SKIP = ('track', 'path', 'footway', 'steps', 'pedestrian')
name = lambda i: NAMES['streets'][NAMES['roads'][i]] if i < len(NAMES['roads']) and NAMES['roads'][i] >= 0 else ''
hashed = lambda *a: (math.sin(sum(v * k for v, k in zip(a, (12.9898, 78.233, 37.719)))) * 43758.5453) % 1

class Roads:
    def __init__(s):
        s.S = np.array([(p[j], p[j + 1], p[j + 2], p[j + 3], r[1], i) for i, r in enumerate(W['roads']) for p in [r[2]] for j in range(0, len(p) - 2, 2) if r[0] not in SKIP or r[1] >= 5]); s.t = STRtree(shapely.linestrings(s.S[:, :4].reshape(-1, 2, 2))); s.len = np.hypot(s.S[:, 2] - s.S[:, 0], s.S[:, 3] - s.S[:, 1])
        ends = collections.Counter(); arms = collections.defaultdict(list)
        for i, r in enumerate(W['roads']):
            if r[1] < 5 or r[0] in SKIP: continue
            p = np.reshape(r[2], (-1, 2))
            for j, q in enumerate(p):
                for d in (-1, 1):
                    if 0 <= j + d < len(p): e = p[j + d] - q; arms[tuple(np.round(q, 1))].append((r[1], *(e / (np.hypot(*e) or 1))))
        s.nodes = [(k, a) for k, a in arms.items() if len(a) > 2]; s.nt = STRtree(shapely.points([k for k, _ in s.nodes]))
    def near(s, x, z, r):                                 # carriageway edges round a point: distance (below 0 on the road), nearest point of the middle line, segment
        q = s.t.query(shapely.Point(x, z), predicate='dwithin', distance=r + 13); a = s.S[q]; e = a[:, 2:4] - a[:, :2]; t = np.clip(((x - a[:, 0]) * e[:, 0] + (z - a[:, 1]) * e[:, 1]) / np.maximum((e * e).sum(1), 1e-9), 0, 1); c = a[:, :2] + e * t[:, None]
        d = np.hypot(x - c[:, 0], z - c[:, 1]) - a[:, 4] / 2; o = np.argsort(d); o = o[d[o] < r]; return d[o], c[o], q[o]

def merc(x, z): lo, la = 107.083 + x / K, 10.337 - z / 110574; return lo * 111319.49079327358, np.log(np.tan(np.pi / 4 + np.radians(la) / 2)) * 6378137

# --- crowns
def crowns(work):
    from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates as mc, maximum_filter
    from skimage.draw import polygon
    from skimage.segmentation import watershed
    d = np.load(work / 'canopy.npz'); A, t = d['a'].astype(np.float32), d['t']
    px = lambda x, z: ((merc(x, z)[0] - t[2]) / t[0] - .5, (merc(x, z)[1] - t[5]) / t[4] - .5); at = lambda x, z: mc(A, px(x, z)[::-1], order=1)
    # The pictures behind the map lie up to 9 m beside ours, in slow swells: look every 250 m for the shift that leaves the least canopy on roofs.
    nx, nz = int(X1 - X0), int(Z1 - Z0); B = np.zeros((nz, nx), np.float32); C = np.concatenate([np.minimum(at(*np.meshgrid(np.arange(X0, X0 + nx), np.arange(z, min(z + 500, Z0 + nz)))), 8) for z in np.arange(Z0, Z0 + nz, 500)])[:nz]
    for f in glob.glob(str(ROOT / 'public/data/t/*.json')):
        for _, _, p, *_ in json.load(open(f))['buildings']: q = np.reshape(p, (-1, 2)); r = polygon(q[:, 1] - Z0, q[:, 0] - X0, B.shape); B[r] = 1
    P, HW, gx, gz = 9, 300, np.arange(125, nx, 250), np.arange(125, nz, 250); D = np.full((2, len(gz), len(gx)), np.nan)
    for a, j in enumerate(gz):
        for b, i in enumerate(gx):
            j0, j1, i0, i1 = max(j - HW, P), min(j + HW, nz - P), max(i - HW, P), min(i + HW, nx - P); h = B[j0:j1, i0:i1]
            if h.sum() < 15000: continue
            S = gaussian_filter(np.array([[(C[j0 - u:j1 - u, i0 - v:i1 - v] * h).sum() for v in range(-P, P + 1)] for u in range(-P, P + 1)]), 1); u, v = np.unravel_index(S.argmin(), S.shape); D[:, a, b] = v - P, u - P
    for A_ in D:                                          # odd ones out follow their neighbours, empty places the nearest known
        m = np.array([[np.nanmedian(A_[max(j - 1, 0):j + 2, max(i - 1, 0):i + 2]) if not np.isnan(A_[j, i]) else np.nan for i in range(A_.shape[1])] for j in range(A_.shape[0])]); bad = np.isnan(A_) | (abs(A_ - m) > 2); A_[bad] = m[bad]
        k = distance_transform_edt(np.isnan(A_), return_distances=False, return_indices=True); A_[:] = A_[tuple(k)]
    shift = lambda k, x, z: mc(D[k], [(z - Z0 - 125) / 250, (x - X0 - 125) / 250], order=1, mode='nearest'); high = lambda x, z: at(x - shift(0, x, z), z - shift(1, x, z))
    out, st = [], .6
    for bz in np.arange(Z0, Z1, 600):
        for bx in np.arange(X0, X1, 600):
            xs, zs = np.arange(bx - 12, bx + 612, st), np.arange(bz - 12, bz + 612, st); H = high(*np.meshgrid(xs, zs))
            if H.max() < 3: continue
            S = gaussian_filter(H, 1.5); j, i = np.nonzero((S == maximum_filter(S, 5)) & (S > 2)); mk = np.zeros(S.shape, np.int32); mk[j, i] = np.arange(1, len(j) + 1); L = watershed(-S, mk, mask=H > 1.5).ravel()
            ar = np.bincount(L, minlength=len(j) + 1)[1:] * st * st; top = np.zeros(len(j) + 1); np.maximum.at(top, L, H.ravel()); top = top[1:]
            ok = (xs[i] >= bx) & (xs[i] < bx + 600) & (zs[j] >= bz) & (zs[j] < bz + 600) & (top >= 2.5) & (ar > 4); out.append(np.c_[xs[i], zs[j], top, 2 * np.sqrt(ar / np.pi)][ok])
    return np.concatenate(out), high

# --- kinds. What photos of 2024 to 2026 show, street by street: [name, x0, x1, z0, z1, kinds with weights]. Heights go with them: tall crowns take the tall kinds.
ALL = (-1e5, 1e5, -1e5, 1e5); far = 1e5
LOOK = [
    ['Lê Lợi', -far, far, -1330, far, dict(muong=.7, xacu=.2, bang=.1)], ['Lê Lợi', -far, far, -2900, -1330, dict(sao=.62, dau=.12, bang=.14, muong=.12)], ['Lê Lợi', *ALL, dict(sao=.35, muong=.35, xacu=.2, bang=.1)],
    ['Trần Hưng Đạo', *ALL, dict(dau=.62, xacu=.3, sao=.08)], ['Quang Trung', *ALL, dict(bang=.75, phuong=.1, su=.15)],
    ['Thùy Vân', -far, far, -40, far, dict(bang=.75, dua=.25)], ['Thùy Vân', *ALL, dict(bang=.7, muong=.15, dua=.15)],
    ['Trương Công Định', -far, -350, -far, far, dict(xacu=.6, dau=.2, muong=.2)], ['Trương Công Định', -350, 60, -far, far, dict(muong=.5, sao=.3, bang=.2)], ['Trương Công Định', *ALL, dict(sao=.4, bangdl=.25, muong=.25, bang=.1)],
    ['Ba Cu', *ALL, dict(muong=.45, sao=.3, bang=.15, xacu=.1)], ['Thống Nhất', -far, -480, -far, far, dict(xacu=.5, dau=.3, muong=.2)], ['Thống Nhất', *ALL, dict(muong=.7, bangdl=.2, sao=.1)],
    ['Lê Hồng Phong', 1040, far, -far, far, dict(cau=.5, bang=.3, su=.2)], ['Lê Hồng Phong', *ALL, dict(sao=.72, xacu=.2, muong=.08)], ['Nguyễn An Ninh', *ALL, dict(dau=.3, sao=.3, xacu=.2, muong=.2)], ['Bình Giã', *ALL, dict(sao=.85, muong=.15)],
    ['Võ Thị Sáu', *ALL, dict(sao=.8, dau=.2)], ['Hoàng Hoa Thám', *ALL, dict(muong=.62, sao=.2, xacu=.18)], ['Phan Chu Trinh', *ALL, dict(muong=.6, bang=.2, phuong=.1, sao=.1)],
    ['Hạ Long', *ALL, dict(bang=.86, phuong=.1, su=.04)], ['Trần Phú', -1700, far, -far, -3300, dict(muong=.4, bang=.35, sao=.25)], ['Trần Phú', *ALL, dict(bang=.78, phuong=.12, su=.1)],
    ['Đường 30 Tháng 4', -far, 1900, -far, far, dict(sao=.5, muong=.3, xacu=.2)], ['Đường 30 Tháng 4', *ALL, dict(keo=.8, bangdl=.1, muong=.1)], ['Đường 3 Tháng 2', *ALL, dict(xacu=.35, muong=.4, sao=.25)],
]
MEDIAN = {'Nguyễn An Ninh': dict(muong=.8, phuong=.2), 'Đường 3 Tháng 2': dict(muong=.85, phuong=.15), 'Trương Công Định': dict(codau=.5, muong=.5), 'Bình Giã': dict(phuong=.4, muong=.4, codau=.2)}
RANGE = dict(sao=(6, 23), dau=(8, 24), bang=(4, 14), phuong=(4, 12), muong=(4, 15), xacu=(8, 22), keo=(4, 12), cau=(6, 14), codau=(4, 10), dua=(6, 14), su=(3, 7), bangdl=(4, 12))
def kind(street, x, z, h, coast, median):
    row = next((r for r in LOOK if r[0] == street and r[1] <= x < r[2] and r[3] <= z < r[4]), None); seen = row is not None; w = MEDIAN.get(street) if median else None; w = w or (row and row[5])
    if not w:                                             # guessed: one kind leads along a street
        lead = ['sao', 'muong', 'bang', 'sao', 'xacu', 'muong', 'phuong', 'bangdl'][int(hashed(sum(map(ord, street)), len(street)) * 8)] if street else ['bang', 'muong', 'sao', 'phuong'][int(hashed(x // 160, z // 160) * 4)]
        w = {'bang': .72, 'phuong': .14, 'su': .1, lead: .04} if coast else {lead: .7, 'bang': .1, 'muong': .1, 'sao': .1}
    fit = {k: v * (1 if RANGE[k][0] <= h <= RANGE[k][1] + 1 else .06) for k, v in w.items()}; t = hashed(x, z, 3) * sum(fit.values())
    for k, v in fit.items():
        t -= v
        if t <= 0: return k, seen
    return k, seen

# Rows that photos show and the map (older pictures) does not: date palms planted along Thùy Vân in 2024. Their nearest agreed model is the oil palm.
# And young keo with narrow crowns on both sides of 30 Tháng 4, seen in every photo from the junction with 3 Tháng 2 on, hardly one of them in the map.
# Bàng on the land side of Hạ Long and date palms at its southern end; round dark crowns on both sides of Bình Giã. Spacing of these rows is judged by eye from the photos.
# [street, x0, x1, z0, z1, kind, spacing, height, crown, 1 the east side, -1 the west side, 0 both, crowns of the map: 0 out of date, 1 stay and the row fills between them]
ROWS = [('Thùy Vân', -far, far, -1000, -40, 'codau', 9, 7, 5, 1, 0), ('Thùy Vân', -far, far, -620, -60, 'codau', 9, 6, 5, -1, 0),
        ('Đường 30 Tháng 4', 1900, 7650, -far, far, 'keo', 11, 7.6, 6.5, 0, 1),
        ('Hạ Long', -far, -330, 60, 1000, 'bang', 11, 8, 8, 1, 1), ('Hạ Long', -300, 60, 1040, 1260, 'codau', 9, 7, 5, 0, 1),
        ('Bình Giã', 780, 1240, -2420, -1880, 'sao', 13, 8.5, 6, 0, 1)]

def build(work):
    R = Roads(); T, high = crowns(work); P = shapely.points(T[:, :2]); i, j = R.t.query(P, predicate='dwithin', distance=12 + 12); seg = R.S[j]; e = seg[:, 2:4] - seg[:, :2]; q = T[i, :2] - seg[:, :2]; u = np.clip((q * e).sum(1) / np.maximum((e * e).sum(1), 1e-9), 0, 1)
    d = np.hypot(*(q - e * u[:, None]).T) - seg[:, 4] / 2; d[seg[:, 4] < 5] = 99; best = np.full(len(T), 99.); np.minimum.at(best, i, d); T = T[(best < 12) & (best > -5.5)]; np.save(work / 'crowns.npy', T)
    photo = json.loads((work / 'photos.json').read_text()) if (work / 'photos.json').exists() else dict(crowns={}, rows=[])
    shore = STRtree([shapely.Polygon(np.reshape(p, (-1, 2))) for p in W['cover'].get('water', []) + W['cover'].get('sand', []) if len(p) > 6]); rows = []; gone = 0
    def add(x, z, h, dia, src, sure, k=None):
        dd, c, s = R.near(x, z, 14); s = [v for v in s if R.S[v, 4] >= 5]
        if not s: return
        coast = len(shore.query(shapely.Point(x, z), predicate='dwithin', distance=90)) > 0; st = name(int(R.S[s[0], 5])); med = middle(R, x, z) is not None
        if k: seen = True
        else: k, seen = kind(st, x, z, h, coast, med)
        lo, hi = RANGE[k]; rows.append([round(x, 1), round(z, 1), N[k], round(min(max(h, lo), hi), 1), round(dia, 1), src, round(sure * (1 if seen else .8))])
    for x, z, top, dia in T.tolist():
        h = 1.25 * top + 2; f = photo['crowns'].get(f'{x:.1f},{z:.1f}'); src, sure = 0, 70                # against 1,400 crowns seen in photos the map reads about a third too low
        if f:
            views, ph, none = f
            if none > .6 and views > 1: gone += 1; continue
            if views > 1 and none < .4: src, sure = 1, 90; h = (h + min(max(ph, h * .7), h * 1.5)) / 2 if ph > 0 else h
        if any(r[0] == name(int(R.S[s, 5])) and r[1] <= x < r[2] and r[3] <= z < r[4] for r in ROWS if not r[10] for s in R.near(x, z, 6)[2][:1]): continue
        add(x, z, h, dia, src, sure)
    for x, z, h, views in photo['rows']: add(x, z, min(h, 13), min(max(h * .75, 5), 9), 3, min(50 + views * 3, 80))
    # long crowns in a row: the watershed joins neighbours, so a gap that is under leaves all the way gets its trees
    t = np.array([r[:2] for r in rows]); tr = STRtree(shapely.points(t)); own = len(rows)
    for (kind_, w, p, *_), i in zip(W['roads'], range(len(W['roads']))):
        if w < 5 or kind_ in SKIP: continue
        line = shapely.LineString(np.reshape(p, (-1, 2)))
        for side in (-1, 1):
            o = line.parallel_offset(w / 2 + 1, 'left' if side > 0 else 'right')
            if o.is_empty or o.geom_type != 'LineString' or o.length < 14: continue
            near = tr.query(o, predicate='dwithin', distance=4.5); a = np.sort([o.project(shapely.Point(*t[n])) for n in near])
            for s0, s1 in zip(a, a[1:]):
                n = int(round((s1 - s0) / 7.5))          # 6 to 8 m between trunks in the dense rows of the photos
                if n < 2 or s1 - s0 > 60: continue
                q = [o.interpolate(s0 + (s1 - s0) * v / n) for v in range(1, n)]; m = np.arange(s0, s1, 1.5); l0, l1 = (np.array([o.interpolate(v).coords[0] for v in m + e]) for e in (-.3, .3)); f = (l1 - l0) / np.maximum(np.hypot(*(l1 - l0).T), .1)[:, None]
                c = np.max([high(l0[:, 0] - f[:, 1] * v, l0[:, 1] + f[:, 0] * v) for v in (-2.5, 0, 2.5)], 0)      # our streets lie a little beside the real ones
                if (c > 3).mean() < .8: continue
                for n, v in enumerate(q, 1): add(v.x, v.y, 1.25 * float(c[min(int(len(c) * n / (len(q) + 1)), len(c) - 1)]) + 2, 8.5, 2, 55)
    filled = len(rows) - own
    for st, xa, xb, za, zb, k, gap, h, dia, east, stay in ROWS:
        have = STRtree(shapely.points([r[:2] for r in rows]))
        for i, (c, w, p, *_) in enumerate(W['roads']):
            if name(i) != st or w < 8: continue
            line = shapely.LineString(np.reshape(p, (-1, 2)))
            for side in (-1, 1):
                for s in np.arange(gap / 2, line.length, gap):
                    a, b = line.interpolate(max(s - .5, 0)), line.interpolate(min(s + .5, line.length)); l = math.hypot(b.x - a.x, b.y - a.y); x, z = (a.x + b.x) / 2 - (b.y - a.y) / l * side * (w / 2 + 1), (a.y + b.y) / 2 + (b.x - a.x) / l * side * (w / 2 + 1)
                    if xa <= x < xb and za <= z < zb and (x - (a.x + b.x) / 2) * east >= 0 and middle(R, x, z) is None and not (stay and len(have.query(shapely.Point(x, z), predicate='dwithin', distance=7))): add(x, z, h * (.85 + .3 * hashed(x, z)), dia, 3, 60, k)
    rows.sort(key=lambda r: (r[0] // 100, r[1])); out = dict(about='Street trees of Vũng Tàu. Crowns: Canopy Height Maps v2, Meta and World Resources Institute, CC BY 4.0; checked against Mapillary photos (CC BY-SA 4.0). Fields and codes: scripts/street_trees.py.', kinds=KINDS, src=['canopy', 'canopy, seen in photos', 'row under one canopy', 'seen in photos only'], rows=rows)
    with gzip.GzipFile(ROOT / 'data/raw/street_trees.json.gz', 'w', mtime=0) as f: f.write(json.dumps(out, separators=(',', ':'), ensure_ascii=False).encode())
    print(len(rows), 'trees by source', collections.Counter(r[5] for r in rows), 'no longer there', gone, 'filled', filled)

# --- on our streets
def middle(R, x, z):                                      # on a median: middle of the strip, its width and the way across; None elsewhere
    d, c, s = R.near(x, z, 16)
    if len(d) < 2 or R.S[s[0], 4] < 5: return None
    a = R.S[s[0]]; e = (a[2:4] - a[:2]) / (np.hypot(*(a[2:4] - a[:2])) or 1); n = np.array([-e[1], e[0]]); v = (np.array([x, z]) - c[0]) @ n; n = n * (1 if v >= 0 else -1)
    for k in range(1, len(d)):
        b = R.S[s[k]]; f = (b[2:4] - b[:2]) / (np.hypot(*(b[2:4] - b[:2])) or 1)
        if b[4] < 5 or abs(e @ f) < .94: continue
        g = (c[k] - c[0]) @ n - a[4] / 2 - b[4] / 2
        if .5 < g < 16 and (c[k] - c[0]) @ n > 0 and name(int(a[5])) == name(int(b[5])): return c[0] + n * (a[4] / 2 + g / 2), g, n, c[0] + n * a[4] / 2, e @ f > 0
    return None

# Side relative to the survey direction, independent of the order of each OSM way.
def section(row, x, z, dx, dz, ux, uz):
    if not row or 'rows' not in row: return None
    station, forward = (x, dx) if row['axis'] == 'x' else (-z, -dz)
    for start, end, left, right, high, wide, _, kind in row['rows']:
        if start <= station < end:
            side = int((dx * uz - dz * ux) * forward > 0)
            def pick(v): return v[side] if isinstance(v, list) else v
            return 60 / (left, right)[side] if (left, right)[side] else math.inf, pick(high), pick(wide), pick(kind)   # 0: photos show no tree on this side

# Same station as sidewalk rows. [start, end, step, height, crown, kind, photo].
# Unlike the legacy service-lane median, these strips may separate two wide lanes.
def median_section(row, x, z):
    station = x if row.get('axis') == 'x' else -z
    for start, end, gap, high, wide, kind, _ in row.get('medianRows', ()):
        if start <= station < end: return gap, high, wide, kind

def tiles():
    D = json.loads(gzip.decompress((ROOT / 'data/raw/street_trees.json.gz').read_bytes())); R = Roads(); T = W['tile']; files = sorted(glob.glob(str(ROOT / 'public/data/t/*_*.json'))); tile = {pathlib.Path(f).stem: json.load(open(f)) for f in files}
    outline = {(k, q[0]): q[1] for k, l in W.get('trim', {}).items() for q in l}      # fronts that make way for the measured width of a street
    rings = [shapely.Polygon(np.reshape(p, (-1, 2))) for k, t in tile.items() for i, b in enumerate(t['buildings']) for p in [outline.get((k, i), b[2])] if len(p) > 5]; houses = STRtree(rings); yards = STRtree([shapely.LineString([y[:2], y[2:4]]) for t in tile.values() for y in t.get('yards', [])])
    near = lambda tr, x, z, r: len(tr.query(shapely.Point(x, z), predicate='dwithin', distance=r)) > 0
    put, taken = collections.defaultdict(list), collections.defaultdict(list); lost = collections.Counter(); at = []
    def crowd(x, z, r, normal=None):
        n = math.ceil(r / 8); offsets = range(-n, n + 1)
        return any(math.hypot(x - a, z - b) < r and (normal is None or abs((a-x)*normal[0] + (b-z)*normal[1]) < 5)
                   for u in offsets for v in offsets for a, b in taken.get((int(x // 8) + u, int(z // 8) + v), ()))
    def mouth(x, z):                                      # corners and the zebra crossings behind them
        for n in R.nt.query(shapely.Point(x, z), predicate='dwithin', distance=34):
            (a, b), arms = R.nodes[n]; dx, dz = x - a, z - b
            for w, ex, ez in arms:                        # along this arm the crossing lies behind the edge of the widest road that meets it
                along, off = dx * ex + dz * ez, abs(dx * ez - dz * ex); cross = max((v for v, fx, fz in arms if abs(ex * fx + ez * fz) < .8), default=0)
                if cross and -1 < along < cross / 2 + 6 and off < w / 2 + 4.5: return True
        return False
    open_ = STRtree([shapely.LineString([b[:2], b[2:4]]) for b in W.get('boxes', [])])
    def box(x, z):                                        # inside a junction of a divided road (scripts/crossings.mjs) or on the zebras round it; 4.6 is STRIPE in src/roads.js
        for n in open_.query(shapely.Point(x, z), predicate='dwithin', distance=40):
            a, b, c, d, w = W['boxes'][n]; l = math.hypot(c - a, d - b) or 1; ux, uz = (c - a) / l, (d - b) / l; al = (x - a) * ux + (z - b) * uz
            if abs((z - b) * ux - (x - a) * uz) < w / 2 + 1 and -5.6 < al < l + 5.6: return True
        return False
    survey = json.loads((ROOT / 'data/raw/street_trees.json').read_text())['streets']
    access = json.loads(subprocess.check_output(['node', ROOT / 'scripts/tree_access.mjs']))
    doors = STRtree(shapely.polygons(np.array(access['strips'])))
    gates = STRtree(shapely.polygons(np.array(access['gates'])))
    edges = STRtree(shapely.polygons(np.array(access['shopEdges'])))
    sites = STRtree([shapely.Polygon(np.reshape(q, (-1, 2))) for q in access['sites']])
    marks = [(W['marks'][k][:2], r) for k, r in dict(christ=45, lighthouse=22, bachdinh=24, honba=40, tamthang=70).items()]
    # Single-view bearings on the kerb take precedence over aerial peaks.
    pins = {}
    for street, row in survey.items():
        for x, z, _, fork in row.get('trunks', []):
            pins[x, z] = street
            D['rows'].append([x, z, 0, fork + row['m'][3], row['m'][2], 4, 101])

    # Station from Bãi Trước, gap, height and spread estimated against storeys
    # and lamp intervals. Fill only the photographed inland rows after aerial peaks.
    rows = {}
    for street, ids, side in [('Hạ Long', [406, 4742, 407], -1), ('Trần Phú', [5297, 39], 1)]:
        road = shapely.LineString(np.concatenate([np.reshape(W['roads'][i][2], (-1, 2))[::-side] for i in ids]))
        rows[street] = road, side
        for start, end, gap, high, width, photo in survey[street]['hillside']:
            for station in np.arange(start, end, gap):
                p = road.interpolate(station + (hashed(station, gap) - .5) * 2)
                q = road.interpolate(station + 3)
                off = side * (8 if side < 0 else 8.25 if station < 800 else 5.5) / p.distance(q)
                D['rows'].append([p.x - off * (q.y - p.y), p.y + off * (q.x - p.x), 2, high, width, 5, -1])

    # Sample the kerb more finely than the observed spacing. Existing crowns
    # get first choice, then gaps fill from these candidates, avoiding doors.
    footways = STRtree([shapely.LineString(np.reshape(l, (-1, 2))).buffer(w/2) for k, w, l, *_ in W['roads'] if k == 'footway' and len(l) >= 4])
    paths = STRtree([shapely.LineString(np.reshape(l, (-1, 2))).buffer(w/2) for k, w, l, *_ in W['roads'] if k == 'path' and len(l) >= 4])
    # The strip left of a service lane carries its own row, often much
    # smaller than the canopy along the shop side. Keep the central row.
    fill, islands = {}, {}
    for x, z, u, v, w, i in R.S:
        street = name(int(i))
        row = survey.get(street)
        if not row or not ('rows' in row or 'medianRows' in row) or w < 5: continue
        length = math.hypot(u-x, v-z)
        if length < .1: continue
        dx, dz = (u-x)/length, (v-z)/length
        if 'medianRows' in row and ('median' not in row or w > 6.5):
            # Walk the left kerb of each carriageway. Test the centre again
            # below, so a bend or a section boundary cannot move the row.
            for t in np.arange(2, length, 3):
                a, b = x + dx*t + dz*(w/2 + .6), z + dz*t - dx*(w/2 + .6)
                if not median_section(row, a, b): continue
                m = middle(R, a, b)
                if m and m[1] >= 1.1 and median_section(row, *m[0]):
                    islands[a, b] = street
                    D['rows'].append([a, b, 0, 0, 0, 7, -1])
        if 'median' in row and (w <= 6.5 or len(row['median']) > 4):
            gap = row['median'][0]
            for t in np.arange(2, length, gap / 2):
                a, b = x + dx*t + dz*(w/2 + .6), z + dz*t - dx*(w/2 + .6)
                m = middle(R, a, b)
                if m and m[1] >= 1.25:
                    islands[a, b] = street
                    D['rows'].append([a, b, 0, 0, 0, 7, -1])
        for side in (-1, 1):
            ux, uz = -dz * side, dx * side
            for t in np.arange(1.5, length, 3):
                a, b = x + dx*t + ux*(w/2 + 1), z + dz*t + uz*(w/2 + 1)
                if (section(row, a, b, dx, dz, ux, uz) or [math.inf])[0] < math.inf:
                    fill[a, b] = street
                    D['rows'].append([a, b, 0, 0, 0, 6, -2])

    def why(a, b, dia, stretch, dense):
        # Photo rows override guessed shutters, but leave surveyed doors and gates clear.
        if near(gates if dense else doors, a, b, .24) or (not stretch and near(edges, a, b, .24)): return 'door'
        if near(sites, a, b, .45) or any(math.hypot(a-x, b-z) < r for (x, z), r in marks): return 'landmark'
        return 'house' if near(houses, a, b, .45) else 'yard wall' if near(yards, a, b, .3) else 'corner' if mouth(a, b) or box(a, b) else 'another tree' if crowd(a, b, 3.6 if dia < 7 else 4.4) else ''
    measured = collections.Counter(); pinned = 0
    for x, z, k, h, dia, src, sure in sorted(D['rows'], key=lambda r: (-r[6], -r[3])):
        d, c, s = R.near(x, z, 14); big = [v for v in range(len(d)) if R.S[s[v], 4] >= 5]
        if not big: lost['no street'] += 1; continue
        n = big[0]; w = R.S[s[n], 4]; pave = 3 if w >= 8 else 1.5; m = middle(R, x, z); l = math.hypot(x - c[n][0], z - c[n][1]) or 1; ux, uz = (x - c[n][0]) / l, (z - c[n][1]) / l; tries = []
        street = name(int(R.S[s[n], 5]))
        if src == 7 and (not m or islands[x, z] != street): continue
        if src == 4 and (m or street != pins[x, z]): continue
        row = survey.get(street) if not m and (d[n] < (6.5 if w >= 8 else 3.7) or src == 4) else None
        dx, dz = R.S[s[n], 2:4] - R.S[s[n], :2]
        stretch = section(row, x, z, dx, dz, ux, uz)
        # Closed canopy on the outer (north-west) service kerb, not the island.
        dense = stretch and w == 5 and ux < 0 and any(lo <= x < hi for lo, hi, photo in row.get('kerbRows', ()))
        if dense:
            stretch = (6.7, 12.4, 11, 'xacu' if hashed(x, z, 84) < .57 else stretch[3])
        if src == 6 and (not stretch or street != fill[x, z] or d[n] < .5): continue
        if stretch and stretch[0] == math.inf: lost['none in photo'] += 1; continue
        if row and row.get('rowsOnly') and not stretch: row = None
        if src == 5 and (not row or street not in rows): continue
        band = None
        if row and street in rows:
            line, side = rows[street]
            station = line.project(shapely.Point(x, z))
            p, q = line.interpolate(max(0, station - 2)), line.interpolate(station + 2)
            if side * ((q.x-p.x)*(z-p.y) - (q.y-p.y)*(x-p.x)) > 0:
                band = next((r for r in row['hillside'] if r[0] <= station < r[1]), None)
        if src == 5 and not band: continue
        if row:
            gap, fork, spread, depth, density = row['m']
            if src != 4:
                # Thin existing aerial detections, never fill a gap just to complete a row.
                rate = max(.8, min(1.2, h / (fork + depth)))
                h, dia = (fork + depth) * rate, spread * rate
            kinds = row['kinds']
            kind = kinds[-1] if len(kinds) > 1 and hashed(x, z, 19) < .26 else kinds[0]
            # Low four bits are the mesh, high bits select the pavement stamp.
            k = CODE[kind] + {'tròn': 16, 'cỏ': 32, 'đất': 32}.get(row['pit'], 0)
            spacing = min(14, gap * (.72 if density >= 55 else .82))
            if band:
                rate = .92 + .16 * hashed(x, z, 53)
                h, dia = band[3] * rate, band[4] * rate
                spacing = band[2] * .76
                k = k // 16 * 16 + N['phuong' if hashed(x, z, 19) < .19 else 'bang']
            if stretch:
                gap, high, wide, kind = stretch
                rate = .9 + .2 * hashed(x, z, 53)
                h, dia = high * rate, wide * rate
                spacing = gap * .74
                k = k // 16 * 16 + CODE[kind]
        if m:
            q, g, v, edge, parallel = m; a = min(max((np.array([x, z]) - edge) @ v, 1), g - 1) if g > 4 else g / 2; tries = [tuple(edge + v * a)]
            spec = survey.get(street, {})
            # Between two roads travelling the same way use the young service row.
            if parallel and 'medianRows' in spec and any(math.hypot(q[0]-u, q[1]-z0) <= r for u, z0, r, _ in spec.get('clear', [])): continue
            centre = None if parallel and 'median' in spec else median_section(spec, *q)
            profile = centre or spec.get('median')
            if centre or profile and (len(profile) > 4 or src == 7 or w <= 6.5 or any(R.S[j, 4] <= 6.5 and name(int(R.S[j, 5])) == street and dist < g for dist, j in zip(d, s))):
                gap, high, wide, kind = profile[:4]
                if len(profile) > 4 and hashed(x, z, 31) < .5: high, wide, kind = profile[4:]      # the lower trees between the palms
                rate = .9 + .2 * hashed(x, z, 53)
                k, h, dia = CODE[kind] + 32, high * rate, wide * rate
                tries = [tuple(q)]
                if crowd(*q, gap * (.9 if centre else .77), v): continue
            if g < 1.1: lost['thin median'] += 1; continue
        elif stretch and w == 5 and (street == 'Đường 3 Tháng 2' or street == 'Võ Nguyên Giáp' and ux < 0 and -9430 < z < -8300):
            # Grass behind the red footway along the service lane.
            tries = [(c[n][0] + ux * (w / 2 + o), c[n][1] + uz * (w / 2 + o)) for o in ((1.55, 1.95, 1.2, 2.4) if dense else (2.25, 1.85, 2.7))]
        elif d[n] < -4.5: lost['over the road'] += 1; continue
        elif d[n] < (6.5 if w >= 8 else 3.7): tries = [(c[n][0] + ux * (w / 2 + o), c[n][1] + uz * (w / 2 + o)) for o in ((1, .75, 1.6) if w >= 8 else (.75, .6))] + ([(x, z)] if d[n] > pave else [])
        else: tries = [(x, z)]
        # A custom site supplies its own planting. Never slide rejected trunks around its perimeter.
        if near(sites, *tries[0], .45): lost['landmark'] += 1; continue
        reason = 'road'
        for along in ((0, .75, -.75, 1.5, -1.5, 2.3, -2.3) if dense else (0, .6, -.6, 1.2, -1.2) if src == 4 else (0, 1.8, -1.8, 3.6, -3.6)):
            for a, b in tries:
                a, b = a - uz * along, b + ux * along
                if row:
                    if any(math.hypot(a-u, b-v) <= r for u, v, r, _ in row.get('clear', [])): continue
                    if src != 4 and crowd(a, b, spacing, (ux, uz) if stretch else None): continue
                e, _, t = R.near(a, b, 6)
                if len(e) and (e[0] < .5 or any(v < .55 and R.S[u, 4] >= 5 for v, u in zip(e, t))): continue
                if src in (6, 7) and near(footways, a, b, .25): continue
                if (src == 7 or stretch and ('median' in row or street == 'Võ Văn Kiệt')) and near(paths, a, b, .25): continue
                reason = why(a, b, dia, stretch, dense)
                if reason: continue
                break
            else: continue
            break
        else: lost[reason] += 1; continue
        if not (X0 + 8 < a < X1 - 8 and Z0 + 8 < b < Z1 - 8): continue
        i, j = int((a - T['x0']) // T['size']), int((b - T['z0']) // T['size']); key = f'{i}_{j}'
        if key not in tile: lost['no tile'] += 1; continue
        # Trần Phú, đo dọc tim đường từ Bãi Trước như hillside ở trên.
        # 942953577886222, 1298159984514230, 852708790080987, 1789654015159282:
        # tán vệ tinh thuộc sườn núi, không phải hai hàng cây trên vỉa hè.
        if street == 'Trần Phú' and a < -2800 and -4750 < b < -3990:
            line, side = rows[street]
            station = line.project(shapely.Point(a, b))
            if any(lo <= station <= hi for lo, hi in ((3525, 3610), (3736, 3805), (3908, 4007), (4180, 4277))):
                p, q = line.interpolate(station - 2), line.interpolate(station + 2)
                inland = side * ((q.x-p.x)*(b-p.y) - (q.y-p.y)*(a-p.x)) > 0
                # Đầu cổng gỗ để trống. Trên dốc chỉ giữ cây lùi vào sườn.
                gate = 3736 <= station < 3758
                slope = 4180 <= station <= 4277
                if not inland or gate or (slope and a < p.x + 7):
                    lost['open coast'] += 1
                    continue
                if 3758 <= station <= 4007:
                    h, dia = min(h, 8.5), min(dia, 9.5)
        if src == 4: pinned += 1
        if row: measured[street] += 1
        taken[int(a // 8), int(b // 8)].append((a, b)); at.append((a, b)); put[key].append([round((a - T['x0'] - i * T['size']) * 10), round((b - T['z0'] - j * T['size']) * 10), k, round(h * 10), round(dia * 10)])
    print('photo rows', sum(measured.values()), 'on', len(measured), 'streets, pinned', pinned)
    old = 0
    for key, t in tile.items():                           # guessed trees along streets go: the measured ones stand for them
        keep = []; q = t['trees']
        for v in range(0, len(q), 3):
            d, _, s = R.near(q[v], q[v + 1], 9)
            if any(R.S[u, 4] >= 5 for u in s) or crowd(q[v], q[v + 1], 4): old += 1
            else: keep += q[v:v + 3]
        t['trees'] = keep; t['street'] = [v for r in sorted(put[key]) for v in r]
        (ROOT / f'public/data/t/{key}.json').write_text(json.dumps(t, separators=(',', ':'), ensure_ascii=False))
    c = collections.Counter(list(CODE)[r[2] % 16] for l in put.values() for r in l); print('set', len(at), dict(c), 'left out', dict(lost), 'older trees removed', old)

if __name__ == '__main__': build(pathlib.Path(sys.argv[2])) if sys.argv[1] == 'build' else tiles()
