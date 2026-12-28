"""Heights of tree crowns over the city, 1.2 m pixels: Meta and World Resources Institute, Canopy Height Maps v2 (CC BY 4.0, from Maxar pictures), cut out of the open AWS bucket.
The cut (about 6 MB) stays in a work folder outside the repo; scripts/street_trees.py reads it.
  uv run --with rasterio python scripts/fetch_street_trees.py WORK        -> WORK/canopy.npz: a (metres, uint8), t (affine to EPSG:3857)"""
import math, os, pathlib, sys
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', AWS_NO_SIGN_REQUEST='YES')
import numpy as np, rasterio
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds

BOX = (107.048, 10.318, 107.178, 10.425)
def quadkey(lon, lat, z):
    s = math.sin(math.radians(lat)); x = int((lon + 180) / 360 * 2 ** z); y = int((.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * 2 ** z)
    return ''.join(str((x >> i & 1) + 2 * (y >> i & 1)) for i in range(z - 1, -1, -1))
work = pathlib.Path(sys.argv[1]); work.mkdir(parents=True, exist_ok=True)
key, = {quadkey(x, y, 10) for x in BOX[::2] for y in BOX[1::2]}            # the whole area lies in one tile
with rasterio.open(f'/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/chm/{key}.tif') as d:
    w = from_bounds(*transform_bounds(4326, 3857, *BOX), d.transform).round_offsets().round_lengths(); a = d.read(1, window=w)
    np.savez_compressed(work / 'canopy.npz', a=a, t=np.array(d.window_transform(w))[:6]); print(key, a.shape, 'metres', a.max())
