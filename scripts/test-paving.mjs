// The pavements of data/raw/paving.json lie on the right side of the right street: node --test scripts/test-paving.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { computeRoads } from '../src/roads.js';
const read = p => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url))), P = read('data/raw/paving.json'), W = read('public/data/world.json'), N = read('public/data/p/streets.json'), names = Object.keys(P.styles);
const at = (street, x, z, dx, dz) => {                   // style on the side (dx, dz) of the piece of road nearest to x, z
  let best = [1e9];
  W.roads.forEach((r, i) => { if (N.streets[N.roads[i]] !== street || r[1] < 5) return; const p = r[2];
    for (let k = 0; k + 3 < p.length; k += 2) { const ux = p[k + 2] - p[k], uz = p[k + 3] - p[k + 1], t = Math.min(Math.max(((x - p[k]) * ux + (z - p[k + 1]) * uz) / (ux * ux + uz * uz || 1), 0), 1), d = Math.hypot(p[k] + ux * t - x, p[k + 1] + uz * t - z);
      if (d < best[0]) { const c = Array.isArray(r[4]) ? r[4][k / 2] : r[4] ?? 0; best = [d, -uz * dx + ux * dz > 0 ? c & 31 : c >> 5]; } } });
  return names[best[1] - 1];
};
test('every style is numbered and every stretch names one', () => { assert.equal(W.paving.length, names.length + 1); assert.ok(W.paving.every(s => s.length === 16 && s.every(Number.isFinite))); for (const s of [...P.streets, ...P.medians]) assert.ok(P.styles[s.style], s.street); });
test('one code for each piece of a road', () => { for (const r of W.roads) if (Array.isArray(r[4])) assert.equal(r[4].length, r[2].length / 2 - 1); });
test('Trương Công Định has grey slabs on its east side only', () => { const s = P.streets.find(s => s.style === 'tam-xam'), x = (s.box[0] + s.box[1]) / 2, z = (s.box[2] + s.box[3]) / 2; const both = [at('Trương Công Định', x, z, 1, 0), at('Trương Công Định', x, z, -1, 0)]; assert.notEqual(both[0], both[1]); });
test('whole streets', () => { assert.equal(at('Hoàng Hoa Thám', 0, -2700, 0, 1), 'caro-xam'); assert.equal(at('Nguyễn An Ninh', 0, -3000, 0, 1), 'con-sau-cu'); });
const codes = city => { const { S } = computeRoads(city), m = new Map(); for (let k = 0; k < S.length; k += 8) if (S[k + 4]) m.set(S.slice(k, k + 4).join(), S[k + 5] >> 12 & 1023); return m; };
test('a road joined the other way round swaps its sides', () => {
  const m = codes({ grid: { x0: -50, z0: -50, nx: 11, nz: 11, step: 10 }, roads: [['residential', 6, [0, 0, 10, 0], 0, 2 + 32 * 3], ['residential', 6, [30, 0, 20, 0, 10, 0], 0, [4 + 32 * 5, 6 + 32 * 7]]] });
  assert.deepEqual([...m], [['0,0,10,0', 2 + 32 * 3], ['10,0,20,0', 7 + 32 * 6], ['20,0,30,0', 5 + 32 * 4]]);
});
test('the shader gets the code of every piece', () => {
  const m = codes(W), f = Math.fround; let n = 0;
  for (const [, , p, , c] of W.roads) if (c) for (let k = 0; k + 3 < p.length; k += 2) { const x = m.get([p[k], p[k + 1], p[k + 2], p[k + 3]].map(f).join()); if (x !== undefined) { assert.equal(x, Array.isArray(c) ? c[k / 2] : c); n++; } }
  assert.ok(n > 2000, String(n));
});

test('west service lane of Võ Nguyên Giáp has a grass bed beyond the pavers', () => {
  assert.equal(at('Võ Nguyên Giáp', 8158, -8952, -1, 0), 'ba-dai');
  assert.notEqual(at('Võ Nguyên Giáp', 8158, -8952, 1, 0), 'ba-dai');
});
