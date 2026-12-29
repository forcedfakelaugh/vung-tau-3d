// Gives houses what street photos show of their fronts (data/raw/fronts.json.gz, made by scripts/fronts.py). A frontage is found by its place and the way it faces, never by a number.
//   node scripts/fronts_apply.mjs heights   before match_places.mjs: the h of a house in t/i_j.json and far.bin follows its storeys
//   node scripts/fronts_apply.mjs looks     after match_places.mjs: colours -> `paints` in world.json, `f` of a house in p/i_j.json: [paint + 1, look, ...] per frontage (readLook in src/facadePlan.js)
// All steps in order: scripts/rebuild.sh. The first one puts back what an earlier `heights` or `looks` changed.
import fs from 'node:fs'; import zlib from 'node:zlib';
import { makePlan, PALETTE, SHED, GLASS } from '../src/facadePlan.js';
import { makeHeight } from '../src/height.js';
import { hasHotel, houseKey } from '../src/places.js';
import { tradeOf, sameName } from './place_names.mjs';
import { matchFronts } from './match_fronts.mjs';
import { openYards, clearPavement, clearRoads, dropLoose, isShop } from './open_yards.mjs';
import { project, plain } from './streets_model.mjs';

const at = f => new URL(`../${f}`, import.meta.url), J = f => JSON.parse(fs.readFileSync(at(f))), city = J('public/data/world.json'), G = city.grid, step = process.argv[2];
const land = makeHeight(G, Float32Array.from(new Int16Array(new Uint8Array(fs.readFileSync(at('public/data/height.bin'))).buffer), v => v * G.scale));
const keys = Object.keys(city.far), tiles = keys.map(k => J(`public/data/t/${k}.json`)), rows = tiles.flatMap(t => t.buildings), P = keys.map(k => fs.existsSync(at(`public/data/p/${k}.json`)) ? J(`public/data/p/${k}.json`) : null), houses = Object.assign({}, ...P.map(p => p?.houses ?? {}));
const planOf = () => makePlan(rows, land, city.roads, null, rows.length, b => hasHotel({ houses }, houseKey(b))), F = JSON.parse(zlib.gunzipSync(fs.readFileSync(at('data/raw/fronts.json.gz')))).fronts;
// Append in confidence order. A hand observation replaces the whole automatic
// reading at its door, including any wrong guesses for invisible attributes.
const dir = 'data/raw/fronts_hand/', hand = fs.existsSync(at(dir)) ? fs.readdirSync(at(dir))
  .filter(f => f.endsWith('.json')).sort().flatMap(f => J(dir + f).map(o => ({ ...o, street: plain(f.slice(0, -5)) }))).sort((a, b) => a.sure - b.sure) : [];
const records = new Map();
for (const o of hand) {
  const g = [null, 'house', 'shutter', 'open', 'lattice', 'glazed', 'fence'].indexOf(o.ground ?? null);
  records.set(o, [o.lon, o.lat, o.face, o.storeys, Math.max(0, g), o.balcony == null ? 0 : o.balcony ? 2 : 1,
    o.paint, -1, -1, [o.sure || .1], o.photo, o.date, true, o]);
}
let plan = planOf(); const cell = (x, z) => `${Math.floor(x / 6)},${Math.floor(z / 6)}`;
const lots = new Map(), found = new Map(); plan.forEach((b, i) => { const w = b.walls[b.front]; if (w.road < 99) for (let u = 0; u < b.units; u++) { const t = (u + .5) / b.units, x = w.a[0] + (w.e[0] - w.a[0]) * t, z = w.a[1] + (w.e[1] - w.a[1]) * t, k = cell(x, z); (lots.get(k) ?? lots.set(k, []).get(k)).push([x, z, w, i, u]); } });
function nearest(r, target) {
  const [x, z] = project(r[0], r[1]), a = r[2] / 180 * Math.PI; let best = r[13] ? Math.min(4, Math.max(1.6, r[13].width / 2)) : 1.6, hit = null;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const l of lots.get(cell(x + i * 6, z + j * 6)) ?? []) { const d = Math.hypot(l[0] - x, l[1] - z); if (d < best && l[2].nx * Math.cos(a) + l[2].nz * Math.sin(a) > .9) { best = d; hit = l; } }
  if (hit) (target.get(hit[3]) ?? target.set(hit[3], []).get(hit[3]))[hit[4]] = r;
}
for (const r of F) nearest(r, found);
// Direct hits anchor the street alignment. Only these change building
// heights, which affect party walls and the placement of nearby addresses.
const direct = new Map();
for (const r of records.values()) nearest(r, direct);
const anchors = new Map();
for (const [i, l] of direct) for (const r of l) if (r) anchors.set(r[13], plan[i]);
const matches = step === 'heights' || !hand.length ? new Map()
  : matchFronts(plan, hand, J('data/raw/osm.json').elements, anchors);
if (step === 'heights') {
  for (const [i, l] of direct) found.set(i, Object.assign(found.get(i) ?? [], l));
} else {
  for (const [i, { wall, units }] of matches) {
    const keep = plan[i].front === wall && plan[i].units === units.length;
    found.set(i, Array.from(units, (o, u) => o ? records.get(o) : keep ? found.get(i)?.[u] : undefined));
  }
}
const sides = [...matches.values()].flatMap(m => m.extra ?? []);
const observed = [...found.values(), ...sides.map(m => m.units.map(o => records.get(o)))].flat().filter(r => r?.[13]);
console.log(Object.fromEntries([...new Set(hand.map(o => o.street))].map(k => [k, observed.filter(r => r[13].street === k).length])));
if (step !== 'heights') for (const k of new Set(hand.map(o => o.street))) // the file name must be the street's name on the map
  if (!observed.some(r => r[13].street === k)) throw new Error(`fronts_hand: no front of "${k}" found a house. Is the file named after the street?`);
if (step !== 'heights') {                                     // for scripts/check/data.mjs, and for people: these readings found no house
  const on = new Set(observed.map(r => r[13]));
  fs.writeFileSync(at('data/raw/fronts_unplaced.json'), '[\n' + hand.filter(o => !on.has(o)).map(o => JSON.stringify([o.street, o.lon, o.lat])).sort().join(',\n') + '\n]\n');
}
console.log(observed.length, 'of', hand.length, step === 'heights' ? 'direct height anchors' : 'hand fronts matched');
console.log(F.length + hand.length, 'fronts,', [...found.values()].reduce((s, l) => s + l.filter(Boolean).length, 0) + sides.reduce((s, m) => s + m.units.filter(Boolean).length, 0), 'found on', found.size, 'houses');
if (step === 'heights') {
  const want = new Map(), was = rows.map(r => r[0]);
  // One roof over all frontages. Use only hand counts where available,
  // taking the higher count when exactly half of the weight is on each side.
  for (const [i, l] of found) {
    const exact = l.some(r => r?.[13] && r[3]);
    const s = l.filter(r => r?.[3] && (!exact || r[13])).sort((a, b) => a[3] - b[3]);
    if (!s.length || s.length < plan[i].units / 4 && !s.some(r => r[12])) continue;
    const half = s.reduce((t, r) => t + r[9][0], 0) / 2;
    let t = 0;
    for (const r of s) {
      t += r[9][0];
      if (exact ? t > half : t >= half) { want.set(i, r[3]); break; }
    }
  }
  // Small footprints behind the coast road with no satellite sample or
  // Overture storey count. Use the local low-rise estimate only as fallback.
  const guesses = new Set(J('data/raw/coast_heights.json').ids);
  const ids = JSON.parse(zlib.gunzipSync(fs.readFileSync(at('data/raw/building_ids.json.gz'))));
  let start = 0;
  keys.forEach((key, t) => {
    tiles[t].buildings.forEach((b, n) => {
      const i = start + n;
      if (guesses.has(ids[key]?.[n]) && !want.has(i) && !hasHotel({ houses }, houseKey(b)) &&
          (b[0] === 13.8 || b[0] === 17.1)) b[0] = plan[i].area < 35 ? 4.1 : 7.3;
    });
    start += tiles[t].buildings.length;
  });
  // A height change can change the guessed subdivision. The looks step
  // aligns the doors afresh and persists their actual count independently.
  for (const extra of [.9, .15, 1.6, .5]) {
    for (const [i, n] of want) if (plan[i].n !== n) {
      const type = plan[i].type;
      if (type === SHED && n > 1) rows[i][3] = n;
      rows[i][0] = Math.round((n * (type === GLASS ? 3.6 : 3.35) + extra + (n === 1 ? .1 : 0)) * 10) / 10;
    }
    plan = planOf();
  }
  let left = 0;
  for (const [i, n] of want) if (plan[i].n !== n) { left++; rows[i][0] = was[i]; rows[i].length = 3; }
  const far = fs.readFileSync(at('public/data/far.bin')), N = rows.length, H = new Uint16Array(far.buffer, far.byteOffset + N * 8, N), first = []; let q = 0; for (const t of tiles) { first.push(q); q += t.buildings.length; }
  let changed = 0; keys.forEach((k, t) => { const from = city.far[k][0]; let any = false; tiles[t].buildings.forEach((r, i) => { const d = r[0] - was[first[t] + i]; if (Math.abs(d) > .01 || r[3]) { any = true; changed++; H[from + i] = Math.max(20, H[from + i] + Math.round(d * 10)); } }); if (any) fs.writeFileSync(at(`public/data/t/${k}.json`), JSON.stringify(tiles[t])); });
  fs.writeFileSync(at('public/data/far.bin'), far); console.log('storeys seen on', want.size, 'houses:', changed, 'heights changed,', left, 'could not be');
} else {
  const lab = c => { const [r, g, b] = [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2), f = v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116, x = f((.4124 * r + .3576 * g + .1805 * b) / .9505), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, seen = new Map(); for (const r of F) if (!r[13] && r[6]) seen.set(r[6], (seen.get(r[6]) ?? 0) + 1);
  const all = [...seen.keys()].sort((a, b) => seen.get(b) - seen.get(a) || (a < b ? -1 : 1)).map(c => [c, lab(c)]), paints = []; for (let far = 7; !paints.length || paints.length > 200; far += .5) { paints.length = 0; for (const c of all) if (!paints.some(p => d2(p[1], c[1]) < far * far)) paints.push([...c]); }
  for (let k = 0; k < 8; k++) { const sum = paints.map(() => [0, 0, 0, 0]); for (const c of all) { let m = 0; paints.forEach((p, i) => { if (d2(p[1], c[1]) < d2(paints[m][1], c[1])) m = i; }); const n = seen.get(c[0]); c[1].forEach((v, i) => { sum[m][i] += v * n; }); sum[m][3] += n; } paints.forEach((p, m) => { const n = sum[m][3]; if (!n) return; const c = sum[m].slice(0, 3).map(v => v / n); p[1] = c; }); }
  for (const p of paints) { let b = all[0]; for (const c of all) if (d2(c[1], p[1]) < d2(b[1], p[1])) b = c; p[0] = b[0]; p[1] = b[1]; }      // no paint further from what was seen than the eye would notice on a wall
  const near = c => { const l = lab(c); let k = 0; paints.forEach((p, i) => { if (d2(p[1], l) < d2(paints[k][1], l)) k = i; }); return k + 1; };
  // Keep the original wall palette stable. Detail colours can use higher
  // indices because only walls go into far.bin (one byte per house).
  const palette = paints.map(p => p[0]);
  function color(c, wall = false) {
    if (!c) return 0;
    const i = palette.indexOf(c);
    if (i >= 0 && (!wall || i < 256 - PALETTE.length)) return i + 1;
    return wall && palette.length >= 256 - PALETTE.length ? near(c) : palette.push(c);
  }
  // Extra signs may displace a mapped tenant only on surveyed houses.
  const surveyed = new Set([...matches.values()].map(m => houseKey(m.b)));
  const names = new Map(), block = (x, z) => Math.floor(x / 90) * 10000 + Math.floor(z / 90);
  const name = t => plain(t).replace(/^(dong ho |nha thuoc |nha khoa |quan |cua hang |khach san |tiem |ngan hang |cong ty |shop |fpt )+/, '').replace(/[^a-z0-9]/g, '');
  function duplicate(text, x, z, mapped = false, anchorsOnly = false) {
    const label = ' ' + plain(text) + ' ';
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const nearby = names.get(block(x, z) + i * 10000 + j);
      if (nearby?.some(([a, b, t, anchor]) => (!anchorsOnly || anchor) && Math.hypot(x - a, z - b) < 90 && (name(text) === name(t) || sameName(text, t)
        || mapped && name(t).length >= 3 && label.includes(' ' + plain(t) + ' ')))) return true;
    }
    return false;
  }
  for (const r of observed.sort((a, b) => b[9][0] - a[9][0])) {
    const o = r[13], t = o.sign?.text, pos = project(o.lon, o.lat);
    color(o.paint, true);
    if (!t) continue;
    if (duplicate(t, ...pos)) { o.sign = null; continue; }
    const k = block(...pos);
    if (!names.has(k)) names.set(k, []);
    names.get(k).push([...pos, t, anchors.has(o)]);
  }
  // Do this across tile boundaries, before the runtime can move a tenant
  // to an adjacent door. Remove a conflicting label even if its name differs.
  for (const [key, h] of Object.entries(houses)) {
    delete h.f; delete h.w; delete h.sides;
    if (!h.p) continue;
    const [x, z] = key.split(',').map(v => Number(v) / 10);
    h.p = h.p.filter(p => !duplicate(p[4], x, z, true, !surveyed.has(key)));
    if (!h.p.length) delete h.p;
  }
  function encode(r) {
    if (!r) return [0, 0];
    const o = r[13];
    if (!o) return [r[6] ? near(r[6]) : 0, r[4] + r[5] * 6 + (r[7] + 1) * 72 + (r[8] + 1) * 2880];
    const roof = [null, 'flat', 'gable', 'hip', 'metal', 'terrace'].indexOf(o.roof ?? null);
    const v = [r[4] + 7 * r[5] + 21 * Math.max(0, roof), color(o.trim), color(o.awning?.color)];
    const s = o.sign;
    if (s?.text) {
      const where = ['over door', 'full width', 'roof', 'vertical'].indexOf(s.where);
      const trade = tradeOf(s.text, 'unknown');
      v.push(color(s.bg), color(s.fg), (s.where === 'valance' ? 64 : Math.max(0, where)) + 4 * (trade >= 0 && trade < 12 ? trade : 9), s.text);
    }
    // An unreadable panel needs only the background slot, without lettering.
    if (!s?.text && o.panel) v.push(color(o.panel));
    while (v.length > 1 && !v.at(-1)) v.pop();
    return [color(o.paint, true), v];
  }
  const by = new Map(); let q = 0; keys.forEach((k, t) => { P[t] ??= { houses: {} }; tiles[t].buildings.forEach((_, i) => by.set(q + i, P[t].houses)); q += tiles[t].buildings.length; });
  let bytes = 0;
  for (const [i, l] of found) {
    const b = plan[i], match = matches.get(i), front = match?.wall ?? b.front, count = match?.units.length ?? b.units;
    const f = Array.from({ length: count }, (_, u) => encode(l[u])).flat();
    if (!f.some(Boolean)) continue;
    const h = by.get(i)[houseKey(b)] ??= {};
    h.f = f;
    if (match) h.w = front;
    for (const m of match?.extra ?? []) {
      (h.sides ??= {})[m.wall] = Array.from(m.units, o => encode(records.get(o))).flat();
    }
    if (h.p) {        // bare: the photo shows this door without a board of its own, so the map's tenant is not hung there
      h.p = h.p.filter(([wall, t]) => {
        const side = match?.extra?.find(m => m.wall === wall)?.units;
        const o = side ? side[Math.min(side.length - 1, Math.floor(t * side.length))]
          : wall === front && l[Math.min(count - 1, Math.floor(t * count))]?.[13];
        return !o || !o.sign && !o.bare && !['house', 'fence', 'lattice'].includes(o.ground);
      });
      if (!h.p.length) delete h.p;
    }
    bytes += Buffer.byteLength(JSON.stringify([f, h.sides])) + 5;
  }
  const strips = [];
  for (const { b, wall, units } of [...matches.values(), ...sides]) {
    const w = b.walls[wall], L = Math.hypot(w.e[0] - w.a[0], w.e[1] - w.a[1]), u = [(w.e[0] - w.a[0]) / L, (w.e[1] - w.a[1]) / L], len = L / units.length;
    units.forEach((o, k) => { if (o && isShop(o)) strips.push({ a: [w.a[0] + u[0] * len * k, w.a[1] + u[1] * len * k], u, n: [w.nx, w.nz], len, deep: Math.min(14, Math.max(3, w.road)) }); });
  }
  const { touched, gone } = openYards(tiles, strips);
  const named = J('public/data/p/streets.json'), pavement = clearPavement(tiles, city.roads.filter((r, i) => named.streets[named.roads[i]] === 'Bình Giã').map(r => r[2]), 8.6);
  const road = clearRoads(tiles, city.roads, .6);
  const loose = dropLoose(tiles, 1.2);
  for (const i of [...pavement.touched, ...road.touched, ...loose.touched]) touched.add(i);
  for (const i of touched) fs.writeFileSync(at(`public/data/t/${keys[i]}.json`), JSON.stringify(tiles[i]));
  console.log(gone, 'guessed yard walls opened before', strips.length, 'shops,', road.gone, 'taken off the roads,', loose.gone, 'that touched no house');
  keys.forEach((k, t) => { if (fs.existsSync(at(`public/data/p/${k}.json`)) || Object.keys(P[t].houses).length) fs.writeFileSync(at(`public/data/p/${k}.json`), JSON.stringify(P[t])); });
  city.paints = palette; fs.writeFileSync(at('public/data/world.json'), JSON.stringify(city)); console.log(palette.length, 'paints,', bytes, 'bytes in p/');
}
