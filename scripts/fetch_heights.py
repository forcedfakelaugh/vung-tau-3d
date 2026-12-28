"""Google Open Buildings 2.5D Temporal (2023) heights -> data/raw/heights.npz
Run: uv run --with rasterio python scripts/fetch_heights.py"""
import os
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_NUM_THREADS="4", GDAL_HTTP_MAX_RETRY="6", GDAL_HTTP_RETRY_DELAY="3")
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio
from rasterio.windows import from_bounds
# UTM 48N window round W 107.048, S 10.318, E 107.178, N 10.425; the corner sits on the 2 m grid of the first, smaller fetch
X0, Y0, X1, Y1 = 724180, 1141280, 738530, 1153240
BASE = "/vsicurl/https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/31754_2023_06_30/"
R = 2
H = np.zeros(((Y1 - Y0) // R, (X1 - X0) // R), "u2"); P = np.zeros(H.shape, "u1")
def part(job):                                          # one 2 km square of one source tile
    t, a, b, c, d = job
    with rasterio.open(BASE + f"tile_{t}.tif") as r:
        q = r.read([2, 3], window=from_bounds(a, b, c, d, r.transform), out_shape=(2, (d - b) // R, (c - a) // R)).astype("f4")
    h, p = np.nan_to_num(q, nan=0, neginf=0, posinf=0)
    h, p = np.round(np.clip(h, 0, 250) * 4).astype("u2"), np.round(np.clip(p, 0, 1) * 255).astype("u1")
    no = p <= .25 * 255; h[no] = 0; p[no] = 0             # prepare.py ignores these; zeros keep the file small
    s = np.s_[(Y1 - d) // R:(Y1 - b) // R, (a - X0) // R:(c - X0) // R]; H[s], P[s] = h, p
# source tiles are 12.5 km squares meeting at 729124, 1146280
cut = lambda a, b: [(v, min(v + 2000, b)) for v in range(a, b, 2000)]
jobs = [(t, a, b, c, d) for t, w, s, e, n in (("9eHtC2kRsmE", X0, Y0, 729124, 1146280), ("3z_mQLxaTfE", 729124, Y0, X1, 1146280),
                                              ("c1s5nks85EU", X0, 1146280, 729124, Y1), ("eXH6gpZQQog", 729124, 1146280, X1, Y1))
        for a, c in cut(w, e) for b, d in cut(s, n)]
list(ThreadPoolExecutor(6).map(part, jobs))
np.savez_compressed("data/raw/heights.npz", height=H, presence=P, origin=[X0, Y1, R])
m = P > 127
print(H.shape, "built share", round(m.mean(), 3), "height pct 5/25/50/75/95/99.9", np.percentile(H[m] / 4, [5, 25, 50, 75, 95, 99.9]).round(1), os.path.getsize("data/raw/heights.npz"))
