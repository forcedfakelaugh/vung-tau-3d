"""ambientCG 1K-JPG folders -> public/tex/streets/<n>c.webp (colour) and <n>n.webp (red, green = normal, blue = height).
Run: uv run --with numpy --with scipy --with pillow python scripts/ground_textures.py <folder holding one folder per asset>"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
SRC, OUT = sys.argv[1], "public/tex/streets"
LAYERS = ["Asphalt031", "Asphalt022", "Concrete036", "PavingStones071", "terrazzo", "Grass004", "Ground103", "Ground080", "Ground054", "Ground106", "Rock062", "Ground037"]
EVEN = dict(Asphalt031=.8, Asphalt022=.85, Concrete036=.55, PavingStones071=.3, Grass004=.6, Ground103=.7, Ground080=.7, Ground054=.8, Ground106=.5, Rock062=.4, Ground037=.45)
load = lambda a, m, mode="RGB": np.asarray(Image.open(f"{SRC}/{a}/{a}_1K-JPG_{m}.jpg").convert(mode).resize((1024, 1024))).astype(float)
def even(c, k):                                       # take out broad light and dark areas, which would show as a repeat
    low = gaussian_filter(c, (90, 90, 0), mode="wrap"); return c - k * (low - c.mean((0, 1)))
def terrazzo():                                       # 40 cm cement tiles cast with 8 x 8 small squares, 4 x 4 tiles in the picture
    base = load("Concrete016", "Color").mean(2, keepdims=True); chips = load("Terrazzo005", "Color").mean(2, keepdims=True)
    chips = np.asarray(Image.fromarray(chips[..., 0].astype("u1")).resize((512, 512))).astype(float); chips = np.tile(chips, (2, 2))[..., None]
    y, x = np.mgrid[:1024, :1024]; edge = lambda n: np.minimum.reduce([x % n, n - 1 - x % n, y % n, n - 1 - y % n]).astype(float)
    small, big = np.clip(edge(32) / 4, 0, 1), np.clip((edge(256) - 1) / 3, 0, 1)
    tone = np.random.default_rng(4).uniform(.93, 1.07, (4, 4)).repeat(256, 0).repeat(256, 1)
    h = gaussian_filter((.35 + .65 * small) * big, .8, mode="wrap")
    c = (even(base, .7) * .75 + 60) * (.86 + .14 * chips / 205) * (.72 + .28 * h)[..., None] * tone[..., None] * (.45 + .55 * big)[..., None]
    gy, gx = np.gradient(np.pad(h, 1, mode="wrap")); s = 1.6
    n = np.stack([-gx[1:-1, 1:-1] * s, gy[1:-1, 1:-1] * s, np.ones_like(h)], 2); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return np.repeat(c, 3, 2) + [4, 2, -4], np.dstack([n[..., 0] * 127 + 128, n[..., 1] * 127 + 128, h * 200 + 30])
for i, a in enumerate(LAYERS):
    if a == "terrazzo": c, n = terrazzo()
    else: c, n = even(load(a, "Color"), EVEN[a]), load(a, "NormalGL"); d = load(a, "Displacement", "L"); lo, hi = np.percentile(d, [1, 99]); n[..., 2] = np.clip((d - lo) / (hi - lo + 1), 0, 1) * 255
    if a == "Concrete036": c = c.mean(2, keepdims=True) * .6 + c * .4
    for s, v, q in (("c", c, 78), ("n", n, 80)): Image.fromarray(v.clip(0, 255).astype("u1")).save(f"{OUT}/{i}{s}.webp", quality=q, method=6)
    m = (np.clip(c, 0, 255).mean((0, 1))).round().astype(int); print(i, a, "mean colour", m.tolist())
