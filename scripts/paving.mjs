// Lays the pavements of data/raw/paving.json: world.json `paving` = the styles, 16 numbers each (ground.js `laid`), and a fifth entry for each road:
// right side + 32 x left side, one number, or one for every piece of its line. Run after crossings.mjs; running it twice changes nothing.
import fs from 'node:fs';
import { REAL } from '../src/streets-real.js'; import { LAID } from '../src/roads.js';
const D = new URL('../public/data/', import.meta.url), W = JSON.parse(fs.readFileSync(new URL('world.json', D))), N = JSON.parse(fs.readFileSync(new URL('p/streets.json', D))), P = JSON.parse(fs.readFileSync(new URL('../data/raw/paving.json', import.meta.url)));
const PATTERN = { 'caro 40x40': 1, 'caro 60x40': 2, 'gạch hoa văn 40x40': 3, 'con sâu': 4, 'ba dải': 5, 'tấm xám': 6, 'xi măng': 7 }, KERB = { concrete: 0, granite: 1, white: 2, cream: 3 }, WAY = { B: [0, -1], N: [0, 1], Đ: [1, 0], T: [-1, 0] };
const linear = h => [1, 3, 5].map(i => +((parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2).toFixed(3)), names = Object.keys(P.styles), id = s => { const i = names.indexOf(s) + 1; if (!i) throw new Error(`no style ${s}`); return i; };
if (names.length >= LAID) throw new Error('too many styles for ground.js');
W.paving = [new Array(16).fill(0), ...names.map(n => { const s = P.styles[n], k = [PATTERN[s.pattern], KERB[s.kerb]]; if (k.includes(undefined)) throw new Error(n); return [...linear(s.a), k[0], ...linear(s.b), k[1], ...linear(s.c), s.wide, ...s.strip ?? [0, 0], ...s.bed ?? [0, 0]]; })];
const tell = {}; let known = 0;
W.roads.forEach((r, i) => {
  const [cls, w, p, real] = r, name = N.streets[N.roads[i]]; r.length = Math.min(r.length, 4); if (w < 5 || !P.streets.some(s => s.street === name)) return;
  const half = REAL[real - 1]?.half ?? 0, codes = [];
  for (let k = 0; k + 3 < p.length; k += 2) {
    const x = (p[k] + p[k + 2]) / 2, z = (p[k + 1] + p[k + 3]) / 2, l = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]) || 1, ux = (p[k + 2] - p[k]) / l, uz = (p[k + 3] - p[k + 1]) / l;
    const on = e => {                                    // e: 1 the right side of the drawn line, -1 the left one, which is the median of a half
      const from = half && e < 0 ? P.medians : P.streets, s = from.find(s => s.street === name && (!s.box || x >= s.box[0] && x < s.box[1] && z >= s.box[2] && z < s.box[3]) && (!s.side || (WAY[s.side][0] * -uz + WAY[s.side][1] * ux) * e > .3)); if (!s) return 0;
      if (from === P.streets) { const t = tell[`${name}: ${s.style}`] ??= [0]; t[0] += l; known += l; } return id(s.style);
    };
    codes.push(on(1) + 32 * on(-1));
  }
  if (!codes.some(Boolean)) return; if (r.length < 4) r[3] = 0; r[4] = codes.every(c => c === codes[0]) ? codes[0] : codes;
});
const { paving, far, ...rest } = W; fs.writeFileSync(new URL('world.json', D), JSON.stringify({ ...rest, far, paving }));   // prepared.mjs makes `far` anew: keep the order
 console.log('paving, metres of pavement', Math.round(known), Object.fromEntries(Object.entries(tell).map(([k, v]) => [k, Math.round(v[0])])));
