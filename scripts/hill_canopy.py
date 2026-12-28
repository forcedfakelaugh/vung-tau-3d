"""The woods on the hills for distant views: one lump of crowns per 20 m cell, where the canopy map shows leaves
and trees are planted, or none but the leaves close over the cell and the woods are next to it.
  uv run --with rasterio python scripts/fetch_street_trees.py WORK        -> WORK/canopy.npz
  uv run --with numpy,scipy python scripts/hill_canopy.py WORK            -> public/data/hills.binz, after prepare.py

gzip of: Int16 x0, z0 (metres), nx, nz, then two bytes per cell: height of the leaves in half metres (0 none) with the number of trees less one, up to 3, in the two high bits, and place in the cell (x in the high, z in the low four bits, sixteenths).
Canopy Height Maps v2, Meta and World Resources Institute, CC BY 4.0."""
import collections, glob, gzip, json, math, pathlib, struct, sys
import numpy as np
from scipy.ndimage import map_coordinates

ROOT = pathlib.Path(__file__).parents[1]; STEP = 20; LOW, STEEP = 4, .08
W = json.load(open(ROOT / 'public/data/world.json')); G = W['grid']; H = np.fromfile(ROOT / 'public/data/height.bin', '<i2').reshape(G['nz'], G['nx']) * G['scale']
land = lambda x, z: map_coordinates(H, [(np.asarray(z) - G['z0']) / G['step'], (np.asarray(x) - G['x0']) / G['step']], order=1, mode='nearest')
d = np.load(pathlib.Path(sys.argv[1]) / 'canopy.npz'); A, t = d['a'].astype(np.float32), d['t']; R = 6378137
def canopy(x, z):
    lon, lat = 107.083 + x / (111320 * math.cos(math.radians(10.337))), 10.337 - z / 110574
    return map_coordinates(A, [(R * np.log(np.tan(np.pi / 4 + np.radians(lat) / 2)) - t[5]) / t[4] - .5, (R * np.radians(lon) - t[2]) / t[0] - .5], order=1)

F = [json.load(open(f)) for f in sorted(glob.glob(str(ROOT / 'public/data/t/*_*.json')))]; T = [f['trees'] for f in F]; P = np.array([v for q in T for v in q], float).reshape(-1, 3); P = P[P[:, 2] == 0][:, :2]
hill = lambda x, z: (land(x, z) > LOW) & ((land(x, z) > 22) | (np.hypot(land(x + 8, z) - land(x - 8, z), land(x, z + 8) - land(x, z - 8)) / 16 > STEEP)); P = P[hill(*P.T)]
cells = collections.defaultdict(list)
for x, z in P: cells[math.floor(x / STEP), math.floor(z / STEP)].append((x, z))
o = np.linspace(-9, 9, 10); ox, oz = [a.ravel() for a in np.meshgrid(o, o)]
built = {(math.floor(v[2][k] / STEP), math.floor(v[2][k + 1] / STEP)) for f in F for v in f['buildings'] for k in range(0, len(v[2]), 2)}; more = 0
for _ in range(3):                                       # up to three cells out from the planted woods
    for i, j in {(a + u, b + v) for a, b in cells for u, v in ((1, 0), (-1, 0), (0, 1), (0, -1))} - set(cells) - built:
        x, z = (i + .5) * STEP, (j + .5) * STEP
        if hill(np.array([x]), np.array([z]))[0] and (canopy(x + ox, z + oz) > 2).mean() > .6: cells[i, j] = [(x, z)] * 3; more += 1
keys = np.array(sorted(cells)); i0, j0 = keys.min(0); nx, nz = keys.max(0) - (i0, j0) + 1; out = np.zeros((nz, nx, 2), np.uint8); bare = 0
for (i, j), q in cells.items():
    m = np.mean(q, 0); x, z = min(q, key=lambda p: math.dist(p, ((i + .5) * STEP, (j + .5) * STEP)) + .3 * math.dist(p, m)); c = canopy((i + .5) * STEP + ox, (j + .5) * STEP + oz); leaf = c > 2
    if leaf.mean() < .3: bare += 1; continue
    out[j - j0, i - i0] = min(round(float(np.percentile(c[leaf], 75)) * 2), 60) | min(len(q) - 1, 3) << 6, int((x / STEP - i) * 16) << 4 | int((z / STEP - j) * 16)
raw = struct.pack('<4h', i0 * STEP, j0 * STEP, nx, nz) + out[..., 0].tobytes() + out[..., 1].tobytes(); b = gzip.compress(raw, 9, mtime=0); (ROOT / 'public/data/hills.binz').write_bytes(b)
h = (out[..., 0][out[..., 0] > 0] & 63) / 2; print('trees per cell', np.bincount(out[..., 0][out[..., 0] > 0] >> 6)); print('lumps', len(h), 'without planted trees', more, 'bare', bare, 'leaves', np.percentile(h, [5, 25, 50, 75, 95]), 'grid', nx, nz, 'bytes', len(b))
