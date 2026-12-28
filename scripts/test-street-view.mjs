import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

globalThis.location = { search: '?quality=light' };
globalThis.matchMedia = () => ({ matches: false });
const { makeFarCity } = await import('../src/city-far.js');
const { Q, LEVELS } = await import('../src/quality.js');

test('street batches follow the shell threshold, turns and quality switches', () => {
  const tiles = new THREE.DataTexture(new Uint8Array(16), 2, 2);
  const row = (z, slot) => [0, 0, z, 0, 3, 4, 8, 0, 0, 0, slot];
  const D = new Float32Array([...row(-200, 65), ...row(200, 0)]);
  const city = makeFarCity([{ D, n: 2, box: [-5, 0, -205, 5, 8, 205], thin: true }], tiles, {});
  const mesh = city.group.children[0], g = mesh.geometry, camera = new THREE.PerspectiveCamera(65, 1, .2, 40000);
  function draw() {
    city.update(camera);
    mesh.onBeforeRender(null, null, camera);
    return g.instanceCount;
  }
  assert.equal(draw(), 1);
  assert.equal(g.attributes.aAt.getZ(0), -200);
  tiles.image.data[12] = 128; tiles.needsUpdate = true;
  assert.equal(draw(), 0);
  assert.equal(mesh.visible, false);
  tiles.image.data[12] = 127; tiles.needsUpdate = true;
  assert.equal(draw(), 1);
  camera.rotation.y = Math.PI;
  assert.equal(draw(), 1);
  assert.equal(g.attributes.aAt.getZ(0), 200);
  for (const level of [LEVELS.middle, LEVELS.full]) {
    Object.assign(Q, level);
    assert.equal(draw(), 2);
    assert.equal(g.attributes.aAt.data.array, D);
    assert.equal(g.attributes.aAt.getZ(0), -200);
    Object.assign(Q, LEVELS.light);
    assert.equal(draw(), 1);
  }
});

test('the Bùi Thiện Ngộ junction has no house in its south median', () => {
  const data = file => JSON.parse(readFileSync(new URL('../public/data/' + file, import.meta.url)));
  const { tile: { size, x0, z0 }, far } = data('world.json');
  const key = Math.floor((3963 - x0) / size) + '_' + Math.floor((-5588 - z0) / size);
  const { buildings } = data('t/' + key + '.json');
  assert.equal(buildings.length, far[key][1]);
  for (const [, , ring] of buildings) {
    assert.ok(!ring.every((v, i) => i % 2 ? v > -5606 && v < -5566 : v > 3957 && v < 3971));
  }
});
