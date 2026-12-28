// Is the data of the page whole? node scripts/check/data.mjs
// Every front read by hand is on the page or listed in data/raw/fronts_unplaced.json, no house stands twice, the packed files equal the plain ones, lists and files belong together.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { makePlan, readLook, setPaints } from '../../src/facadePlan.js';
import { makeHeight } from '../../src/height.js';
import { houseKey } from '../../src/places.js';
import { inside } from '../../src/collide.js';
import { project } from '../streets_model.mjs';
import { alone } from './report.mjs';

const root = new URL('../../', import.meta.url), at = f => new URL(f, root), J = f => JSON.parse(fs.readFileSync(at(f)));
// Double in the source map: an outline and its towers. To be merged in prepare.py; until then they are not news. Corner of the house, metres.
const KNOWN = [[663.1, -1726.7], [4783.1, -4254.1]];

export async function data() {
  const bad = [], city = J('public/data/world.json'), G = city.grid, keys = Object.keys(city.tiles), tiles = keys.map(k => J(`public/data/t/${k}.json`)), rows = tiles.flatMap(t => t.buildings), raw = {};
  for (const f of ['height', 'far']) { raw[f] = fs.readFileSync(at(`public/data/${f}.bin`)); if (!zlib.gunzipSync(fs.readFileSync(at(`public/data/${f}.binz`))).equals(raw[f])) bad.push(`${f}.binz không khớp ${f}.bin: chạy node scripts/pack.mjs`); }
  if (raw.far.length !== rows.length * 15) bad.push(`far.bin có ${raw.far.length / 15} nhà, các ô có ${rows.length}`);
  keys.forEach((k, i) => { const n = tiles[i].buildings.length; if (city.tiles[k][0] !== n || n && city.far[k]?.[1] !== n) bad.push(`ô ${k}: world.json ghi ${city.tiles[k][0]} nhà, tệp có ${n}`); });

  // fronts read by hand, as the page would draw them
  const files = fs.readdirSync(at('public/data/p')).filter(f => f !== 'streets.json'), houses = Object.assign({}, ...files.map(f => J(`public/data/p/${f}`).houses)), land = makeHeight(G, Float32Array.from(new Int16Array(new Uint8Array(raw.height).buffer), v => v * G.scale));
  setPaints(city.paints); const plan = makePlan(rows, land, city.roads, null, rows.length, null, b => houses[houseKey(b)]), known = new Set(plan.map(houseKey)), doors = [];
  const lost = Object.keys(houses).filter(k => !known.has(k)); if (lost.length) bad.push(`${lost.length} mục trong p/ không thuộc nhà nào, ví dụ ${lost[0]}`);
  for (const b of plan) for (const [i, w] of b.walls.entries()) {
    if (!w.looks) continue;
    const record = houses[houseKey(b)], f = i === b.front ? record.f : record.sides[i];
    for (let u = 0; f && u < w.units; u++) if (Array.isArray(f[u * 2 + 1])) { const t = (u + .5) / w.units; doors.push({ x: w.a[0] + (w.e[0] - w.a[0]) * t, z: w.a[1] + (w.e[1] - w.a[1]) * t, paint: city.paints[f[u * 2] - 1], bits: f[u * 2 + 1][0], look: readLook(f[u * 2 + 1]) }); } }
  const dir = 'data/raw/fronts_hand/', hand = fs.readdirSync(at(dir)).filter(f => f.endsWith('.json')).flatMap(f => J(dir + f).map(o => ({ ...o, file: f }))), none = new Set(J('data/raw/fronts_unplaced.json').map(q => q.slice(1).join())), gone = []; let on = 0;
  const num = (l, v) => Math.max(0, l.indexOf(v ?? null)), code = o => num([null, 'house', 'shutter', 'open', 'lattice', 'glazed', 'fence'], o.ground) + 7 * (o.balcony == null ? 0 : o.balcony ? 2 : 1) + 21 * num([null, 'flat', 'gable', 'hip', 'metal', 'terrace'], o.roof);
  // A reading listed as unplaced comes last: it must not take the like door of a neighbour. Two readings of one corner share a position.
  const listed = o => +none.has(`${o.lon},${o.lat}`);
  // Wall colours are rounded to a short list. A name shown next door already is left out on purpose.
  const same = (o, { bits, paint, look: l }) => bits === code(o) && !o.paint === !paint && (o.trim ?? undefined) === l.trim && (o.awning?.color ?? undefined) === l.awning && (!l.board || l.board.text === o.sign?.text && (o.sign.bg ?? undefined) === l.board.bg);
  for (const o of [...hand].sort((a, b) => listed(a) - listed(b))) { const [x, z] = project(o.lon, o.lat); let best = 99, hit = -1; doors.forEach((d, i) => { const r = Math.hypot(d.x - x, d.z - z), l = r + (o.sign && !d.look.board ? 9.5 : 0); if (r < 9.5 && l < best && same(o, d)) { best = l; hit = i; } }); if (hit >= 0) { doors.splice(hit, 1); on++; } else if (!listed(o)) gone.push(o); }
  if (gone.length) bad.push(`${gone.length} mặt tiền đọc bằng mắt không có trên trang, ví dụ ${gone[0].file} ${gone[0].sign?.text ?? ''} ${gone[0].lon},${gone[0].lat}: chạy scripts/rebuild.sh`);
  if (doors.length) bad.push(`${doors.length} mặt tiền trên trang không còn trong ${dir}: chạy scripts/rebuild.sh`);

  // houses that are drawn: ordinary ones that no landmark replaces, the landmarks' own, the estate's. The site list needs vite (import.meta.glob).
  const vite = await createServer({ root: fileURLToPath(root), configFile: false, cacheDir: path.join(os.tmpdir(), 'vung-tau-3d-check'), appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, ws: false, watch: null } }); let sites, estate;
  try { sites = await vite.ssrLoadModule('/src/sites/index.js'); estate = await vite.ssrLoadModule('/src/khu5tang-plan.js'); } finally { await vite.close(); }
  const drawn = [...plan.filter(b => !sites.taken(b.ring) && !estate.replaced(b.ring)).map(b => ({ r: b.ring, of: '' })), ...estate.made.map(m => ({ r: m.row[2], of: 'khu5tang' })), ...sites.SITES.flatMap(s => s.houses.map(h => ({ r: h.ring, of: s.id })))], cells = new Map(), twice = new Map();
  for (const d of drawn) {
    const b = d.b = [1e9, 1e9, -1e9, -1e9]; d.r.forEach((v, i) => { b[i % 2] = Math.min(b[i % 2], v); b[2 + i % 2] = Math.max(b[2 + i % 2], v); });
    d.in = []; for (let u = .5; u < 7; u++) for (let v = .5; v < 7; v++) { const x = b[0] + (b[2] - b[0]) * u / 7, z = b[1] + (b[3] - b[1]) * v / 7; if (inside(d.r, x, z)) d.in.push([x, z]); }
    for (let x = Math.floor(b[0] / 40); x <= b[2] / 40; x++) for (let z = Math.floor(b[1] / 40); z <= b[3] / 40; z++) { const k = `${x},${z}`; (cells.get(k) ?? cells.set(k, []).get(k)).push(d); }
  }
  // Twice: each covers more than half of the other. Between two makers it is enough that one lies in the other. Parts of one landmark may do that.
  const covers = (o, d) => d.in.filter(q => inside(o.r, ...q)).length > d.in.length / 2;
  for (const d of drawn) for (const o of new Set(d.in.flatMap(([x, z]) => cells.get(`${Math.floor(x / 40)},${Math.floor(z / 40)}`)))) if (o !== d && covers(o, d) && (o.of !== d.of || !d.of && covers(d, o) && !KNOWN.some(([x, z]) => [d, o].some(h => Math.hypot(x - h.b[0], z - h.b[1]) < 1))) && !twice.get(o)?.has(d)) (twice.get(d) ?? twice.set(d, new Set()).get(d)).add(o);
  if (twice.size) { const [d, [o]] = [...twice][0]; bad.push(`${twice.size} nhà bị vẽ hai lần, ví dụ quanh ${d.b[0]},${d.b[1]} (${d.of || 'nhà thường'} và ${o.of || 'nhà thường'})`); if (process.env.VERBOSE) console.log([...twice].map(([d, l]) => [d.b, d.of, [...l].map(o => o.of)])); }
  return { bad, say: `${drawn.length} nhà, ${on}/${hand.length} mặt tiền đọc bằng mắt có trên trang, ${none.size} chưa tìm được nhà` };
}
await alone(import.meta.url, data);
