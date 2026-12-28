// Run with node --test scripts/test-coast-marks.mjs. Marks of the coast ride: finite geometry, light on basic hardware, and free lanes. Only atlas painting is skipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { makeCollider } from '../src/collide.js';
import { makeHeight } from '../src/height.js';

const MARKS = {
  kebaidau: 500,
  kevennui: 500,
  kedoc: 500,
  vietteltranphu: 500,
  daytranphu: 500,
  nhalamtranphu: 500,
  choptranphu: 500,
  hoatieu: 1200, maingoitp: 1750, hongnhung: 500, daiduongtp: 500, dohagarden: 600, caodangdaukhi: 700, doubletree: 3500, thuycung: 3000, congbachdinh: 4500, congtaophung: 2500, lovebeach: 3000, oasissea: 5000, cotquangcao: 500 };                       // id: triangles at most in light quality
const read = file => readFileSync(new URL('../public/data/' + file, import.meta.url)), { grid, roads } = JSON.parse(read('world.json')), bytes = read('height.bin');
const height = makeHeight(grid, Float32Array.from(new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2), v => v * grid.scale));
const lanes = roads.filter(([c]) => ['primary', 'secondary', 'tertiary', 'residential'].includes(c));

for (const [id, budget] of Object.entries(MARKS)) for (const small of [true, false]) test(`${id}, small=${small}`, async () => {
  const site = (await import(`../src/sites/${id}/plan.js`)).default, build = (await import(`../src/sites/${id}/build.js`)).default, [X, Z] = site.at, posts = [], boxes = [], near = (x, z, r) => Math.hypot(x - X, z - Z) < r;
  const group = await build({ THREE, small, site, roads: [], random: THREE.MathUtils.seededRandom.bind(null, undefined), land: (x, z) => height(X + x, Z + z) - height(X, Z), paint: () => [0, 0, 1, 1], sign: () => [0, 0, 1, 1], lamp: () => {},
    mesh: (geometry, color, o) => { const m = new THREE.Mesh(geometry); m.userData = { color, kind: 'matt', ...o }; return m; }, post: (x, z, r = .3) => posts.push(X + x, Z + z, r), wall: ring => boxes.push(ring.map((v, i) => v + (i % 2 ? Z : X))) });
  let tris = 0; group.updateMatrixWorld(true);
  group.traverse(o => { if (!o.isMesh) return; const { position } = o.geometry.attributes; assert.ok(o.matrixWorld.elements.every(Number.isFinite) && position.array.every(Number.isFinite)); tris += (o.geometry.index?.count ?? position.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
  assert.ok(tris > 0 && (!small || tris <= budget), `${tris} triangles`);
  const collider = makeCollider(site.houses.filter(h => !h.open).map(h => [h.h, 0, h.ring]), [], posts); collider.add('mark', [], [], [], boxes);
  for (const [, w, line] of lanes) for (let i = 2; i < line.length; i += 2) {
    const x = line[i - 2], z = line[i - 1], dx = line[i] - x, dz = line[i + 1] - z, l = Math.hypot(dx, dz); if (l < .1 || !near((x + line[i]) / 2, (z + line[i + 1]) / 2, site.r + l + 20)) continue;
    for (const s of [-.5, 0, .5]) { const o = s * Math.max(w - 2.4, 0), p = { x: x + dz * o / l, z: z - dx * o / l }, end = [p.x + dx, p.z + dz]; collider.move(p, dx, dz); assert.ok(Math.hypot(p.x - end[0], p.z - end[1]) < .01, 'Obstruction near ' + end); }
  }
});
