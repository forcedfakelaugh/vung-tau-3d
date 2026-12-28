"""Street photos of one spot from Mapillary (CC BY-SA 4.0), to look at; fetch_fronts.py fetches whole areas. No photo goes into the repo.
  python3 scripts/mapillary.py check                       is the token good, and is it in no file of the repo
  python3 scripts/mapillary.py near LON LAT [METRES]       photos round a spot, newest first: id, day, distance, looking towards, round or flat
  python3 scripts/mapillary.py photo ID...                 -> mly/img/ID.jpg in the folder VUNGTAU_DATA (default ../vung-tau-3d-data)
The token is read from .env as in fetch_fronts.py; it goes into a header only and is never printed."""
import datetime, math, os, pathlib, re, subprocess, sys, urllib.request
from fetch_fronts import AGENT, ROOT, get, token
DATA = pathlib.Path(os.environ.get('VUNGTAU_DATA') or ROOT.parent / 'vung-tau-3d-data')

def ask(path):
    d = get(path, token(), 3)
    if 'error' in d: sys.exit(f"Mapillary: {d['error']}")
    return d

def check():
    t = token(); print('token looks right:', bool(re.fullmatch(r'MLY\|\d+\|[0-9a-f]{32}', t))); print('Mapillary answers:', 'data' in ask('images?fields=id&bbox=107.0735,10.3445,107.0765,10.3475&limit=1'))
    r = subprocess.run(['git', 'grep', '-lF', '-f', '-'], cwd=ROOT, input=t.split('|')[-1], capture_output=True, text=True); f = r.stdout.split()
    if r.returncode not in (0, 1): sys.exit('git grep: ' + r.stderr)
    print('in files of the repo:', f or 'none')
    if f: sys.exit(1)

def near(lon, lat, far=40):
    lon, lat, far = float(lon), float(lat), float(far); kx, ky = 111320 * math.cos(math.radians(lat)), 110574; a, b = far / kx, far / ky; rows = []
    for m in ask(f'images?fields=id,captured_at,is_pano,geometry,computed_geometry,compass_angle,computed_compass_angle&bbox={lon - a:.6f},{lat - b:.6f},{lon + a:.6f},{lat + b:.6f}&limit=200')['data']:
        x, y = (m.get('computed_geometry') or m['geometry'])['coordinates']; rows.append((datetime.date.fromtimestamp(m['captured_at'] / 1000).isoformat(), m['id'], math.hypot((x - lon) * kx, (y - lat) * ky), m.get('computed_compass_angle', m.get('compass_angle', 0)), m.get('is_pano')))
    for day, i, d, c, pano in sorted(rows, reverse=True): print(i, day, f'{d:.0f} m', f'{c:.0f}°', 'round' if pano else 'flat')

def photo(*ids):
    (DATA / 'mly/img').mkdir(parents=True, exist_ok=True)
    for i in ids:
        if not i.isdigit(): sys.exit(f'not a photo id: {i}')
        p = DATA / f'mly/img/{i}.jpg'
        if not p.exists(): part = p.with_suffix('.part'); part.write_bytes(urllib.request.urlopen(urllib.request.Request(ask(f'{i}?fields=thumb_2048_url')['thumb_2048_url'], headers=AGENT), timeout=60).read()); part.rename(p)
        print(p)

if __name__ == '__main__':
    if len(sys.argv) < 2 or sys.argv[1] not in ('check', 'near', 'photo'): sys.exit(__doc__)
    globals()[sys.argv[1]](*sys.argv[2:])
