"""Sentinel-2 L2A, median of the clear dry-season days (January to May) of 2023 and of 2026 -> data/raw/extra/sentinel.npz, 10 m, same corner as heights.npz
Run: uv run --with rasterio python scripts/fetch_sentinel.py"""
import json, os, time, urllib.request
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_NUM_THREADS="4", GDAL_HTTP_MAX_RETRY="6", GDAL_HTTP_RETRY_DELAY="3", CPL_VSIL_CURL_NON_CACHED="/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com", GDAL_HTTP_USERAGENT="osm-city-prototype/0.1")
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio
from rasterio.enums import Resampling
from rasterio.windows import from_bounds
X0, Y0, X1, Y1 = 724180, 1141280, 738530, 1153240
BANDS = ("blue", "green", "red", "nir", "swir16"); shape = ((Y1 - Y0) // 10, (X1 - X0) // 10)
def days(year):
    q = dict(collections=["sentinel-2-l2a"], bbox=[107.048, 10.318, 107.178, 10.425], datetime=f"{year}-01-01T00:00:00Z/{year}-05-31T00:00:00Z", limit=100, query={"eo:cloud_cover": {"lt": 40}})
    r = urllib.request.Request("https://earth-search.aws.element84.com/v1/search", json.dumps(q).encode(), {"Content-Type": "application/json", "User-Agent": "osm-city-prototype/0.1"})
    return [f for f in json.load(urllib.request.urlopen(r, timeout=60))["features"] if "_48PYS_" in f["id"]]
def read(f, b, tries=5):
    try:
        with rasterio.open("/vsicurl/" + f["assets"][b]["href"]) as r:
            return r.read(1, window=from_bounds(X0, Y0, X1, Y1, r.transform), out_shape=shape, resampling=Resampling.nearest if b == "scl" else Resampling.bilinear)
    except rasterio.errors.RasterioIOError:             # now and then an answer comes broken
        if tries == 1: raise
        time.sleep(3); return read(f, b, tries - 1)
out = {}
for year in (2023, 2026):
    F = days(year); assert all(f["properties"].get("earthsearch:boa_offset_applied") for f in F)
    jobs = [(f, b) for f in F for b in (*BANDS, "scl")]
    got = list(ThreadPoolExecutor(5).map(lambda j: read(*j), jobs)); k = len(BANDS) + 1
    clear = np.stack([np.isin(got[i * k + k - 1], (4, 5, 6, 7)) for i in range(len(F))])
    for n, b in enumerate(BANDS):
        v = np.stack([got[i * k + n] for i in range(len(F))]).astype("f4"); v[~clear | (v == 0)] = np.nan
        out[f"{b}{year}"] = np.nan_to_num(np.nanmedian(v, 0)).astype("u2")
    print(year, len(F), "days, clear per pixel", np.percentile(clear.sum(0), [1, 50]), [f["id"][10:18] for f in F], flush=True)
np.savez_compressed("data/raw/extra/sentinel.npz", origin=[X0, Y1, 10], **out)
print(os.path.getsize("data/raw/extra/sentinel.npz"))
