"""Street photos of the area from Mapillary (CC BY-SA 4.0): what each photo is and where it was taken, then the few photos that scripts/fronts.py asks for.
Photos stay in a work folder outside the repo; only measured attributes of houses go into data/raw/fronts.json.gz.
  python3 scripts/fetch_fronts.py meta WORK        -> WORK/meta/images.json
  python3 scripts/fetch_fronts.py marks WORK       -> WORK/marks/ID.json.gz, outlines of buildings, sky, plants, vehicles, signs for the same ids
  python3 scripts/fetch_fronts.py photos WORK      -> WORK/img/ID.jpg for the ids in WORK/want.txt ("id size" a line, size 1024 or 2048)
The access token is read from the line MAPILLARY...= of .env (or the file named in ENV_FILE); it goes into a header, never into an address or a message."""
import json, os, pathlib, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent
W, S, E, N = 107.048, 10.318, 107.178, 10.425
FIELDS = 'id,geometry,computed_geometry,compass_angle,computed_compass_angle,computed_rotation,altitude,computed_altitude,camera_type,camera_parameters,is_pano,captured_at,sequence,width,height,creator,quality_score,merge_cc,make,model,atomic_scale'
AGENT = {'User-Agent': 'osm-city-prototype/0.1'}
token = lambda: next(l.split('=', 1)[1].strip().strip('"\'') for l in pathlib.Path(os.environ.get('ENV_FILE', ROOT / '.env')).read_text().splitlines() if l.startswith('MAPILLARY'))

def get(path, T, tries=5):
    for k in range(tries):
        try: return json.load(urllib.request.urlopen(urllib.request.Request('https://graph.mapillary.com/' + path, headers={**AGENT, 'Authorization': 'OAuth ' + T}), timeout=60))
        except Exception as e: err = re.sub(re.escape(T), '<token>', str(e)); time.sleep(2 ** k)
    return {'error': err}

def meta(work, T):
    def box(b, depth=0):
        d = get(f'images?fields={FIELDS}&bbox={",".join(f"{v:.6f}" for v in b)}&limit=2000', T)
        if 'data' not in d or len(d['data']) >= 1990:         # too many or too slow: in quarters
            if depth > 4: return print('gave up', b, d.get('error')) or []
            x, y = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2; return [i for q in ((b[0], b[1], x, y), (x, b[1], b[2], y), (b[0], y, x, b[3]), (x, y, b[2], b[3])) for i in box(q, depth + 1)]
        return d['data']
    step = .005; boxes = [(W + i * step, S + j * step, min(W + (i + 1) * step, E), min(S + (j + 1) * step, N)) for i in range(26) for j in range(22)]
    with ThreadPoolExecutor(6) as ex: out = {i['id']: i for l in ex.map(box, boxes) for i in l}
    (work / 'meta').mkdir(parents=True, exist_ok=True); (work / 'meta/images.json').write_text(json.dumps(list(out.values()))); print(len(out), 'photos')

def photos(work, T):
    """A few lasting connections: the picture servers stop answering when each picture opens a new one."""
    import http.client, threading
    (work / 'img').mkdir(exist_ok=True); want = [l.split() for l in (work / 'want.txt').read_text().splitlines()]; want = [(i, s) for i, s in want if not (work / f'img/{i}.jpg').exists()]; own = threading.local()
    def ask(host, path, headers={}, tries=6):
        if not hasattr(own, 'c'): own.c = {}
        for k in range(tries):
            try:
                c = own.c.get(host) or own.c.setdefault(host, http.client.HTTPSConnection(host, timeout=8 + 4 * k)); c.request('GET', path, headers={**AGENT, **headers}); r = c.getresponse(); b = r.read()
                if r.status == 200: return b
                if r.status in (400, 403, 404): return None
            except Exception: pass
            c = own.c.pop(host, None); c and c.close(); time.sleep(min(2 ** k, 10) * .5)
    def one(q):
        i, s = q; d = ask('graph.mapillary.com', f'/{i}?fields=thumb_{s}_url', {'Authorization': 'OAuth ' + T}); u = d and json.loads(d).get(f'thumb_{s}_url')
        if not u: return 0
        _, _, host, path = u.split('/', 3); b = ask(host, '/' + path)      # signed for itself: no token there
        if not b: return 0
        p = work / f'img/{i}.part'; p.write_bytes(b); p.rename(work / f'img/{i}.jpg'); return len(b)
    n = done = 0; t = time.time()
    with ThreadPoolExecutor(int(os.environ.get('LINES', 8))) as ex:
        for k, b in enumerate(ex.map(one, want)):
            n += b; done += b > 0
            if k % 200 == 199: print(k + 1, 'of', len(want), 'got', done, n >> 20, 'MB', int(time.time() - t), 's', flush=True)
    print('photos', done, 'of', len(want), n >> 20, 'MB')

def marks(work, T):
    """What stands where in each photo: outlines of buildings, sky, plants, vehicles, signs, drawn by Mapillary."""
    import gzip
    (work / 'marks').mkdir(exist_ok=True); want = [l.split()[0] for l in (work / 'want.txt').read_text().splitlines()]; want = [i for i in want if not (work / f'marks/{i}.json.gz').exists()]; t = time.time()
    def one(i):
        d = get(f'{i}/detections?fields=value,geometry', T).get('data')
        if d is None: return 0
        (work / f'marks/{i}.json.gz').write_bytes(gzip.compress(json.dumps([[q['value'], q['geometry']] for q in d if q.get('geometry') and not q['value'].startswith(('void--u', 'marking'))]).encode(), 5)); return 1
    with ThreadPoolExecutor(int(os.environ.get('LINES', 8))) as ex: n = 0; [(n := n + b, k % 200 == 199 and print(k + 1, 'of', len(want), 'got', n, int(time.time() - t), 's', flush=True)) for k, b in enumerate(ex.map(one, want))]

if __name__ == '__main__': globals()[sys.argv[1]](pathlib.Path(sys.argv[2]), token())
