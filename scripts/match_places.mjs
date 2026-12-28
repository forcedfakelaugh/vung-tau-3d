// Puts every real place on the right wall of the right house. Works on whatever map data is there, for any area:
//   public/data/city.json (one list)            -> public/data/places.json
//   public/data/world.json + t/i_j.json (tiles) -> public/data/p/i_j.json per tile, and p/streets.json
// A house is known by the mean of its ring's corners in decimetres ("x,z"), never by its index.
// Run after prepare.py and fetch_places.py: node scripts/match_places.mjs [--test]      (--test: hide known house numbers in five rounds and measure how far off they land)
import fs from 'node:fs';
import { makePlan } from '../src/facadePlan.js';
import { inside } from '../src/collide.js';
import { project, plain, streetKey, makeStreets, parseAddress, fit, locate } from './streets_model.mjs';
import { TRADES, tradeOf, signName, sameName, hasMarks } from './place_names.mjs';

const root = new URL('../', import.meta.url), at = f => new URL(f, root), J = f => JSON.parse(fs.readFileSync(at(f)));
const tiled = fs.existsSync(at('public/data/world.json')), city = J(tiled ? 'public/data/world.json' : 'public/data/city.json'), G = city.grid;
if (tiled) city.buildings = Object.keys(city.tiles).flatMap(k => J(`public/data/t/${k}.json`).buildings);
const raw = J('data/raw/osm.json').elements, OSM = J('data/raw/osm_places.json'), OVER = J('data/raw/places.json');
const buf = new Uint8Array(fs.readFileSync(at('public/data/height.bin'))).buffer, H = G.scale ? Float32Array.from(new Int16Array(buf), v => v * G.scale) : new Float32Array(buf);
const height = (x, z) => { const u = Math.min(Math.max((x - G.x0) / G.step, 0), G.nx - 1.001), v = Math.min(Math.max((z - G.z0) / G.step, 0), G.nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * G.nx + i; return a + b < 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + G.nx] - H[k]) * b : H[k + G.nx + 1] + (H[k + G.nx] - H[k + G.nx + 1]) * (1 - a) + (H[k + 1] - H[k + G.nx + 1]) * (1 - b); };
const plan = makePlan(city.buildings, height, city.roads);

// ---- streets. Names belong to the raw map ways; a drawn road, whole or clipped, is the way it shares most corners with
const ways = raw.filter(e => e.type === 'way' && e.tags?.highway && e.geometry?.length > 1).map(e => ({ id: e.id, name: e.tags.name, cls: e.tags.highway, oneway: e.tags.oneway === 'yes' && /^(primary|secondary|tertiary)$/.test(e.tags.highway), p: e.geometry.map(g => project(g.lon, g.lat)) }));
const corner = new Map(), ck = (x, z) => `${x.toFixed(1)},${z.toFixed(1)}`; for (const w of ways) for (const q of w.p) { const k = ck(...q); corner.has(k) ? corner.get(k).push(w) : corner.set(k, [w]); }
const wayOf = city.roads.map(([cls, , p]) => { const n = new Map(); for (let i = 0; i < p.length; i += 2) for (const w of corner.get(ck(p[i], p[i + 1])) ?? []) n.set(w, (n.get(w) ?? 0) + 1 + (w.cls === cls) * .1); let best = null; for (const [w, c] of n) if (!best || c > n.get(best)) best = w; return best; });
if (wayOf.filter(Boolean).length < city.roads.length * .95) throw new Error('the map data and data/raw/osm.json do not belong together');
const streets = makeStreets(ways.filter(w => w.name && w.cls !== 'proposed'));
for (const st of streets.values()) { const m = st.key.match(/^hem ?(\d+[a-z]?(?:\/\d+[a-z]?)*) (.+)$/), up = m && streets.get(m[2]); if (up) st.start = ['at'].map(() => [0, st.line.len].map(s => { const q = st.line.at(s); return Math.abs(up.line.near(q.x, q.z).d); })).map(([a, b]) => a <= b ? 1 : -1)[0]; }      // an alley counts from its mouth

// ---- frontages: every stretch of open wall where a shop could have its door, with the street it looks at
const CELL = 24, grid = new Map(), key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL), put = (m, k, v) => { const a = m.get(k); a ? a.push(v) : m.set(k, [v]); };
const around = (m, x, z, r = 1) => { const o = []; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const a = m.get(key(x + i * CELL, z + j * CELL)); if (a) o.push(...a); } return o; };
city.roads.forEach(([c, w, p], id) => { if (w < 3 && c !== 'footway' && c !== 'path') return; for (let i = 0; i + 3 < p.length; i += 2) { const n = Math.ceil(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) / 12) || 1, seen = new Set(); for (let k = 0; k <= n; k++) { const q = key(p[i] + (p[i + 2] - p[i]) * k / n, p[i + 1] + (p[i + 3] - p[i + 1]) * k / n); if (!seen.has(q)) { seen.add(q); put(grid, q, [p[i], p[i + 1], p[i + 2], p[i + 3], w, id]); } } } });
const slots = [], slotGrid = new Map(), byStreet = new Map(), houses = new Map();
// Estimated infill must not acquire a nearby tenant or an interpolated number.
const anonymous = new Set(J('data/raw/houses_seen.json').filter(h => h.anonymous).map(h => h.ring.join()));
for (const b of plan) {
  if (anonymous.has(b.ring.join())) continue;
  put(houses, key(b.cx, b.cz), b);
  b.walls.forEach((w, i) => {
    if (w.shut || w.len < 2.4 || w.free < 1.6 && w.road > 90) return;
    for (let u = 0; u < w.slots; u++) {
      const t = (u + .5) / w.slots, x = w.a[0] + w.tx * w.len * t, z = w.a[1] + w.tz * w.len * t; let best = 22, road = -1;
      for (const [ax, az, bx, bz, rw, id] of around(grid, x + w.nx * 8, z + w.nz * 8)) { const ex = bx - ax, ez = bz - az, k = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), dx = ax + ex * k - x, dz = az + ez * k - z, d = Math.hypot(dx, dz) || .1; if ((dx * w.nx + dz * w.nz) / d < .7) continue; const e = d - rw / 2; if (e < best) { best = e; road = id; } }
      const name = road >= 0 && wayOf[road]?.name, st = name && streets.get(streetKey(name)), q = st && st.line.near(x, z), s = { b, i, u, w, x, z, road: best, st, s: q?.s, side: q && Math.sign(q.d), front: i === b.front, U: w.len / w.slots };
      slots.push(s); put(slotGrid, key(x, z), s); if (st) put(byStreet, st.key, s);
    }
  });
}

// ---- places from both sources, cleaned
const crowd = new Map(); for (const p of OVER) { const k = `${p.lon},${p.lat}`; crowd.set(k, (crowd.get(k) ?? 0) + 1); }
const dropped = { closed: 0, unsure: 0, 'not a shop front': 0, double: 0, 'outside the city model': 0 }, places = [], numbers = [];
const inCity = (x, z) => x > G.x0 && z > G.z0 && x < G.x0 + (G.nx - 1) * G.step && z < G.z0 + (G.nz - 1) * G.step;
for (const e of OSM) {
  const [x, z] = project(e.lon, e.lat), first = e.no?.split(/[-,;–]/)[0], a = e.no && e.street && parseAddress(`${first} ${e.street}`, streets), q = a && a.st?.line.near(x, z), good = a?.n && !a.mouth && Math.abs(q.d) < 120, t = e.tags;
  if (good) { const o = { n: a.n, s: q.s, d: q.d, w: 8, sure: true, x, z, key: `${a.st.key}#${a.label}`, area: e.id[0] !== 'n' }; a.st.obs.push(o); numbers.push({ ...o, st: a.st, label: a.label, alley: a.alley }); }
  if (!t.name || !(t.shop || t.amenity || t.tourism || t.office || t.craft || t.leisure || t.healthcare || t.building === 'hotel')) continue;
  if (t['disused:shop'] || t['disused:amenity']) { dropped.closed++; continue; } if (!inCity(x, z)) { dropped['outside the city model']++; continue; }
  const cat = t.shop ? `shop:${t.shop}` : t.amenity ?? t.tourism ?? t.healthcare ?? t.office ?? t.craft ?? t.leisure ?? t.building, trade = tradeOf(t.name, cat); if (trade < 0) { dropped['not a shop front']++; continue; }
  places.push({ name: t['name:vi'] && !hasMarks(t.name) ? t['name:vi'] : t.name, trade, x, z, a: a?.st ? a : null, conf: 1.2, osm: true, pinned: !!good, area: e.id[0] !== 'n' });
}
for (const p of OVER) {
  const [x, z] = project(p.lon, p.lat), a = p.addr && parseAddress(p.addr, streets), lone = 1 / Math.sqrt(crowd.get(`${p.lon},${p.lat}`));
  if (a?.n) { const q = a.st.line.near(x, z); if (Math.abs(q.d) < 60) a.st.obs.push({ n: a.n, s: q.s, d: q.d, w: (p.conf + .2) * lone, key: `${a.st.key}#${a.label}`, x, z }); }
  if (p.status && p.status !== 'open') { dropped.closed++; continue; } if (p.conf < .4) { dropped.unsure++; continue; }
  // Võ Thị Sáu, 1604919600233256. Chưa xác định được cửa khách sạn.
  // Hai quán Cơm Niêu đã có biển riêng trong vtslietsi. Giữ quan sát số nhà ở trên.
  if ([
    '107.085823,10.333838,Sea House Hotels and Apartments',
    '107.085938,10.334296,Sea House Apartment',
    '107.086075,10.33441,Villa Amy VŨNg TÀU',
    '107.090759,10.346531,Cơm Niêu Rau Tập Tàng',
    '107.090858,10.346531,Cơm Niêu Vũng Tàu',
  ].includes(`${p.lon},${p.lat},${p.name}`)) continue;
  const trade = tradeOf(p.name, p.cat); if (trade < 0 || trade === TRADES.office && p.conf < .6) { dropped['not a shop front']++; continue; }
  places.push({ name: p.name, trade, x, z, frontPhoto: p.frontPhoto, a: a || null, conf: p.conf, seen: p.seen, crowd: crowd.get(`${p.lon},${p.lat}`) });
}
// The same place twice: same number or close by, and the same name once spelling and words like "hotel" are set aside. The map's own entry wins, then the surer one.
places.sort((a, b) => b.conf - a.conf || (a.name < b.name ? -1 : 1));
const kept = [], keptGrid = new Map(), keptAt = new Map(), addr = p => p.a?.n && p.a.label ? `${p.a.st.key}#${p.a.label}` : null;
for (const p of places) {
  p.text = signName(p.name, [...streets.keys()]); if (!p.text) { dropped['not a shop front']++; continue; } p.key = addr(p);
  const twin = [...(p.key && keptAt.get(p.key) || []), ...around(keptGrid, p.x, p.z, 3).filter(q => !(p.key && q.key && p.key !== q.key && q.a.st === p.a.st) && Math.hypot(q.x - p.x, q.z - p.z) < 75)].find(q => (q.trade === p.trade || plain(q.text) === plain(p.text)) && sameName(q.text, p.text));
  if (twin) { dropped.double++; if (!twin.a?.n && p.a?.n) { twin.a = p.a; twin.key = p.key; put(keptAt, p.key, twin); } if (!hasMarks(twin.text) && hasMarks(p.text) || p.text.length < 24 && plain(p.text).startsWith(`${plain(twin.text)} `)) twin.text = p.text; continue; }      // "Grand" + "Grand Hotel"
  kept.push(p); put(keptGrid, key(p.x, p.z), p); if (p.key) put(keptAt, p.key, p);
}

// ---- hand out frontages
const narrow = s => s.b.area > 380 && s.w.len < 6 ? 12 : 0;     // no main entrance on a sliver of a large building
const house = (x, z) => around(houses, x, z, 2).find(b => inside(b.ring, x, z));
function assign(hidden = null) {                           // hidden: address keys whose mapped position must not be used
  const used = new Map(), room = s => used.get(s)?.length ?? 0, take = (s, it) => { put(used, s, it); it.slot = s; }, models = new Map();
  const items = new Map();                                 // one item per address: everything at number 12 goes to the same door
  const model = st => { if (!models.has(st)) models.set(st, fit(st, o => o.sure && hidden?.has(o.key))); return models.get(st); };
  const pins = new Map(); for (const n of numbers) if (!hidden?.has(n.key)) put(pins, n.key, n);
  const loose = [];
  for (const p of kept) { if (p.key && !p.a.mouth) { if (!items.has(p.key)) items.set(p.key, { key: p.key, a: p.a, list: [] }); items.get(p.key).list.push(p); } else loose.push(p); }
  for (const k of hidden ?? []) if (!items.has(k)) { const n = numbers.find(o => o.key === k); items.set(k, { key: k, a: { st: n.st, n: n.n, label: n.label }, list: [] }); }
  for (const [k, l] of pins) if (!items.has(k)) items.set(k, { key: k, a: { st: l[0].st, n: l[0].n, label: l[0].label }, list: [] });
  const lanes = new Map(), nearest = (x, z, cost, far) => { let best = far, got = null; for (const s of around(slotGrid, x, z, 2)) { const c = Math.hypot(s.x - x, s.z - z) + cost(s); if (c < best) { best = c; got = s; } } return got; };
  for (const it of items.values()) {
    // A frontage located on a street photo takes precedence over interpolated numbers.
    const { st, n } = it.a, pin = it.list.find(p => p.frontPhoto) ?? pins.get(it.key)?.[0];
    if (pin) {                                             // the map shows this very number
      const b = house(pin.x, pin.z), s = nearest(pin.x, pin.z, q => narrow(q) + (q.st === st ? 0 : 25) + (b ? q.b === b ? -20 : 15 : 0) + room(q) * 6, 45); it.q = 0; if (s) { take(s, it); continue; }
    }
    const m = model(st), r = locate(m, n), pts = it.list.filter(p => !p.osm || !hidden?.has(it.key)).map(p => ({ ...st.line.near(p.x, p.z), w: p.osm ? 6 : p.conf / Math.sqrt(p.crowd) })).filter(q => Math.abs(q.d) < 60);
    it.s = r.s; it.side = r.side; it.scale = 1; if (m.O.length < 2 && !pts.length) continue;
    for (const q of pts) { const k = Math.min(q.w, 1) * .5; if (Math.abs(q.s - it.s) < 45) it.s += (q.s - it.s) * k; else if (r.near > 12) it.s = q.s; }
    it.q = 1; it.hotel = it.list.some(p => p.trade === TRADES.hotel); put(lanes, `${st.key}|${r.side}`, it);
  }
  for (const [k, l] of lanes) {                            // numbers keep their order along the street, each at its own door: cheapest such arrangement
    const st = l[0].a.st, side = l[0].side, dir = model(st).dir, S = (byStreet.get(st.key) ?? []).filter(s => s.side === side && !room(s)).sort((a, b) => (a.s - b.s) * dir), I = l.sort((a, b) => a.a.n - b.a.n), M = S.length, SKIP = 70;
    const cost = (it, s) => Math.abs(it.s - s.s) + (s.front ? 0 : 6) + (it.hotel && s.b.h < 8 ? 10 : 0) + narrow(s) + s.road * .4;
    const D = [new Float64Array(M + 1)], how = []; I.forEach((it, i) => { const row = new Float64Array(M + 1), h = new Uint8Array(M + 1); row[0] = D[i][0] + SKIP; for (let j = 1; j <= M; j++) { const c = [row[j - 1], D[i][j - 1] + Math.min(cost(it, S[j - 1]), 1e6), D[i][j] + SKIP]; h[j] = c[1] <= c[0] && c[1] <= c[2] ? 1 : c[0] <= c[2] ? 0 : 2; row[j] = c[h[j]]; } h[0] = 2; D.push(row); how.push(h); });
    for (let i = I.length - 1, j = M; i >= 0;) { const h = how[i][j]; if (h === 1) { take(S[j - 1], I[i]); i--; j--; } else if (h === 0) j--; else i--; }
    for (const it of I) if (!it.slot) { const p = st.line.at(it.s), x = p.x - p.dz * side * 8, z = p.z + p.dx * side * 8, s = nearest(x, z, q => (q.st === st ? q.side === side ? 0 : 20 : 30) + room(q) * 12, 60); if (s) take(s, it); }
  }
  // a number that leads nowhere (a house far back from its street): the mapped point is better than nothing
  for (const it of items.values()) if (!it.slot && it.list.length) { const p = it.list.find(p => !(p.osm && hidden?.has(it.key))), s = p && nearest(p.x, p.z, q => narrow(q) + room(q) * 12, 60); it.q = 2; if (s) take(s, it); }
  // no usable number: the point itself. Houses in unnamed alleys must not land on the main street.
  const alone = loose.sort((a, b) => b.conf - a.conf).map(p => ({ key: null, a: p.a, list: [p], q: 2 }));
  for (const it of alone) { const p = it.list[0], b = house(p.x, p.z), s = nearest(p.x, p.z, q => narrow(q) + (b && q.b === b ? -8 : 0) + (it.a?.mouth && q.st === it.a.st ? 12 : 0) + (it.a?.st && !it.a.mouth && q.st !== it.a.st ? 10 : 0) + (q.front ? 0 : 3) + room(q) * 12, p.osm ? 40 : 30); if (s) take(s, it); }
  return { items: [...items.values()], alone, used, model };
}

const Q = (l, q) => l.length ? +l.slice().sort((a, b) => a - b)[Math.floor((l.length - 1) * q)].toFixed(1) : null;
if (process.argv.includes('--test')) {
  const keys = [...new Set(numbers.filter(n => !n.alley && inCity(n.x, n.z)).map(n => n.key))].sort(), pts = new Set(OVER.map(p => p.addr && parseAddress(p.addr, streets)).filter(a => a?.n).map(a => `${a.st.key}#${a.label}`)), res = [];
  for (let f = 0; f < 5; f++) { const hidden = new Set(keys.filter((_, i) => i % 5 === f)), { items } = assign(hidden);
    for (const it of items) if (hidden.has(it.key)) { const T = numbers.filter(n => n.key === it.key), t = T[0], b = house(t.x, t.z), s = it.slot; res.push(s ? { d: Math.min(...T.map(t => Math.hypot(s.x - t.x, s.z - t.z))), along: Math.min(...T.map(t => Math.abs(s.st === t.st ? s.s - t.s : 999))), hit: b ? s.b === b : null, pt: pts.has(it.key) } : { d: Infinity, lost: true }); }
    for (const p of kept) delete p.slot; }
  const show = (t, l) => { const o = l.filter(r => !r.lost); console.log(t.padEnd(34), 'n', l.length, 'unplaced', l.length - o.length, '| metres to the mapped spot: median', Q(o.map(r => r.d), .5), 'p75', Q(o.map(r => r.d), .75), 'p90', Q(o.map(r => r.d), .9), '| along the street only', Q(o.map(r => r.along), .5), '| within 15 m', `${Math.round(o.filter(r => r.d <= 15).length / l.length * 100)}%`, 'within 30 m', `${Math.round(o.filter(r => r.d <= 30).length / l.length * 100)}%`, '| right building', `${o.filter(r => r.hit).length}/${o.filter(r => r.hit !== null).length}`); };
  show('hidden house numbers, all', res); show('  address also in Overture', res.filter(r => r.pt)); show('  address nowhere else', res.filter(r => !r.pt));
}

const { items, alone, used, model } = assign(), tally = [0, 0, 0], out = [], list = [...items, ...alone].filter(i => i.slot);
let crowded = 0; const next = s => { let best = null, d = 1e9; if (s.b.area > 250 && s.b.units === 1) for (const o of around(slotGrid, s.x, s.z, 2)) { const e = Math.hypot(o.x - s.x, o.z - s.z); if (o.b === s.b && !used.has(o) && o.road < 22 && e < d) { d = e; best = o; } } return best; };
for (const [s, its] of [...used]) {                             // at most two signs on one frontage: different trades, surest first
  const all = its.flatMap(it => it.list.map(p => ({ p, q: it.q }))).sort((a, b) => (b.p.trade !== TRADES.office) - (a.p.trade !== TRADES.office) || (b.p.trade === TRADES.hotel && s.b.h > 12) - (a.p.trade === TRADES.hotel && s.b.h > 12) || a.q - b.q || b.p.conf - a.p.conf), show = [];
  for (const o of all) if (show.length < 2 && !show.some(v => v.p.trade === o.p.trade) && !(show.length && (o.p.trade === TRADES.office || o.p.trade >= TRADES.school))) show.push(o); else { const t = o.p.conf > .6 && next(s); if (t) { used.set(t, []); out.push([t, o.p.trade, o.q, o.p.text]); tally[o.q]++; } else crowded++; }      // one large building, many tenants: along its walls
  for (const { p, q } of show) { out.push([s, p.trade, q, p.text]); tally[q]++; }
}
// ---- house numbers: known ones, and those that must lie between two known ones on the same side
const plates = new Map(), known = new Set(); for (const it of items) if (it.slot && it.a.label && !plates.has(it.slot)) { plates.set(it.slot, it.a.label); if (it.q === 0) known.add(it.slot); }
let between = 0;
for (const [k, S] of byStreet) { const m = streets.get(k), M = model(m); if (M.O.length < 3) continue; for (const side of [-1, 1]) {
  const L = S.filter(s => s.side === side && (s.front || plates.has(s)) && s.road < 14).sort((a, b) => (a.s - b.s) * M.dir), val = s => { const v = parseInt(plates.get(s)); return Number.isNaN(v) || plates.get(s).includes('/') ? null : v; };
  let a = -1; for (let i = 0; i < L.length; i++) { const v = val(L[i]); if (v === null) continue; const va = a < 0 ? null : val(L[a]); if (va !== null && v > va && (v - va) % 2 === 0) { const gap = i - a, step = (v - va) / 2 / gap; if (Math.abs(L[i].s - L[a].s) < 150) { let last = va; for (let j = 1; j < gap; j++) { const n = va + 2 * Math.round(step * j); if (n > last && n < v && !plates.has(L[a + j])) { plates.set(L[a + j], `${n}`); between++; last = n; } } } } if (va === null || v > va) a = i; }
} }
const real = w => w?.name && streets.get(streetKey(w.name))?.name, names = [...new Set(wayOf.map(real).filter(Boolean))], idx = new Map(names.map((n, i) => [n, i]));
const about = 'Overture Maps places (CDLA-Permissive-2.0), OpenStreetMap (ODbL). See scripts/match_places.mjs', frac = s => +((s.u + .5) / s.w.slots).toFixed(3), houseOf = new Map();
const entry = s => { const k = `${Math.round(s.b.cx * 10)},${Math.round(s.b.cz * 10)}`; if (!houseOf.has(k)) houseOf.set(k, { b: s.b }); return houseOf.get(k); };
for (const [s, trade, q, text] of out) (entry(s).p ??= []).push([s.i, frac(s), trade, q, text]);      // [wall as numbered by facadePlan.js, where along it 0..1, trade, 0 number on the map | 1 number interpolated | 2 position only, name]
for (const [s, t] of plates) (entry(s).n ??= []).push([s.i, frac(s), t]);
const sheet = l => Object.fromEntries(l.sort((a, b) => a[1].b.id - b[1].b.id).map(([k, { p, n }]) => [k, { p, n }])), write = (f, o) => fs.writeFileSync(at(`public/data/${f}`), JSON.stringify(o)), road = { streets: names, roads: wayOf.map(w => idx.get(real(w)) ?? -1) };
if (tiled) {
  const T = city.tile, by = new Map(Object.keys(city.tiles).map(k => [k, []])), where = new Map(); for (const k of by.keys()) for (const [, , r] of J(`public/data/t/${k}.json`).buildings) where.set(r.join(), k);
  for (const e of houseOf) by.get(where.get(e[1].b.ring.join())).push(e);
  fs.mkdirSync(at('public/data/p/'), { recursive: true }); for (const [k, l] of by) write(`p/${k}.json`, { houses: sheet(l) }); write('p/streets.json', { about, ...road });
} else write('places.json', { about, houses: sheet([...houseOf]), ...road });
const none = [...items, ...alone].filter(i => !i.slot).reduce((a, i) => a + i.list.length, 0);
console.log('sources', OVER.length, 'Overture', OSM.length, 'OSM | dropped', JSON.stringify(dropped), '| kept', kept.length);
console.log('on a wall:', out.length, '= number on the map', tally[0], '+ number interpolated', tally[1], '+ position only', tally[2], '| same door, no room for a sign', crowded, '| no wall near', none);
console.log('house numbers', plates.size, '= on the map', known.size, '+ from an address, placed by interpolation', plates.size - known.size - between, '+ filled in between', between, '| frontages', slots.length, '| streets', names.length);
