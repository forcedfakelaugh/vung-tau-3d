// Run with node --test scripts/test-quangtrung.mjs. Only atlas painting is skipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { makeCollider } from '../src/collide.js';
import { makeHeight } from '../src/height.js';
import build from '../src/sites/quangtrung/build.js';
import site from '../src/sites/quangtrung/plan.js';
import { route, inland } from '../src/sites/quangtrung/route.js';

const read = file => readFileSync(new URL('../public/data/' + file, import.meta.url));
const { grid, roads } = JSON.parse(read('world.json'));
const bytes = read('height.bin');
const height = makeHeight(grid, Float32Array.from(
  new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2), v => v * grid.scale));
const [X, Z] = site.at;
const localRoads = roads.filter(([, , line]) => line.some((x, i) =>
  i % 2 === 0 && Math.hypot(x - X, line[i+1] - Z) < site.r + 60))
  .map(([c, w, line]) => [c, w, line.map((v, i) => v - (i % 2 ? Z : X))]);

for (const small of [true, false]) test('Quang Trung geometry and lane clearance, small=' + small, () => {
  const posts = [], boxes = [];
  const group = build({
    THREE, small, site, roads: localRoads, random: THREE.MathUtils.seededRandom.bind(null, undefined),
    land: (x, z) => height(X + x, Z + z) - height(X, Z),
    paint: () => [0, 0, 1, 1], sign: () => [0, 0, 1, 1],
    mesh: geometry => new THREE.Mesh(geometry),
    post: (x, z, r = .3) => posts.push(X + x, Z + z, r),
    wall: ring => boxes.push(ring.map((v, i) => v + (i % 2 ? Z : X))),
  });
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (!o.isMesh) return;
    assert.ok(o.matrixWorld.elements.every(Number.isFinite));
    assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
  });
  const collider = makeCollider(site.houses.map(h => [h.h, 0, h.ring]), [], posts);
  collider.add('park', [], [], [], boxes);
  for (const line of [route, inland]) {
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i-1], dx = line[i][0] - x, dz = line[i][1] - z;
      const length = Math.hypot(dx, dz);
      for (const offset of [-2, 0, 2]) {
        const p = { x: x + dz * offset / length, z: z - dx * offset / length };
        const end = [p.x + dx, p.z + dz];
        collider.move(p, dx, dz);
        assert.ok(Math.hypot(p.x - end[0], p.z - end[1]) < .01, 'Obstruction near ' + end);
      }
    }
  }
});
