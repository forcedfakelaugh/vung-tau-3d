"""Real photo beside the game, same place and same direction. Look at the pairs by eye; the photos stay outside the repo.
  uv run --with pillow python scripts/check/pairs.py pick OUT ba-cu le-loi       three signs per street of data/raw/fronts_hand -> OUT/jobs.json, OUT/*_p.jpg
  node scripts/check/pairs.mjs OUT [http://localhost:5173]                       the game, from a dev server (npm run dev) -> OUT/*_g.jpg
  uv run --with pillow python scripts/check/pairs.py sheet OUT                   -> OUT/sheet.jpg, photo left, game right
Photos: mly/ in the folder VUNGTAU_DATA (default ../vung-tau-3d-data)."""
import json, math, os, pathlib, sys
from PIL import Image, ImageOps
ROOT = pathlib.Path(__file__).resolve().parents[2]; DATA = pathlib.Path(os.environ.get("VUNGTAU_DATA") or ROOT.parent / "vung-tau-3d-data")
world = lambda lon, lat: ((lon - 107.083) * 111320 * math.cos(math.radians(10.337)), -(lat - 10.337) * 110574)      # as in prepare.py


def pick(out, streets, each=3):
    meta = json.loads((DATA / "mly/meta/images.json").read_text()); jobs = []
    if not isinstance(meta, dict): meta = {str(m["id"]): m for m in meta}
    for street in streets:
        rows = [o for o in json.loads((ROOT / f"data/raw/fronts_hand/{street}.json").read_text()) if (o.get("sign") or {}).get("text") and o["sure"] > .7 and str(o["photo"]) in meta and (DATA / f"mly/img/{o['photo']}.jpg").exists()]
        step = max(1, len(rows) // each)
        for k, o in enumerate(rows[step // 2::step][:each]):
            x, z = world(o["lon"], o["lat"]); a = math.radians(o["face"]); far = max(9, o["width"] * 1.3); m = meta[str(o["photo"])]; name = f"{street}{k}"
            jobs.append(dict(n=name, x=x + math.cos(a) * far, z=z + math.sin(a) * far, fx=x, fz=z, text=o["sign"]["text"], photo=str(o["photo"])))
            im = Image.open(DATA / f"mly/img/{o['photo']}.jpg").convert("RGB"); cx, cz = world(*(m.get("computed_geometry") or m["geometry"])["coordinates"])
            if m.get("is_pano") or im.width / im.height > 1.9:                       # 70 degrees of the round picture, towards the front
                u = ((math.degrees(math.atan2(x - cx, cz - z)) - m["computed_compass_angle"]) / 360 + .5) % 1; w = im.width * 70 / 360; c = u * im.width; c += im.width if c < w / 2 else 0
                twice = Image.new("RGB", (im.width * 2, im.height)); twice.paste(im, (0, 0)); twice.paste(im, (im.width, 0)); im = twice.crop((int(c - w / 2), int(im.height * .5 - w * .42), int(c + w / 2), int(im.height * .5 + w * .33)))
            im.thumbnail((640, 480)); im.save(out / f"{name}_p.jpg")
    (out / "jobs.json").write_text(json.dumps(jobs, ensure_ascii=False, indent=0)); print(*(f"{j['n']} {j['text']}" for j in jobs), sep="\n")


def sheet(out):
    jobs = json.loads((out / "jobs.json").read_text()); s = Image.new("RGB", (1280, 480 * len(jobs)))
    for k, j in enumerate(jobs):
        for i, kind in enumerate("pg"): s.paste(ImageOps.contain(Image.open(out / f"{j['n']}_{kind}.jpg"), (640, 480)), (640 * i, 480 * k))
    s.save(out / "sheet.jpg"); print(out / "sheet.jpg")


if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("pick", "sheet"): sys.exit(__doc__)
    folder = pathlib.Path(sys.argv[2]); folder.mkdir(parents=True, exist_ok=True); pick(folder, sys.argv[3:]) if sys.argv[1] == "pick" else sheet(folder)
