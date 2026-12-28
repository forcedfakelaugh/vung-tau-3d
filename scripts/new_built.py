"""Survey only, makes no houses: prints where land that was open in early 2023 is hard and bright in early 2026. At 10 m a new road, a paved yard and a new house look the same, so each place needs a better source.
A classifier learns from the Sentinel-2 median of 2023 what the building raster of 2023 looks like at 10 m, then reads both years. The reverse change (houses gone) measures its noise.
Run after fetch_sentinel.py and fetch_presence.py: uv run --with numpy --with scipy --with scikit-learn --with pyproj python scripts/new_built.py"""
import numpy as np
from pyproj import Transformer
from scipy.ndimage import label, uniform_filter
from sklearn.ensemble import HistGradientBoostingClassifier
RAW = "data/raw/extra/"; s, p = np.load(RAW + "sentinel.npz"), np.load(RAW + "presence.npz")
BANDS = ("blue", "green", "red", "nir", "swir16"); shape = s["red2023"].shape
built = p["p2023"].reshape(shape[0], 5, shape[1], 5).astype("f4").mean((1, 3)) / 255
A, B = (np.stack([s[b + y].astype("f4") for b in BANDS], -1) for y in ("2023", "2026")); ok = (A.min(-1) > 0) & (B.min(-1) > 0)
for k in range(5):                                      # same light in both years: line through the pixels that changed least
    a, b, m = A[..., k], B[..., k], ok & (built > .02)
    for _ in range(6): c = np.polyfit(b[m], a[m], 1); r = np.abs(b * c[0] + c[1] - a); m = ok & (built > .02) & (r < np.percentile(r[m], 80))
    B[..., k] = b * c[0] + c[1]; print(BANDS[k], "2026 -> 2023", c.round(3))
def features(X):
    n, r, w, g = X[..., 3], X[..., 2], X[..., 4], X[..., 1]; idx = np.stack([(n - r) / (n + r + 1), (w - n) / (w + n + 1), (g - n) / (g + n + 1), X.mean(-1)], -1); F = np.concatenate([X, idx], -1)
    return np.concatenate([F] + [uniform_filter(F, (k, k, 1)) for k in (3, 7)], -1).reshape(-1, F.shape[-1] * 3)
FA, FB = features(A), features(B); y = built.ravel(); i, j = np.indices(shape).reshape(2, -1); fold = (i // 50 + j // 50) % 2; q = ok.ravel() & ((y > .45) | (y < .1)); PA, PB = np.zeros(y.size), np.zeros(y.size)
for f in (0, 1):                                        # each half of a 500 m checkerboard is read by the classifier that never saw it
    m = HistGradientBoostingClassifier(max_iter=250, learning_rate=.08, class_weight="balanced", random_state=1).fit(FA[q & (fold != f)], y[q & (fold != f)] > .45)
    PA[fold == f], PB[fold == f] = m.predict_proba(FA[fold == f])[:, 1], m.predict_proba(FB[fold == f])[:, 1]
t = q & (y > .45); print("2023, unseen squares: precision", round((y[q & (PA > .8)] > .45).mean(), 3), "recall", round((PA[t] > .8).mean(), 3))
PA, PB = PA.reshape(shape), PB.reshape(shape)
def patches(m, least=6): L, n = label(m); a = np.bincount(L.ravel()); a[0] = 0; return (a >= least)[L]
new = patches(ok & (PB > .85) & (PA < .2) & (built < .12)); gone = patches(ok & (PA > .85) & (PB < .2) & (built > .4))
print("newly built", new.sum() / 100, "ha in", label(new)[1], "patches; gone", gone.sum() / 100, "ha in", label(gone)[1])
L, n = label(new); X0, Y1, _ = p["origin"]; back = Transformer.from_crs("EPSG:32648", "EPSG:4326", always_xy=True)
for a, k in sorted(((int((L == k).sum()), k) for k in range(1, n + 1)), reverse=True)[:40]: i, j = np.nonzero(L == k); print(a * 100, "m2 at", *(round(v, 5) for v in back.transform(X0 + j.mean() * 10 + 5, Y1 - i.mean() * 10 - 5)))
