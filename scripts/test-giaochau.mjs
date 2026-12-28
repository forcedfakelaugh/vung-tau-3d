import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import plan, { GIAO, BLUE } from '../src/sites/giaochau/plan.js';
import build from '../src/sites/giaochau/build.js';

// Toà nhà Giao Châu and the light-blue corner house, built here with a sheet of pictures that only counts and notes the words.
const pen = new Proxy({}, { get: (t, k) => k in t ? t[k] : /^create/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 50 }) : () => {}, set: (t, k, v) => (t[k] = v, true) });
async function made(small) {
  const words = [], kinds = new Set(), posts = [], box = new THREE.Box3(); let tris = 0, px = 0, py = 8, row = 0, seed = 7, lamps = 0;
  const kit = { THREE, small, site: plan, roads: [], land: () => 0, random: () => (seed = seed * 16807 % 2147483647) / 2147483647,
    mesh(g, color, o = {}) { const m = new THREE.Mesh(g); m.userData = { color, kind: 'matt', ...o }; assert.ok(['matt', 'gloss', 'cut'].includes(m.userData.kind), `kind ${m.userData.kind}`); return m; },
    paint(w, h, draw) { if (px + w + 8 > 2048) { px = 0; py += row + 8; row = 0; } assert.ok(py + h <= 2048, 'picture sheet is full'); px += w + 8; row = Math.max(row, h); pen.fillText = t => words.push(t); draw(pen, w, h); return [0, 0, 1, 1]; },
    post: (x, z) => posts.push([x, z]), wall() {}, lamp() { lamps++; } };
  const root = await build(kit); root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (const v of p.array) assert.ok(Number.isFinite(v), 'broken corner'); tris += (o.geometry.index ?? p).count / 3; kinds.add(o.userData.kind + !!o.userData.fine); box.expandByObject(o); });
  return { tris, words, kinds, box, lamps };
}
const full = await made(false), light = await made(true);
const gap = ([x, z], a, b) => { const u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v))); return Math.hypot(x - a[0] - u * t, z - a[1] - v * t); };

test('cost: 9000 triangles at most, 3000 at the light level, no lamps and at most two kinds there', () => {
  assert.ok(full.tris <= 9000, `${full.tris}`); assert.ok(light.tris <= 3000, `${light.tris}`); assert.equal(light.lamps, 0); assert.ok(light.kinds.size <= 2, [...light.kinds].join());
});
test('the signs carry the words read on the photos, and no others', () => {
  const read = ['Chứng Khoán Mirae Asset', 'MIRAE ASSET', 'GIAO CHÂU', 'TÜV', 'NORD', 'CHO THUÊ VĂN PHÒNG', 'BAZAN CAFE', 'UY MINH', 'MJ', 'CÔNG TY TNHH', 'THIỆN TÂM', 'Thiện Tâm', 'Building'];
  for (const h of [full, light]) assert.deepEqual([...new Set(h.words)].sort(), [...read].sort());
});
test('both houses keep off the carriageways', () => {                        // centre lines and half widths from the map
  const roads = [[5, [-421.5, -2459.7], [-436.8, -2471.3]], [5, [-426.1, -2448], [-441.6, -2459.8]], [5, [-441.6, -2459.8], [-457, -2471.4]], [4, [-441.6, -2459.8], [-439.4, -2432.3]]];
  for (const p of [...GIAO, ...BLUE]) for (const [half, a, b] of roads) assert.ok(gap(p, a, b) > half + 1, `${p}`);
});
test('heights as measured: letters end near 41 m, nothing goes higher', () => { for (const h of [full, light]) assert.ok(h.box.max.y > 40 && h.box.max.y < 42, `${h.box.max.y}`); });
