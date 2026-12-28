import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { LINE } from '../src/sites/pylons.js';

// Corners and marks in the town compared with photographs from the saddle: limits per place [triangles full, light], and words that a local looks for.
const SITES = {
  dinhthangnhi: [9000, 3500, []], vomhoa: [9000, 3500, ['2', '0', '4']], caothebac: [19000, 7000, []], caothenam: [19000, 9000, []], vienkiemsat: [9000, 3500, []],
  cellphones: [9000, 3500, ['cellphone', "LIEN 'A", 'CEDARWOOD', 'KEM TRÁI DỪA', 'DIỄM DIỄM', 'GREATER YOU']], trihai: [9000, 3500, ['TRÍ HẢI', 'TINH HOA MẮM VIỆT', 'KIM CÚC MOTEL', 'Bamboo.vn Hotel']],
  fptshop: [9000, 3500, ['Shop', 'ĐIỆN MÁY', 'LONG CHÂU']], scb: [9000, 3500, ['SCB', 'NGÂN HÀNG SÀI GÒN', 'BẢO LONG']], implant: [9000, 3500, ['TRUNG TÂM', 'IMPLANT', 'DENTAL CLINIC']], kimminhvang: [9000, 3500, ['KIM MINH', 'concung', 'PHỞ BÒ - GÀ', 'NỆM VẠN THÀNH']],
};
const pen = new Proxy({}, { get: (t, k) => k in t ? t[k] : /^create/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 50 }) : () => {}, set: (t, k, v) => (t[k] = v, true) });
async function made(plan, build, small) {
  const words = new Set(), kinds = new Set(); let tris = 0, px = 0, py = 8, row = 0, seed = 7; const size = 2048;
  const paint = (w, h, draw) => { if (px + w + 8 > size) { px = 0; py += row + 8; row = 0; } assert.ok(w <= size && py + h <= size, 'picture sheet is full'); px += w + 8; row = Math.max(row, h); pen.fillText = t => words.add(t); draw(pen, w, h); return [0, 0, 1, 1]; };
  const kit = { THREE, small, site: plan, roads: [], land: () => 0, random: () => (seed = seed * 16807 % 2147483647) / 2147483647, paint, post() {}, wall() {}, lamp() {},
    sign: (s, o = {}) => paint(o.w ?? 512, o.h ?? 128, () => [s].flat().forEach(t => words.add(t))),
    mesh(g, color, o = {}) { const m = new THREE.Mesh(g); m.userData = { color, kind: 'matt', ...o }; return m; } };
  const root = await build(kit); root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh || small && o.userData.fine) return; const p = o.geometry.attributes.position; for (const v of p.array) assert.ok(Number.isFinite(v), 'broken corner'); tris += (o.geometry.index ?? p).count / 3; kinds.add(o.userData.kind); });
  return { tris, words, kinds };
}
const world = JSON.parse(fs.readFileSync(new URL('../public/data/world.json', import.meta.url)));
const gap = (x, z, ax, az, bx, bz) => { const u = bx - ax, v = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * u + (z - az) * v) / (u * u + v * v || 1))); return Math.hypot(x - ax - u * t, z - az - v * t); };
function deepest(x, z) { let d = Infinity; for (const [, w, l] of world.roads) for (let i = 0; i + 3 < l.length; i += 2) if (Math.abs(l[i] - x) < 400 || Math.abs(l[i + 2] - x) < 400) d = Math.min(d, gap(x, z, l[i], l[i + 1], l[i + 2], l[i + 3]) - w / 2); return d; }

for (const [id, [full, light, read]] of Object.entries(SITES)) test(id, async () => {
  const plan = (await import(`../src/sites/${id}/plan.js`)).default, build = (await import(`../src/sites/${id}/build.js`)).default;
  for (const small of [false, true]) {
    const m = await made(plan, build, small), most = small ? light : full;
    assert.ok(m.tris <= most, `${m.tris} triangles, ${most} allowed`); assert.ok(m.kinds.size <= 3);
    for (const w of read) assert.ok([...m.words].some(t => t.includes(w)), `no word ${w}`);
    for (const w of m.words) assert.ok(!/\d{7}|[*]|\p{Extended_Pictographic}/u.test(w), `phone number or glyph: ${w}`);
  }
  for (const { ring, open } of plan.houses) if (!open) for (let i = 0; i < ring.length; i += 2) assert.ok(deepest(ring[i], ring[i + 1]) > .3, `house corner ${ring[i]},${ring[i + 1]} on a carriageway (${deepest(ring[i], ring[i + 1])})`);
});
test('feet of the pylons stand off the carriageways', () => { for (const [x, z] of LINE) assert.ok(deepest(x, z) > 0, `${x},${z}: ${deepest(x, z)}`); });
