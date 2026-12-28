// Puts the boards of the big chains (data/raw/logos.json: read from street photos, in metres along the front) on the walls of the houses: src/brand-fronts.json. Run after fronts_apply.mjs looks.
import fs from 'node:fs';
import { makePlan } from '../src/facadePlan.js';
import { makeHeight } from '../src/height.js';
import { inside } from '../src/collide.js';
import { hasHotel, houseKey } from '../src/places.js';
import { project } from './streets_model.mjs';
const at = f => new URL(`../${f}`, import.meta.url);
// Brand colours for boards that a dull or shaded photo made darker than they are; a board of another hue keeps what was read.
const BRAND = { agribank: '#8f1d35', bidv: '#007a78', circlek: '#d3222f', longchau: '#1f4da0', pharmacity: '#1c2a8c', viettel: '#d4182f', mixue: '#d9162f', bhx: '#0b8a43', dmx: '#0d62b8', highlands: '#a51f2d', petrolimex: '#1259a8', ocb: '#0f8a43', acb: '#1a3f94', phuclong: '#0f7040', pnj: '#17407e', msb: '#d8342a' };
const NAME = { pizzahut: 'Pizza Hut', highlands: 'HIGHLANDS COFFEE', phuclong: 'PHÚC LONG', pizzacompany: 'The PIZZA COMPANY', hasaki: 'HASAKI', msb: 'MSB', pnj: 'PNJ', scb: 'SCB', ankhang: 'NHÀ THUỐC AN KHANG', baoviet: 'BẢO VIỆT', canifa: 'CANIFA', guardian: 'guardian', katinat: 'KATINAT', milano: 'MILANO COFFEE', thtrue: 'TH true mart', doji: 'DOJI', trungnguyen: 'TRUNG NGUYÊN' };
const V = await (await import('vite')).createServer({ root: at('.').pathname, server: { middlewareMode: true, watch: null, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } }), { takenBox } = await V.ssrLoadModule('/src/sites/index.js'); await V.close();
// Landmarks that have no board of their own for this chain: these signs hang where the photo shows them, `out` metres further before the wall.
const OVER = { 40: { signs: [0, 1] }, 88: { signs: [0] }, 148: { signs: [0, 1] }, 251: { signs: [1] } };
const SAY = { lining: 'lining', dongabank: 'donga', jt: 'jtexpress', kia: 'kia', bhx: 'bachhoaxanh', dmx: 'dienmayxanh', tgdd: 'thegioididong', highlands: 'highland', thtrue: 'thtrue' };
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), light = c => rgb(c).reduce((a, v, i) => a + v * [.3, .59, .11][i], 0);
const hue = c => { const [r, g, b] = rgb(c), m = Math.max(r, g, b), d = m - Math.min(r, g, b); return d < .12 ? null : (m === r ? (g - b) / d + 6 : m === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 % 360; };
const board = (bg, chain) => { const p = bg && BRAND[chain], a = p && hue(bg), b = p && hue(p); return p && a !== null && Math.abs((a - b + 540) % 360 - 180) < 28 ? p : bg; };
// The file for a sign: -w on a dark board, -c on a light one; a chain without a file keeps its name in letters.
function art(q) {
  const wide = (q.lx[1] - q.lx[0]) / (q.ly[1] - q.ly[0]), form = q.logo === 'petrolimex' && q.form === 'full' && wide < 2 ? 'stack' : q.form, w = q.bg ? light(q.bg) < .58 : light(q.fg ?? '#ffffff') > .5;
  const f = `${q.logo}-${form}-${w ? 'w' : 'c'}`; return fs.existsSync(at(`public/logo/${f}.webp`)) ? f : null;
}
// One sign of front e as a board of brandSigns.js; sq squeezes places along the front by k.
function hang(e, q, sq, far = 0, k = 1) {
  const pole = q.kind === 'pole' || q.kind === 'blade';      // a blade keeps its width; only its place along the front is squeezed
    const move = v => pole ? [v[0] * k, v[0] * k + v[1] - v[0]].map(r2) : sq(v), o = { k: q.kind, b: [...move(q.x), ...q.y], o: (q.out ?? .15) + far };
    if (q.bg) o.bg = board(q.bg, q.logo ?? e.chain); if (q.lit === false) o.lit = false; if (q.logo && q.lx) { const f = art(q), m = pole ? q.lx.map(v => r2(v + q.x[0] * (k - 1))) : sq(q.lx); o.a = [...m, ...q.ly]; if (f) o.l = f; else { const name = NAME[q.logo] ?? q.logo.toUpperCase(), wide = (q.lx[1] - q.lx[0]) / (q.ly[1] - q.ly[0]); o.t = !q.text || q.text.toUpperCase().includes(name.toUpperCase()) ? q.text ?? name : wide > 9 ? `${q.text} ${name}` : `${name}\n${q.text}`; o.fg = q.fg ?? '#ffffff'; if (!NAME[q.logo]) lost.push(`${q.logo}-${q.form}?`); }
      if (o.l?.startsWith('highlands-full-w') && pole) delete o.bg; }                                      // the emblem is a disc of its own
    if (q.text && !o.t) { o.t = q.text; o.fg = q.fg ?? '#ffffff'; } return o;
}
// FamilyMart's white board has a green band above and a blue one below, on the wall and on the blade.
const dress = o => { if (o.l !== 'familymart-full-c' || !o.bg) return [o]; const [x0, x1, y0, y1] = o.b, h = y1 - y0, side = o.k === 'blade', lo = r2(y0 + h * (side ? .3 : .12)), hi = r2(y1 - h * .35);
  return [{ ...o, b: [x0, x1, lo, hi], a: [o.a[0], o.a[1], r2(lo + (hi - lo) * .15), r2(hi - (hi - lo) * .15)] }, ...[[hi, y1, '#1fa04b'], [y0, lo, '#1573bd']].map(([a, b, bg]) => ({ k: o.k, b: [x0, x1, a, b], o: o.o, bg, ...(o.lit === false && { lit: false }) }))]; };
const r2 = v => Math.round(v * 100) / 100, lost = [];
const J = f => JSON.parse(fs.readFileSync(at(f))), city = J('public/data/world.json'), G = city.grid;
const land = makeHeight(G, Float32Array.from(new Int16Array(new Uint8Array(fs.readFileSync(at('public/data/height.bin'))).buffer), v => v * G.scale));
const keys = Object.keys(city.far), rows = keys.flatMap(k => J(`public/data/t/${k}.json`).buildings), houses = Object.assign({}, ...keys.map(k => fs.existsSync(at(`public/data/p/${k}.json`)) ? J(`public/data/p/${k}.json`).houses : {}));
const plan = makePlan(rows, land, city.roads, null, rows.length, b => hasHotel({ houses }, houseKey(b)), b => houses[houseKey(b)]?.f), out = [], own = [], high = [], cut = [];
for (const e of J('data/raw/logos.json')) {
  const [x, z] = project(e.front.lon, e.front.lat), a = e.front.face / 180 * Math.PI, W = e.front.width; let best = 6, hit = null;
  if ([1, 4].some(q => takenBox(x - Math.cos(a) * q, z - Math.sin(a) * q, .5, .5, 0))) {      // a landmark has its own boards
    const o = OVER[e.n]; if (!o) { own.push(e.n); continue; }
    const nx = Math.cos(a), nz = Math.sin(a); out.push([r2(x - nz * W / 2), r2(z + nx * W / 2), +nx.toFixed(4), +nz.toFixed(4), r2(W), o.signs.flatMap(i => dress(hang(e, e.signs[i], v => v, o.out))), '']); continue;
  }
  for (const b of plan) { if (Math.abs(b.cx - x) > 90 || Math.abs(b.cz - z) > 90) continue;
    for (const w of b.walls) { if (w.nx * Math.cos(a) + w.nz * Math.sin(a) < .8) continue; const s = Math.min(w.len, Math.max(0, (x - w.a[0]) * w.tx + (z - w.a[1]) * w.tz)), d = Math.hypot(w.a[0] + w.tx * s - x, w.a[1] + w.tz * s - z); if (d < best) { best = d; hit = { b, w, s }; } } }
  if (!hit) { lost.push(e.n); continue; }
  if (e.chain === 'pizzahut') for (const q of e.signs) if (q.lx && (q.lx[1] - q.lx[0]) / (q.ly[1] - q.ly[0]) > 1.8) q.form = 'word';      // the wide lettering of the older boards
  for (const q of e.signs) if (!q.bg && q.kind !== 'roof' && light(q.fg ?? '#ffffff') > .7 && light(e.front.paint) > .7) { if (light(e.front.trim) < .4 && !(q.logo && q.lx && art({ ...q, bg: '#ffffff' }))) q.bg = e.front.trim; else q.fg = '#333333'; }      // white letters do not show on a white wall
  // keep the front on its wall where it fits; a front wider than the wall is centred on it
  const { b, w } = hit; let s = w.len > W ? Math.min(w.len - W / 2, Math.max(W / 2, hit.s)) : w.len / 2; const dir = w.tx * w.nz - w.tz * w.nx > 0 ? 1 : -1, half = Math.min(W, w.len + .6) / 2;
  // a neighbour that stands in front of part of the wall would cut the board: use the free part
  const by = plan.filter(q => q !== b && Math.abs(q.cx - b.cx) < 60 && Math.abs(q.cz - b.cz) < 60).map(q => q.walls.flatMap(v => v.a)), free = v => ![.4, .9].some(d => by.some(r => inside(r, w.a[0] + w.tx * v + w.nx * d, w.a[1] + w.tz * v + w.nz * d)));
  let run = null, top = [s - half, s + half], len = 0; for (let v = s - half; v <= s + half + .01; v += .1) if (free(v)) { run ??= v; if (v - run > len) { len = v - run; top = [run, v]; } } else run = null;
  if (len > 1.5 && len < half * 2 - .4) { cut.push(`${e.n}:${r2(half * 2)}>${r2(len)}`); s = (top[0] + top[1]) / 2; } else len = half * 2;
  const cx = w.a[0] + w.tx * s, cz = w.a[1] + w.tz * s, k = Math.min(1, len / W);
  const X = cx - w.nz * W / 2 * k, Z = cz + w.nx * W / 2 * k, sq = v => [v[0] * k, v[1] * k].map(r2);
  out.push([r2(X), r2(Z), +w.nx.toFixed(4), +w.nz.toFixed(4), r2(W * k), e.signs.filter(q => q.kind === 'pole' || q.kind === 'roof' || q.y[0] < b.h + 1 || !high.push(e.n)).flatMap(q => dress(hang(e, q, sq, 0, k))), e.state === 'seen' ? SAY[e.chain] ?? e.chain : '']);
  if (dir < 0 && process.env.DEBUG) console.log('turned', e.n);
  if (process.env.DEBUG) console.log(e.n, e.chain, 'off', r2(best), 'wall', r2(w.len), 'front', W, 'house', r2(b.h), 'read', e.height);
}
fs.writeFileSync(at('src/brand-fronts.json'), `[\n${out.map(o => JSON.stringify(o)).join(',\n')}\n]\n`); console.log(out.length, 'chain fronts on their houses,', lost.length, 'without a house', lost.join(' '), 'on landmarks', own.join(' '), 'above a lower house', high.join(' '), 'narrowed by a neighbour', cut.join(' '));
