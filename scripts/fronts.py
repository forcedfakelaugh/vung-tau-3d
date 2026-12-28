"""Reads the real look of house fronts out of street photos (Mapillary, CC BY-SA 4.0). Photos stay outside the repo; what is kept is measured: colours, storeys, what the ground floor is.
  node scripts/fronts_plan.mjs WORK/plan.json; python3 scripts/fetch_fronts.py meta WORK
  PY="uv run --with numpy,scipy,shapely,opencv-python-headless python scripts/fronts.py"; $PY pick WORK      -> pick.json, want.txt: the best photos of every frontage
  python3 scripts/fetch_fronts.py photos WORK; python3 scripts/fetch_fronts.py marks WORK      photos, and Mapillary's own outlines of walls, trees, cars and signs
  $PY crops WORK; $PY paints WORK      fronts cut out and straightened; colours of wall, sign and gate, roofline
  uv run --with numpy,scipy,opencv-python-headless,torch,torchvision,timm python scripts/fronts.py feel WORK      needs WORK/dinov2_vitb14.pth from dl.fbaipublicfiles.com/dinov2
  uv run --with numpy,scipy,scikit-learn python scripts/fronts.py learn WORK [check]      -> data/raw/fronts.json.gz; learns from data/raw/fronts_seen.json
"""
import collections, json, math, pathlib, sys
import numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

ROOT = pathlib.Path(__file__).resolve().parent.parent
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

class Plan:
    def __init__(s, work):
        d = json.loads((work / 'plan.json').read_text()); s.rows = d['rows']; s.rings = [np.array(r).reshape(-1, 2) for r in d['rings']]; s.h = d['h']; s.lots = []      # house, unit, left and right end seen from the street
        for n, r in enumerate(s.rows):
            if r[10] >= 99 or r[13]: continue
            a, e = np.array(r[1]), np.array(r[2])
            for u in range(r[6]): s.lots.append((n, u, a + (e - a) * u / r[6], a + (e - a) * (u + 1) / r[6]))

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

class Land:                                               # height of the ground, as src/height.js
    def __init__(s):
        G = json.loads((ROOT / 'public/data/world.json').read_text())['grid']; s.G = G; s.H = np.frombuffer((ROOT / 'public/data/height.bin').read_bytes(), np.int16).reshape(G['nz'], G['nx']) * G['scale']
    def __call__(s, x, z):
        G = s.G; u = np.clip((np.asarray(x) - G['x0']) / G['step'], 0, G['nx'] - 1.01); v = np.clip((np.asarray(z) - G['z0']) / G['step'], 0, G['nz'] - 1.01); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; H = s.H
        return (H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b

STATE = {}
def pick(work, again=None):                               # again: choose among the photos that are there and were not taken at night
    import shapely
    P, Q = Photos(work), Plan(work); polys = shapely.polygons([shapely.linearrings(np.vstack([r, r[:1]])) for r in Q.rings]); tree = shapely.STRtree(polys); near = cKDTree(P.pos); out = []; rays = []; own = []; back = []
    mids = np.array([(a + b) / 2 for _, _, a, b in Q.lots]); T = max(P.day); have = {q.stem for q in (work / 'img').glob('*.jpg')}; dark = set(json.loads((work / 'dark.json').read_text())) if again else set(); cand = near.query_ball_point(mids, 27)
    for l, (n, u, a, b) in enumerate(Q.lots):
        r = Q.rows[n]; N = np.array(r[3]); m = mids[l]; w = np.hypot(*(b - a)); L = []
        for c in cand[l]:
            v = m - P.pos[c]; d = np.hypot(*v); face = -(v @ N) / max(d, .1)
            if face < .3 or d < 2.5 or P.lost[c] or again and (P.id[c] not in have or P.id[c] in dark): continue
            pts = np.array([[a[0], 0, a[1]], [b[0], 0, b[1]]]) - np.array([P.pos[c][0], 0, P.pos[c][1]]); px, ok = P.project(c, pts, 2048)
            if not P.pano[c]:
                if not ok.all(): continue
                see = (np.clip(px[1, 0], 0, 2048) - np.clip(px[0, 0], 0, 2048)) / max(px[1, 0] - px[0, 0], 1)
                if see < .8: continue
                wide = px[1, 0] - px[0, 0]; tall = 2048 * P.f[c] * 6 / d
            else: see = 1; wide = 2048 / 2 / np.pi * w * face / d; tall = 2048 / 2 / np.pi * 6 / d
            if wide < 25: continue
            L.append((min(wide, 260) ** .5 * min(tall, 400) ** .35 * face ** .6 * see * .93 ** ((T - P.day[c]) / 365), c, round(face, 2), round(d, 1), int(wide)))
        L.sort(reverse=True); 
        for q in L[:14]:
            for t in (.2, .5, .8): x = a + (b - a) * t + N * .4; rays.append((P.pos[q[1]], x)); own.append(n)
            back.append((l, q))
    lines = shapely.linestrings(np.array(rays)); i, j = tree.query(lines, predicate='intersects'); own = np.array(own); hit = np.zeros(len(rays), bool)
    # the car itself can stand inside an outline when its place is off: that house does not hide anything
    inside = shapely.contains(polys[j], shapely.points(np.array(rays)[i][:, 0])); bad = (own[i] != j) & ~inside; hit[i[bad]] = True
    good = collections.defaultdict(list)
    for k, (l, q) in enumerate(back):
        free = 3 - hit[k * 3:k * 3 + 3].sum()
        if free >= 2: good[l].append((round(q[0] * (1 if free == 3 else .7), 1), P.id[q[1]], q[2], q[3], q[4]))
    for l, L in good.items(): n, u, a, b = Q.lots[l]; out.append([Q.rows[n][0], u, Q.rows[n][11], sorted(L, reverse=True)[:5]])
    (work / 'pick.json').write_text(json.dumps(out))
    if again: return print(len(out), 'fronts')
    want = collections.Counter(q[1] for o in out for q in o[3][:3]); (work / 'want.txt').write_text(''.join(f'{i} 2048\n' for i in want))
    print(len(out), 'fronts seen on', len({o[2] for o in out}), 'streets;', len(want), 'photos,', sum(P.pano[P.at[i]] for i in want), 'panoramas')
    for s, c in collections.Counter(o[2] for o in out).most_common(25): print(' ', s or '(no name)', c)

PX = 40                                                   # pixels a metre in a straightened front
def straighten(work, P, Q, land, l, n, img, M, side=1.5, high=None):      # the front plane of lot l seen in photo n, with a strip of the neighbours; feet at the bottom
    import cv2
    hn, u, a, b = Q.lots[l]; r = Q.rows[hn]; w = float(np.hypot(*(b - a))); t = (b - a) / w; top = high or float(np.clip(r[5] * 1.35 + 3.5, 9, 34)); foot = r[4]
    # the wall list runs so that its outside is on the right hand: seen from the street a is on the left
    W, H = int((w + 2 * side) * PX), int((top + 1) * PX); xs = np.arange(W) / PX - side; ys = top - np.arange(H) / PX; cam = np.array([P.pos[n][0], float(land(*P.pos[n])) + P.up[n], P.pos[n][1]])
    gx, gy = np.meshgrid(xs, ys); p = np.stack([a[0] + t[0] * gx, foot + gy, a[1] + t[1] * gx], -1) - cam; h0, w0 = img.shape[:2]; px, ok = P.project(n, p.reshape(-1, 3), w0); px = px.reshape(H, W, 2).astype(np.float32); ok = ok.reshape(H, W)
    c = cv2.remap(img, px[..., 0], px[..., 1], cv2.INTER_AREA if False else cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP if P.pano[n] else cv2.BORDER_CONSTANT)
    m = None if M is None else cv2.remap(M, px[..., 0] * (M.shape[1] / w0), px[..., 1] * (M.shape[0] / h0), cv2.INTER_NEAREST, borderMode=cv2.BORDER_WRAP if P.pano[n] else cv2.BORDER_CONSTANT)
    if m is not None: m[~ok] = 0
    return c, m, w, top

def light(a):                                             # how bright the photo is; where the light comes from is judged for each side of the street, by its brightest walls
    import cv2
    work, i = a; img = cv2.imread(str(work / f'img/{i}.jpg')); return i, 255. if img is None else float(np.percentile(cv2.cvtColor(cv2.resize(img[:int(img.shape[0] * .55)], (256, 128), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY), 60))
def cut(a):
    import cv2
    work, i, L = a; P, Q, land = STATE['P'], STATE['Q'], STATE['land']; n = P.at[i]; img = cv2.imread(str(work / f'img/{i}.jpg')); out = []
    if img is None: return out
    M = marks(work, i, 1024, int(1024 * img.shape[0] / img.shape[1])); M = M if M is not None and (M == HOUSE).any() else None
    lin = lambda c: (c.astype(np.float32) / 255) ** 2.2; white = {}
    for l, score, face, d in L:
        c, m, w, top = straighten(work, P, Q, land, l, n, img, M); r = Q.rows[Q.lots[l][0]]; s = int(1.5 * PX); see = .5
        if m is not None: z = m[int(max(top - max(min(r[5], 14), 5), 0) * PX):int((top - .4) * PX), s:-s]; see = float(np.isin(z, (HOUSE, SIGN, FENCE, THIN)).mean() + .5 * np.isin(z, (SKY, GROUND)).mean())
        # white: the brightest walls on this side of the street, which stand in the same light
        k = tuple(np.round(np.array(r[3])).astype(int))
        if k not in white:
            c2, m2, _, t2 = straighten(work, P, Q, land, l, n, img, M, side=10, high=10); q = c2[(m2 == HOUSE) & (c2.max(2) < 252)] if m2 is not None else np.zeros((0, 3)); white[k] = None
            if len(q) > 4000: q = lin(q); y = q @ (.07, .72, .21); t = np.percentile(y, [90, 98]); g = np.median(q[(y >= t[0]) & (y <= t[1])], 0); white[k] = [round(float(v), 4) for v in g]
        out.append((l, i, round(score * max(see, .02) ** 1.3, 2), round(see, 2), face, d, [top, white[k]], c, m))
    # most of the pictures are thrown away again: only marks and scores leave this function, the chosen ones are written by crops()
    return [(*o[:7], cv2.imencode('.jpg', o[7], [cv2.IMWRITE_JPEG_QUALITY, 90])[1].tobytes(), None if o[8] is None else cv2.imencode('.png', o[8])[1].tobytes()) for o in out]
def crops(work):
    import multiprocessing as mp, shutil
    with mp.get_context('fork').Pool(12) as pool: (work / 'dark.json').write_text(json.dumps([i for i, v in pool.map(light, [(work, q.stem) for q in (work / 'img').glob('*.jpg')], 16) if v < 115]))
    pick(work, True); STATE.update(P=Photos(work), Q=Plan(work), land=Land()); at = {(STATE['Q'].rows[n][0], u): l for l, (n, u, _, _) in enumerate(STATE['Q'].lots)}; by = collections.defaultdict(list)
    for key, u, _, L in json.loads((work / 'pick.json').read_text()):
        for s, i, face, d, wide in L[:5]: by[i].append((at[key, u], s, face, d))
    got = collections.defaultdict(list); shutil.rmtree(work / 'crop', True); (work / 'crop').mkdir(); P = STATE['P']
    with mp.get_context('fork').Pool(12) as pool:
        for o in pool.imap_unordered(cut, [(work, i, L) for i, L in by.items()], 4):
            for q in o: g = got[q[0]]; g.append(q); g.sort(key=lambda q: -q[2]); del g[4:]
    out = {}
    for l, g in got.items():
        first = g[0]; other = [q for q in g[1:] if P.seq[P.at[q[1]]] != P.seq[P.at[first[1]]]] or g[1:]; keep = [first] + other[:1]; n, u, a, b = STATE['Q'].lots[l]; name = f'{STATE["Q"].rows[n][0]}_{u}'
        for k, q in enumerate(keep):
            (work / f'crop/{name}_{k}.jpg').write_bytes(q[7])
            if q[8]: (work / f'crop/{name}_{k}.png').write_bytes(q[8])
        out[name] = [[q[1], q[2], q[3], q[4], q[5], *q[6]] for q in keep]
    (work / 'crops.json').write_text(json.dumps(out)); print(len(out), 'fronts cut out')

def feel(work):                                           # what DINOv2 (ViT-B/14, 4 registers, Apache 2.0, runs here) makes of every crop: five heights of the lot, its neighbours left out, and the picture as a whole
    import cv2, timm, torch
    C = json.loads((work / 'crops.json').read_text()); at = {(r[0], u): b - a for r in json.loads((work / 'plan.json').read_text())['rows'] for u in range(r[6]) for a, b in [(0, math.dist(r[1], r[2]) / r[6])]}
    net = timm.create_model('vit_base_patch14_reg4_dinov2.lvd142m', pretrained=False, num_classes=0, img_size=(336, 224), dynamic_img_size=True); w = torch.load(work / 'dinov2_vitb14.pth', map_location='cpu', weights_only=True)
    net.load_state_dict(timm.models.vision_transformer.checkpoint_filter_fn(w, net)); net.eval().to('mps').half(); mean = torch.tensor([.485, .456, .406], device='mps').view(1, 3, 1, 1).half(); std = torch.tensor([.229, .224, .225], device='mps').view(1, 3, 1, 1).half(); names, F = [], []
    def views(k, j):
        name, u = k.rsplit('_', 1); c = cv2.cvtColor(cv2.imread(str(work / f'crop/{k}_{j}.jpg')), cv2.COLOR_BGR2RGB); H, W = c.shape[:2]; a = np.full((336, 224, 3), 118, np.uint8); s = cv2.resize(c, (round(W * .5), round(H * .5)), interpolation=cv2.INTER_AREA)      # 20 px a metre, feet at the bottom
        h, w = min(336, s.shape[0]), min(224, s.shape[1]); y, x = s.shape[0] - h, (s.shape[1] - w) // 2; a[336 - h:, (224 - w) // 2:(224 - w) // 2 + w] = s[y:, x:x + w]; b = cv2.resize(c, (224, 336), interpolation=cv2.INTER_AREA); return a, b, min(at[name, int(u)], 11)
    jobs = [(k, j) for k, L in C.items() for j in range(len(L))]
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(8) as ex, torch.no_grad():
        for i in range(0, len(jobs), 32):
            V = list(ex.map(lambda q: views(*q), jobs[i:i + 32])); x = torch.from_numpy(np.stack([v[0] for v in V] + [v[1] for v in V])).to('mps').permute(0, 3, 1, 2).half() / 255; t = net.forward_features((x - mean) / std).float().cpu().numpy(); n = len(V); T = t[:, 5:].reshape(2 * n, 24, 16, -1)
            for q, (k, j) in enumerate(jobs[i:i + 32]):
                m = max(1, round(V[q][2] * 20 / 14 / 2)); z = T[q][:, 8 - m:8 + m].mean(1); names.append(f'{k}_{j}'); F.append(np.concatenate([z[19:].mean(0), z[14:19].mean(0), z[9:14].mean(0), z[:9].mean(0), t[n + q, 0]]).astype(np.float16))
    np.savez(work / 'feel.npz', names=np.array(names), F=np.array(F)); print(len(F), 'crops')

def lab(rgb):                                             # linear 0..1 -> CIE Lab (D65)
    x = np.asarray(rgb) @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]]) / (.9505, 1, 1.089); f = np.where(x > .008856, np.cbrt(np.maximum(x, 1e-9)), 7.787 * x + 16 / 116); return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)
def paint(a):                                             # one crop: colours of wall and sign in light that makes the brightest walls of the row white, the roofline, and how much of what stands in the way
    import cv2
    work, k, j, w, white, n0 = a; img = cv2.imread(str(work / f'crop/{k}_{j}.jpg')); q = work / f'crop/{k}_{j}.png'; m = cv2.imread(str(q), 0) if q.exists() else None; out = dict(k=f'{k}_{j}'); H = img.shape[0]; s = int(1.5 * PX); y = lambda t: max(H - int((t + 1) * PX), 0)
    img, soft = img[:, s:s + int(w * PX)], cv2.Laplacian(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), cv2.CV_32F).std(); out['soft'] = float(soft); out['black'] = float((img.max(2) < 4).mean())
    if m is None: return out
    m = m[:, s:s + int(w * PX)]; out['kinds'] = [[round(float((m[y(b):max(y(a), 1)] == q).mean()), 3) for q in range(1, 9)] for a, b in ((0, 3), (3, 6.5), (6.5, 10), (10, 14))]
    wall = np.isin(m, (HOUSE, SIGN)); free = m > 0; tops = [(H - q.argmax()) / PX - 1 if q.any() and q.argmax() > 3 and (m[:q.argmax(), c] == SKY).mean() > .8 else np.nan for c in range(0, m.shape[1], 6) for q in [wall[:, c]]]; ok = np.isfinite(tops); out['roof'] = [round(float(np.nanmedian(tops)), 2), round(float(np.nanstd(tops)), 2), round(float(ok.mean()), 2)] if ok.any() else None
    lin = (img.astype(np.float32) / 255) ** 2.2 / np.maximum(np.array(white, np.float32), .02) * .8; bright = img.max(2) < 253; yy = (H - np.arange(H)[:, None]) / PX - 1; yy = np.broadcast_to(yy, m.shape)
    def main(sel, least):
        q = lin[sel][:, ::-1]
        if len(q) < least: return None
        q = q[np.random.default_rng(1).choice(len(q), min(len(q), 5000), False)]; L = lab(np.clip(q, 0, 1.2)); hi = np.percentile(L[:, 0], 92); keep = L[:, 0] > max(hi * .55, 12); L, q = L[keep], q[keep]
        if len(q) < 60: return None
        _, lb, ce = cv2.kmeans(L.astype(np.float32), 4, None, (3, 20, .5), 2, cv2.KMEANS_PP_CENTERS); lb = lb[:, 0]; c = max(range(4), key=lambda c: (np.linalg.norm(L - ce[c], axis=1) < 11).sum() * (.55 + .45 * ce[c][0] / max(hi, 1)) * (1 + min(math.hypot(ce[c][1], ce[c][2]), 40) / 45)); near = np.linalg.norm(L - ce[c], axis=1) < 11      # lit wall counts more than the same wall in shade, and paint more than the white of its frames
        far = [e for e in range(4) if np.linalg.norm(ce[e] - ce[c]) > 18]; o = max(far, key=lambda e: (lb == e).sum(), default=None)
        return dict(rgb=[round(float(v), 4) for v in np.median(q[near], 0)], share=round(float(near.mean()), 2), px=int(sel.sum()), two=None if o is None else [[round(float(v), 4) for v in np.median(q[lb == o], 0)], round(float((lb == o).mean()), 2)])
    up = (m == HOUSE) & bright & (yy > 3.6) & (yy < 16); low = (m == HOUSE) & bright & (yy > .4) & (yy <= 3.6); out['up'] = main(up, 500); out['low'] = main(low, 500); out['sign'] = main((m == SIGN) & (yy > 2) & (yy < 7.5), 700); mid = np.abs(np.arange(m.shape[1]) - m.shape[1] / 2) < m.shape[1] * .33; out['gate'] = main(np.isin(m, (HOUSE, FENCE)) & bright & (yy > .4) & (yy < 2.3) & mid, 700); return out
def paints(work):
    import multiprocessing as mp
    C = json.loads((work / 'crops.json').read_text()); P = Photos(work); wide = {f'{r[0]}_{u}': math.dist(r[1], r[2]) / r[6] for r in json.loads((work / 'plan.json').read_text())['rows'] for u in range(r[6])}; ride = collections.defaultdict(list); jobs = []
    for L in C.values():
        for q in L:
            if q[6]: ride[P.seq[P.at[q[0]]]].append((P.at[q[0]], q[6]))
    ride = {k: (np.array([a for a, _ in v]), np.array([b for _, b in v])) for k, v in ride.items()}; every = np.median(np.vstack([b for _, b in ride.values()]), 0)
    for k, L in C.items():
        for j, q in enumerate(L):
            n = P.at[q[0]]; r = ride.get(P.seq[n]); g = every
            if r is not None: near = np.argsort(np.abs(r[0] - n))[:25]; g = np.median(r[1][near], 0)      # photos are in the order of the ride
            y = np.array([.07, .72, .21]); hue = g / (g @ y); o = np.array(q[6]) if q[6] else g; mine = o / (o @ y); tinted = max(mine / hue) / min(mine / hue) > 1.45; o = g if tinted else o; mine = hue if tinted else mine; jobs.append((work, k, j, wide[k], (hue * .75 + mine * .25) * max(o @ y, (g @ y) * .6), 0))      # one row of yellow houses must not make yellow white
    with mp.get_context('fork').Pool(12) as pool: out = pool.map(paint, jobs, 16)
    (work / 'paints.json').write_text(json.dumps(out)); print(len(out), 'crops,', sum(bool(o.get('up') or o.get('low')) for o in out), 'with a wall')

def srgb(l): return '#' + ''.join(f'{round(255 * min(max(float(v), 0), 1) ** (1 / 2.2)):02x}' for v in l)
def unlab(L):
    y = (L[0] + 16) / 116; f = np.array([y + L[1] / 500, y, y - L[2] / 200]); x = np.where(f > .2069, f ** 3, (f - 16 / 116) / 7.787) * (.9505, 1, 1.089); return np.clip(np.linalg.solve(np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]]), x), 0, 1)
def learn(work, check=None):                              # small judges on top of DINOv2, taught with the fronts read by eye -> data/raw/fronts.json.gz
    import gzip, re, warnings; warnings.filterwarnings('ignore')
    from sklearn.compose import ColumnTransformer; from sklearn.decomposition import PCA; from sklearn.linear_model import LogisticRegression; from sklearn.pipeline import make_pipeline; from sklearn.preprocessing import StandardScaler; from sklearn.model_selection import StratifiedKFold, cross_val_predict
    z = np.load(work / 'feel.npz'); names = [str(k) for k in z['names']]; at = {k: i for i, k in enumerate(names)}; F = z['F'].astype(np.float32).reshape(len(names), 5, -1); F = (F / np.linalg.norm(F, axis=2, keepdims=True)).reshape(len(names), -1)
    Q = {o['k']: o for o in json.loads((work / 'paints.json').read_text())}; R = {r[0]: r for r in json.loads((work / 'plan.json').read_text())['rows']}; C = json.loads((work / 'crops.json').read_text()); P = Photos(work); S = json.loads((ROOT / 'data/raw/fronts_seen.json').read_text()); test = {t[0] for t in S['test']}
    def more(k):
        o = Q[k]; n, u, j = k.rsplit('_', 2); r = R[n]; q = C[f'{n}_{u}'][int(j)]; f = o.get('roof') or [0, 0, 0]
        return np.r_[np.array(o.get('kinds') or [[0] * 8] * 4).ravel(), f[0] / 5, f[1], f[2], min(f[0], 12) * f[2] / 5, r[5] / 5, min(r[7], 20) / 10, r[6] > 1, r[10] / 10, q[2], q[3], q[4] / 20, o['black'], np.log1p(o['soft']) / 3]
    X = np.hstack([F, np.array([more(k) for k in names])]); d = F.shape[1]
    seen = [(k, v[1]) for k, v in S['seen'].items() if k in C and C[k][0][0] == v[0] and k not in test]; I = np.array([at[k + '_0'] for k, _ in seen]); prob = {}
    for t, c, f in (('use', .1, lambda v: v != 'x'), ('n', .03, lambda v: None if v in 'x' or v[0] == '-' else str(min(int(v[0]), 4))), ('g', .03, lambda v: None if v == 'x' or v[1] == '-' else 'F' if v[1] == 'D' else v[1]), ('b', .1, lambda v: None if v == 'x' else v[2] == 'y')):
        y = [f(v) for _, v in seen]; s = [i for i, v in enumerate(y) if v is not None]; y = np.array([str(y[i]) for i in s]); w = make_pipeline(ColumnTransformer([('a', PCA(96, random_state=0), slice(0, d)), ('b', StandardScaler(), slice(d, None))], transformer_weights={'a': 8, 'b': .5}), LogisticRegression(C=c, max_iter=3000))
        if check: p = cross_val_predict(w, X[I[s]], y, cv=StratifiedKFold(6, shuffle=True, random_state=1), method='predict_proba'); cl = np.unique(y); ok = cl[p.argmax(1)] == y; m = p.max(1) > (.5 if t == 'g' else .58); print(f'{t}: {len(y)} read by eye, right {ok.mean():.2f}; where it is sure ({m.mean():.2f} of them) {ok[m].mean():.2f}')
        w.fit(X[I[s]], y); prob[t] = (list(w.classes_), w.predict_proba(X))
    GATE = [lab(np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2) for c in re.search(r"const GATE = \['(.*?)'\]", (ROOT / 'src/facadeDetail.js').read_text())[1].split("', '")]; hand = dict(seen); boards = [[lab([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)] ** np.array(2.2)) for c in q] for q in json.loads(re.search(r"SIGN_COLORS = (\[\[.*?\]\])", (ROOT / 'src/facadeSigns.js').read_text(), re.S)[1].replace("'", '"'))]; out = []; tally = collections.Counter()
    for k, L in C.items():
        n0, u = k.rsplit('_', 1); u = int(u); r = R[n0]; J = [at[f'{k}_{j}'] for j in range(len(L))]; eye = hand.get(k); use = [prob['use'][1][i][1] for i in J]
        if eye == 'x' or eye is None and max(use) < .6: continue
        J = [i for i, p in zip(J, use) if p > .5 or eye] or J[:1]; w = np.array([prob['use'][1][i][1] * L[int(names[i].rsplit('_', 1)[1])][1] for i in J]); w /= w.sum(); say = {}
        for t in 'ngb': p = (w[:, None] * prob[t][1][J]).sum(0); m = p.argmax(); say[t] = (prob[t][0][m], float(p.max() if t != 'g' else max(p.max(), .9 * sum(p[i] for i, v in enumerate(prob[t][0]) if any(v in q and prob[t][0][m] in q for q in ('SL', 'OG'))))))      # shutter or lattice, open or glazed: nearly the same
        o = Q[names[J[0]]]; f = o.get('roof'); n, pn = int(say['n'][0]), say['n'][1]; g, pg = say['g']; b, pb = 2 if say['b'][0] == 'True' else 1, say['b'][1]; kinds = np.array(o.get('kinds') or [[0] * 8] * 4)
        if n == 4: n = max(4, round((f[0] - .6) / 3.35)) if f and f[2] > .4 and f[0] > 11 else max(4, min(r[8], 9))
        if n == 1 and (g == 'F' or kinds[1][PLANT - 1] > .45) or o['black'] > .45 and n > 1: pn = 0      # a tree or a garden wall hides the house
        if eye: n, pn = (int(eye[0]), 1) if eye[0] != '-' else (n, 0); g, pg = (eye[1], 1) if eye[1] != '-' else (g, 0); b, pb = (2 if eye[2] == 'y' else 1), .9 if eye[0] != '1' else .5
        if eye and n == 1 and g == 'F': pn = 0
        n, g, b = n if pn > .58 else 0, {'F': 1, 'D': 1, 'S': 2, 'O': 3, 'L': 4, 'G': 5}[g] if pg > .5 else 0, b if pb > .65 and pn > .5 and n != 1 else 0
        cs = []                                           # paint: from the upper storeys where there are any, else from the ground floor
        for i, q in zip(J, w):
            o = Q[names[i]]
            for part, gain in (('up', 1), ('low', .6)):
                v = o.get(part)
                if not v or v['px'] < 900 or n == 1 and part == 'up' and v['px'] < 20000 and (o['roof'] or [0])[0] < 4.2: continue
                c = lab(v['rgb']); two = v['two'] and lab(v['two'][0])
                if v['two'] and v['two'][1] >= .2 and np.hypot(c[1], c[2]) < 8 and np.hypot(two[1], two[2]) > 24 and two[0] > 35 and two[2] > -8 and two[1] < 14: c = two      # a house half white, half yellow is remembered as the yellow one; orange may be the roof
                cs.append((q * gain * v['share'] * min(v['px'] / 5000, 1) ** .4 * (.5 if part == 'low' and c[0] < 45 else 1), c, v['share'], part))
                if part == 'low' or not (n < 3 and np.hypot(c[1], c[2]) < 12 and o.get('low') and np.hypot(*lab(o['low']['rgb'])[1:]) > 22 and o['low']['share'] > .4): break      # a coloured shop front under a bit of white
                cs.pop()
            v = o.get('sign'); kd = np.array(o.get('kinds') or [[0] * 8] * 4)[1]
            if v and v['px'] > 6000 and kd[SIGN - 1] > max(kd[HOUSE - 1] * 1.3, .35): cs.append((q * 2 * v['share'], lab(v['rgb']), max(v['share'], .6), 'up'))      # one board from side to side is the colour of such a front
        paint, pc = None, 0
        if cs:
            cs.sort(key=lambda q: -q[0]); c = cs[0][1]; pc = min(.35 + cs[0][2] * .5, .75) * (1 if cs[0][3] == 'up' else .85)
            if len(cs) > 1 and np.linalg.norm((cs[1][1] - c) * (.6, 1, 1)) < 14: c = (c * cs[0][0] + cs[1][1] * cs[1][0]) / (cs[0][0] + cs[1][0]); pc += .2
            elif len(cs) > 1: pc -= .1
            hue = np.hypot(c[1], c[2]); lost = 0 if c[2] > max(.8 * c[1], 0) else 4.5; c = np.array([min(max(c[0], 22), 94), *(c[1:] * max(hue - lost, 0) / max(hue, .1))])      # what is left of a cast must not tint white walls; pale blue is mostly light from the sky
            if c[2] < -3 and hue < 14 and c[0] > 60: c[1:] *= .5
            if hue < 16 and c[0] > 48: c[0] = 95 - (95 - c[0]) * (.4 + .6 * min(hue, 16) / 16 * .6)      # a pale wall in half shade is a white wall far more often than a grey one
            if hue > 28 and cs[0][3] == 'up': pc += .1      # no light makes white walls this colourful
            if c[0] < 34 or -25 < c[2] < -9 and not P.pano[P.at[L[int(names[J[0]].rsplit('_', 1)[1])][0]]]: pc -= .2      # too dark, or the blue of a windscreen
            if pc >= (.6 if np.hypot(c[1], c[2]) > 30 and cs[0][3] == 'low' else .47): paint = srgb(unlab(c))
        sign = -1; v = Q[names[J[0]]].get('sign')
        if v and v['px'] > 2500 and v['share'] > .3:
            c = lab(v['rgb'])
            if np.hypot(c[1], c[2]) > 28 and c[0] > 18: e = [min(np.linalg.norm((c - q[0]) * (.5, 1, 1)), 9 + np.linalg.norm((c - q[0]) * (.5, 1, 1))) for q in boards]; sign = int(np.argmin(e)) if min(e) < 32 else -1
        gate = -1; v = Q[names[J[0]]].get('gate')
        if g in (2, 4) and v and v['share'] > .35:
            c = lab(v['rgb']); hue = np.hypot(c[1], c[2]); c[1:] *= max(hue - 5, 0) / max(hue, .1); e = [np.linalg.norm((c - q) * (.35, 1, 1)) for q in GATE]; gate = int(np.argmin(e)) if min(e) < 26 else -1
        if not (n or g or b or paint or sign >= 0): continue
        a, e = np.array(r[1]), np.array(r[2]); m = a + (e - a) * (u + .5) / r[6]; ph = names[J[0]].rsplit('_', 1)[1]; ph = L[int(ph)][0]
        out.append([round(m[0] / K + 107.083, 6), round(10.337 - m[1] / 110574, 6), round(math.degrees(math.atan2(r[3][1], r[3][0]))), n, g, b, paint, sign, gate, [round(float(v), 2) for v in (pn, pg, pb, pc)], int(ph), str(np.datetime64(int(P.day[P.at[ph]]), 'D')), 1 if eye else 0])
        for t, v in (('storeys', n), ('ground floor', g), ('balcony', b), ('colour', paint), ('sign', sign >= 0), ('gate', gate >= 0)): tally[t] += bool(v)
    out.sort(key=lambda o: o[:3]); head = 'lon, lat (middle of the frontage), degrees its wall faces (0 east, 90 south), storeys, ground floor (1 house or fence, 2 shutter, 3 open shop, 4 lattice gate, 5 glazed shop), balcony (1 none, 2 there), paint, sign colours (number in SIGN_COLORS), shutter or gate (number in GATE), confidence of storeys, ground floor, balcony, paint, Mapillary photo, its date, read by eye. 0, null, -1: not known'
    (ROOT / 'data/raw/fronts.json.gz').write_bytes(gzip.compress(('{"credit":"Measured from photos on Mapillary, CC BY-SA 4.0","row":' + json.dumps(head) + ',\n"fronts":[\n' + ',\n'.join(json.dumps(o, separators=(',', ':')) for o in out) + '\n]}\n').encode(), 9, mtime=0)); print(len(out), 'fronts', dict(tally))

if __name__ == '__main__': globals()[sys.argv[1]](pathlib.Path(sys.argv[2]), *sys.argv[3:])
