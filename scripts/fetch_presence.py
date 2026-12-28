"""Google Open Buildings 2.5D Temporal: building presence of 2023, averaged to 2 m on the grid of heights.npz -> data/raw/extra/presence.npz; prints the built share of earlier years too
Run: uv run --with rasterio python scripts/fetch_presence.py"""
import os
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_NUM_THREADS="4", GDAL_HTTP_MAX_RETRY="6", GDAL_HTTP_RETRY_DELAY="3")
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio
from rasterio.enums import Resampling
from rasterio.windows import from_bounds
X0, Y0, X1, Y1 = 724180, 1141280, 738530, 1153240
R, YEARS = 2, (2019, 2021, 2022, 2023)
TILES = (("9eHtC2kRsmE", X0, Y0, 729124, 1146280), ("3z_mQLxaTfE", 729124, Y0, X1, 1146280), ("c1s5nks85EU", X0, 1146280, 729124, Y1), ("eXH6gpZQQog", 729124, 1146280, X1, Y1))
P = np.zeros((len(YEARS), (Y1 - Y0) // R, (X1 - X0) // R), "u1")
def part(job):
    k, t, a, b, c, d = job
    with rasterio.open(f"/vsicurl/https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/31754_{YEARS[k]}_06_30/tile_{t}.tif") as r:
        q = r.read(3, window=from_bounds(a, b, c, d, r.transform), out_shape=((d - b) // R, (c - a) // R), resampling=Resampling.average).astype("f4")
    P[k][(Y1 - d) // R:(Y1 - b) // R, (a - X0) // R:(c - X0) // R] = np.round(np.clip(np.nan_to_num(q, nan=0, neginf=0, posinf=0), 0, 1) * 255)
cut = lambda a, b: [(v, min(v + 2000, b)) for v in range(a, b, 2000)]
list(ThreadPoolExecutor(6).map(part, [(k, t, a, b, c, d) for k in range(len(YEARS)) for t, w, s, e, n in TILES for a, c in cut(w, e) for b, d in cut(s, n)]))
np.savez_compressed("data/raw/extra/presence.npz", origin=[X0, Y1, R], p2023=np.where(P[-1] < 20, 0, P[-1]))      # below .08 is noise
print({y: round(float((P[k] > 127).mean()), 4) for k, y in enumerate(YEARS)}, os.path.getsize("data/raw/extra/presence.npz"))
