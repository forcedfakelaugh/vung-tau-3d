import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { makeHeight } from '../src/height.js';
import { makeFloors } from '../src/sites/floors.js';
import { makeCollider } from '../src/collide.js';
import plan from '../src/sites/phodason/plan.js';
import build from '../src/sites/phodason/build.js';

// The main hall of Quan Âm Phổ Đà Sơn: built here with the real terrain and a sheet that only counts, then entered like a scooter does.
const { grid } = JSON.parse(fs.readFileSync(new URL('../public/data/world.json', import.meta.url))), raw = fs.readFileSync(new URL('../public/data/height.bin', import.meta.url));
const field = Float32Array.from(new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), v => v * grid.scale);
const land = makeHeight(grid, field), y0 = land(...plan.at), c = Math.cos(plan.turn), s = Math.sin(plan.turn), world = (x, z) => [plan.at[0] + x * c + z * s, plan.at[1] - x * s + z * c];
const pen = new Proxy({}, { get: (t, k) => k in t ? t[k] : /^create/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 50 }) : () => {}, set: (t, k, v) => (t[k] = v, true) });
async function made(small) {
  const posts = [], boxes = [], kinds = new Set(), words = [], robes = []; let tris = 0, px = 0, py = 8, row = 0, seed = 7;
  const kit = { THREE, small, site: plan, roads: [], land: (x, z) => land(plan.at[0] + x, plan.at[1] + z) - y0, random: () => (seed = seed * 16807 % 2147483647) / 2147483647,
    mesh(g, color, o) { const m = new THREE.Mesh(g); m.userData = { color, kind: 'matt', ...o }; return m; },
    paint(w, h, draw) { if (px + w + 8 > 2048) { px = 0; py += row + 8; row = 0; } assert.ok(py + h <= 2048, 'picture sheet is full'); px += w + 8; row = Math.max(row, h); pen.fillText = t => words.push(t); draw(pen, w, h); return [0, 0, 1, 1]; },
    post: (x, z, r) => posts.push(plan.at[0] + x, plan.at[1] + z, r), wall: r => boxes.push(r.map((v, i) => v + plan.at[i & 1])), lamp() { assert.fail('lamps cost two more draws'); } };
  const root = await build(kit); root.updateMatrixWorld(true); root.traverse(o => { if (!o.isMesh) return; if (o.userData.color === '#e0ad3a') { const b = new THREE.Box3().setFromObject(o), q = b.getSize(new THREE.Vector3()); robes.push([q.y, b.min.y]); } const g = o.geometry; tris += (g.index?.count ?? g.attributes.position.count) / 3; kinds.add(`${o.userData.kind}${o.userData.fine ? ' fine' : ''}`); });
  const wall = makeCollider(); wall.add('hall', [], [], posts, boxes); return { tris, kinds, words: words.join(''), robes, wall };
}
const full = await made(false), light = await made(true), laid = makeFloors([{ r: 60, ...plan }], land);
const height = (y, x, z) => { const [X, Z] = world(x, z); return Math.max(land(X, Z), laid(X, y + .6, Z)) - y0; };
// Goes straight from one point towards another in steps of 10 cm; returns where it ends, in the frame of the temple.
function ride({ wall }, a, b) { const [x, z] = world(...a), [X, Z] = world(...b), p = { x, z }, l = Math.hypot(X - x, Z - z), n = Math.ceil(l / .1); for (let i = 0; i < n; i++) wall.move(p, (X - x) / n, (Z - z) / n); const u = p.x - plan.at[0], v = p.z - plan.at[1]; return [u * c - v * s, u * s + v * c]; }
const near = (p, q, d = .3) => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < d, `ends at ${p.map(v => v.toFixed(2))}, not at ${q}`);

test('the hill stays under the floor of the hall, from the doors to the back wall', () => { for (let x = -7.5; x <= 8.8; x += .5) for (let z = -39.3; z <= -26.5; z += .4) { const [X, Z] = world(x, z), y = land(X, Z) - y0; assert.ok(y < 14.2, `the hill is ${(y - 14.2).toFixed(2)} m above the floor at ${x} ${z.toFixed(1)}`); } });
test('the scooter climbs the stairs and stands on the floor inside', () => { const at = z => { const [X, Z] = world(.65, z); return land(X, Z) - y0; }; let y = at(-15.5); for (let z = -15.5; z > -36; z -= .1) { const f = height(y0 + y, .65, z); assert.ok(Math.abs(f - y) < .3, `step of ${(f - y).toFixed(2)} m at ${z.toFixed(1)}`); y = f; } assert.ok(Math.abs(y - 14.2) < .01, `${y}`); });
for (const [name, h] of [['full', full], ['light', light]]) {
  test(`${name}: the middle door is open, both ways`, () => { near(ride(h, [.65, -20], [.65, -33.5]), [.65, -33.5]); near(ride(h, [.65, -33.5], [.65, -20]), [.65, -20]); });
  test(`${name}: altar, walls and shut doors stop the scooter`, () => {
    const altar = ride(h, [1.35, -33.5], [1.35, -45]); assert.ok(altar[1] > -37 && altar[1] < -36, `altar: ${altar}`); const right = ride(h, [1, -34.3], [20, -34.3]); assert.ok(right[0] < 8.9, `right wall: ${right}`); const left = ride(h, [1, -34.6], [-20, -34.6]); assert.ok(left[0] > -7.6, `left wall: ${left}`);
    const shut = ride(h, [6, -28.6], [6, -34]); assert.ok(shut[1] > -30, `shut door: ${shut}`); const edge = ride(h, [9, -28.6], [9, -20]); assert.ok(edge[1] < -26.5, `balustrade: ${edge}`); });
}
test('three seated Buddhas stand on the shrine at both levels', () => { for (const h of [full, light]) { assert.equal(h.robes.length, 3); for (const [size, foot] of h.robes) assert.ok(size > .6 && size < 1.2 && foot > 15.4 && foot < 15.8, `${size.toFixed(2)} high at ${foot.toFixed(2)}`); } });
test('the cost stays small and brings no new kind of mesh', () => { assert.ok(full.tris <= 28014 + 6000, `${full.tris}`); assert.ok(light.tris <= 23412 + 1500, `${light.tris}`); for (const h of [full, light]) assert.deepEqual([...h.kinds].sort(), ['cut', 'cut fine', 'gloss fine', 'matt', 'matt fine']); });
test('the boards say what the photographs show', () => { for (const t of ['殿寶雄大', '照普光佛', '嚴莊德萬', '灑常露甘', '隨喜功德', '行十力玅諦法輪常轉度眾生', '修六波羅蜜善巧方便施無畏']) assert.ok(full.words.includes(t), t); });
