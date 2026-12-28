"""What street photos (Mapillary, CC BY-SA 4.0) say about trees: is each crown of the canopy map still there and how tall, and where do trees stand that the map does not know.
Reads the outlines Mapillary draws round plants, sky and houses, never the pictures themselves.
  uv run --with numpy,scipy,scikit-image,shapely,opencv-python-headless python scripts/street_photos.py WORK PHOTOS [PHOTOS2 ...]   -> WORK/photos.json
PHOTOS: folders with meta/images.json (the first) and marks/ID.json.gz, made by scripts/fetch_fronts.py; offsets.json, if there, corrects where cameras stood.
photos.json: { crowns: { "x,z": [views, height, share of views with sky in its place] }, rows: [[x, z, height, views]] }"""
import json, math, multiprocessing as mp, pathlib, sys
import numpy as np, shapely
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation
import street_trees as st

K = math.cos(math.radians(10.337)) * 111320
FOCAL = {'iPhone 11 Pro': .745, 'iPhone 13': .738, 'SM-N950F': .77, 'OPPO A3s': .709, 'SM-A235F': .811, 'Mi A1': .717, 'Redmi Note 5A Prime': .76, 'LM-G850N': .76, 'iPhone4,1': .95, 'HUAWEI P7-L10': .8}      # what the reconstruction finds most often; single photos can be far off

class Photos:
    def __init__(s, work):
        s.I = json.loads((work / 'meta/images.json').read_text()); s.I.sort(key=lambda i: (i['sequence'], i['captured_at'])); s.id = [i['id'] for i in s.I]; s.at = {i: n for n, i in enumerate(s.id)}
        pt = lambda k: np.array([((i[k]['coordinates'][0] - 107.083) * K, -(i[k]['coordinates'][1] - 10.337) * 110574) for i in s.I]); s.gps, s.sfm = pt('geometry'), pt('computed_geometry')
        s.pos = s.sfm; s.pano = np.array([i['is_pano'] for i in s.I]); s.seq = np.array([i['sequence'] for i in s.I]); s.day = np.array([i['captured_at'] / 864e5 for i in s.I])
        # world here: x east, y up, z south. Rows of R: camera right, down, forward
        R = Rotation.from_rotvec([i['computed_rotation'] for i in s.I]).as_matrix(); s.R = np.stack([R[:, :, 0], R[:, :, 2], -R[:, :, 1]], 2)
        s.f = np.array([FOCAL.get(i.get('model'), .76) if not i['is_pano'] else 0 for i in s.I]); s.k = np.array([(i.get('camera_parameters') or [0, 0, 0])[1:3] if not i['is_pano'] and abs((i.get('camera_parameters') or [0])[0] / FOCAL.get(i.get('model'), .76) - 1) < .15 else [0, 0] for i in s.I], float)
        s.wh = np.array([(i['width'], i['height']) for i in s.I], float); s.up = np.where(s.pano, 2.2, 1.5); # Moving the cameras until the roofline of our houses met the one in the photo, or party walls the changes of colour, was tried: rides past the same
        # wall then agreed less (39 instead of 46 % within a metre), so the places stay as Mapillary's reconstruction gives them.
        s.lost = (np.hypot(*(s.sfm - s.gps).T) > 30) | (np.abs(s.R[:, 2, 1]) > np.where(s.pano, .3, .5)) | (np.abs(s.R[:, 0, 1]) > .2)      # or tilted beyond belief
    def project(s, n, P, W):                              # points relative to the camera [.., 3] -> pixels in a picture W wide, and what lies in front
        q = P @ s.R[n].T; w, h = s.wh[n]; H = W * h / w
        if s.pano[n]: return np.stack([(np.arctan2(q[..., 0], q[..., 2]) / (2 * np.pi) + .5) * W, (np.arctan2(q[..., 1], np.hypot(q[..., 0], q[..., 2])) / np.pi + .5) * H], -1), np.ones(q.shape[:-1], bool)
        z = np.maximum(q[..., 2], .05); x, y = q[..., 0] / z, q[..., 1] / z; r = np.minimum(x * x + y * y, 1.2); d = 1 + r * (s.k[n][0] + r * s.k[n][1]); m = max(W, H) * s.f[n]
        return np.stack([x * d * m + W / 2, y * d * m + H / 2], -1), q[..., 2] > .3

KIND = [('nature--sky', 1), ('construction--structure--building', 2), ('nature--vegetation', 3), ('object--vehicle', 4), ('human', 4), ('construction--barrier', 6), ('object--sign', 5), ('object--banner', 5), ('object--traffic', 7), ('object--support', 7), ('object--street-light', 7), ('object--wire', 7), ('construction--flat', 8), ('nature--terrain', 8), ('void--ego', 4), ('void--dynamic', 4), ('void--static', 7), ('object', 7)]
SKY, HOUSE, PLANT, MOVING, SIGN, FENCE, THIN, GROUND = range(1, 9)
def outlines(b):                                          # one mark: polygons of whole numbers, 0..extent
    def fields(b):
        i = 0
        def num():
            nonlocal i; v = k = 0
            while True:
                c = b[i]; i += 1; v |= (c & 127) << k; k += 7
                if c < 128: return v
        while i < len(b):
            t = num()
            if t & 7 == 0: yield t >> 3, num()
            elif t & 7 == 2: n = num(); yield t >> 3, b[i:i + n]; i += n
            else: i += 8 if t & 7 == 1 else 4
    def nums(b):
        v = k = 0
        for c in b:
            v |= (c & 127) << k; k += 7
            if c < 128: yield v; v = k = 0
    ext, out = 4096, []
    for t, l in fields(b):
        if t != 3: continue
        for f, v in fields(l):
            if f == 5: ext = v
            if f != 2: continue
            for g, w in fields(v):
                if g != 4: continue
                L = list(nums(w)); i = x = y = 0; p = []
                while i < len(L):
                    c, n = L[i] & 7, L[i] >> 3; i += 1
                    if c == 7: continue
                    if c == 1 and p: out.append(p); p = []
                    for _ in range(n): x += (L[i] >> 1) ^ -(L[i] & 1); y += (L[i + 1] >> 1) ^ -(L[i + 1] & 1); p.append((x, y)); i += 2
                if p: out.append(p)
    return ext, out
def marks(work, i, W, H):                                 # picture of kinds, W x H; 0 where nothing is known
    import base64, cv2, gzip
    M = np.zeros((H, W), np.uint8); o = work / f'marks/{i}.json.gz'
    if not o.exists(): return None
    todo = [[] for _ in range(9)]
    for v, g in json.loads(gzip.decompress(o.read_bytes())):
        k = next((n for q, n in KIND if v.startswith(q)), 0)
        if not k: continue
        ext, P = outlines(base64.b64decode(g)); todo[k] += [np.round(np.array(p, float) * (W / ext, H / ext)).astype(np.int32) for p in P if len(p) > 2]
    for k in (SKY, GROUND, HOUSE, FENCE, SIGN, PLANT, THIN, MOVING):
        for p in todo[k]: cv2.fillPoly(M, [p], k)
    return M

EL = np.radians(np.arange(2, 80, .5)); Q = {}
def look(a):                                              # one photo: the columns of the picture that pass through each spot. spots: x, z, crown diameter, height, 1 a known crown
    n, X, ids = a; P = Q['P']; i = P.id[n]; w = next(q for q in Q['dirs'] if (q / f'marks/{i}.json.gz').exists()); M = marks(w, i, 1024, int(1024 * P.wh[n][1] / P.wh[n][0]))
    if M is None: return []
    H, W = M.shape; out = []; vx, vz = X[:, 0] - P.pos[n][0], X[:, 1] - P.pos[n][1]; D = np.hypot(vx, vz); up = P.up[n]
    for t in range(len(X)):
        d = D[t]; c, s = vx[t] / d, vz[t] / d; k = np.linspace(-.35, .35, 5) * X[t, 2] / 2; along, off = vx * c + vz * s, abs(vx * s - vz * c)
        if ((X[:, 4] > 0) & (along > 1) & (along < d - 2.5) & (off < X[:, 2] / 2 + .15 * X[t, 2]) & (np.arange(len(X)) != t)).any(): continue      # hidden behind a nearer crown
        dx, dz = vx[t] - s * k, vz[t] + c * k; q = np.stack([dx[:, None] * np.cos(EL) / d, np.broadcast_to(np.sin(EL), (5, len(EL))), dz[:, None] * np.cos(EL) / d], -1); px, ok = P.project(n, q, 1024); x, y = px[..., 0].astype(int), px[..., 1].astype(int)
        if P.pano[n]: x %= W; y = np.clip(y, 0, H - 1)
        ok = ok & (x >= 0) & (x < W) & (y >= 0) & (y < H); V = np.where(ok, M[np.clip(y, 0, H - 1), np.clip(x, 0, W - 1)], 0)
        if (V[:, :8] == 0).any(): continue
        h, full = [], 0
        for col in V:
            pl, sk = np.flatnonzero(col == PLANT), np.flatnonzero(col == SKY); low = np.arctan((4 - up) / d)
            if len(pl) and EL[pl[-1]] > low and ((col[(EL > low) & (EL <= EL[pl[-1]])] == PLANT).mean() > .5):
                if (sk > pl[-1]).any(): h.append(up + d * np.tan(EL[pl[-1]]))
                else: full += 1
            elif X[t, 4] == 0 or len(sk) and EL[sk[0]] < np.arctan((max(.8 * X[t, 3], 3) - up) / d): h.append(0.)
        if len(h) + full < 3: continue
        h = np.array(h); none = float((h == 0).sum() / (len(h) + full)); g = h[h > 0]; out.append((int(ids[t]), float(d), float(np.median(g)) if len(g) else -1., none, math.degrees(math.atan2(s, c))))
    return out

def views(P, dirs, X, reach):
    have = [n for n, i in enumerate(P.id) if any((w / f'marks/{i}.json.gz').exists() for w in dirs)]; tree = cKDTree(X[:, :2]); jobs = []
    for n in have:
        k = [q for q in tree.query_ball_point(P.pos[n], reach) if np.hypot(*(X[q, :2] - P.pos[n])) > 4.5]
        if k: jobs.append((n, X[k], k))
    out = {}
    with mp.get_context('fork').Pool(4) as p:
        for l in p.imap_unordered(look, jobs, 16):
            for t, *r in l: out.setdefault(t, []).append(r)
    return out

def main(work, dirs):
    P = Q['P'] = Photos(dirs[0]); Q['dirs'] = dirs; R = st.Roads(); T = np.load(work / 'crowns.npy'); X = np.c_[T[:, :2], T[:, 3], 1.25 * T[:, 2] + 2, np.ones(len(T))]; crowns = {}
    for t, l in views(P, dirs, X, 24).items():
        l = np.array([v for v in l if v[0] < 22]); h = l[l[:, 1] > 2, 1] if len(l) else []
        if len(l): crowns[f'{T[t, 0]:.1f},{T[t, 1]:.1f}'] = [len(l), round(float(np.percentile(h, 35)), 1) if len(h) else 0, round(float((l[:, 2] > .6).mean()), 2)]
    # empty stretches of kerb: a spot is a tree when photos from different sides all see leaves above 4 m in its direction
    known = cKDTree(T[:, :2]); S = []
    for i, (c, w, p, *_) in enumerate(st.W['roads']):
        if w < 5 or c in st.SKIP: continue
        line = shapely.LineString(np.reshape(p, (-1, 2)))
        for side in ('left', 'right'):
            o = line.parallel_offset(w / 2 + 1, side)
            if o.is_empty or o.geom_type != 'LineString': continue
            for s in np.arange(2, o.length, 2.): v = o.interpolate(s); S.append((v.x, v.y))
    S = np.array(S); S = S[known.query(S)[0] > 4]; near = cKDTree(P.pos[[n for n, i in enumerate(P.id) if any((w / f'marks/{i}.json.gz').exists() for w in dirs)]]); S = S[near.query(S)[0] < 16]; print(len(S), 'spots without a crown')
    A = np.r_[X, np.c_[S, np.full(len(S), 5.), np.full(len(S), 7.), np.zeros(len(S))]]; good = []
    for t, l in views(P, dirs, A, 25).items():
        if t < len(X): continue
        l = np.array(l)
        if len(l) < 3 or (l[:, 2] < .4).mean() < .8: continue
        a = np.radians(l[l[:, 2] < .4, 3]); spread = math.degrees(math.acos(min(1, max(-1, min(math.cos(u - v) for u in a for v in a))))); h = l[l[:, 1] > 2, 1]
        if spread > 12 and len(h): good.append([round(float(A[t, 0]), 1), round(float(A[t, 1]), 1), round(float(np.percentile(h, 35)), 1), len(l)])
    good.sort(key=lambda g: -g[3]); rows = []
    for g in good:
        if all(math.hypot(g[0] - r[0], g[1] - r[1]) > 6.5 for r in rows): rows.append(g)
    (work / 'photos.json').write_text(json.dumps(dict(crowns=crowns, rows=rows))); print(len(crowns), 'crowns seen,', sum(v[0] > 1 and v[2] > .6 for v in crowns.values()), 'gone;', len(good), 'spots,', len(rows), 'more trees')

if __name__ == '__main__': main(pathlib.Path(sys.argv[1]), [pathlib.Path(p) for p in sys.argv[2:]])
