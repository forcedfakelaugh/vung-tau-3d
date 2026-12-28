import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { addSeen } from './houses_seen.mjs';

test('photo lots shift following far columns together and can be rebuilt or removed', () => {
  const city = { grid: { x0: 0, z0: 0, step: 100, nx: 2, nz: 2 }, tile: { x0: 0, z0: 0, size: 50 },
    tiles: { '0_0': [1, 0], '1_0': [1, 0] }, far: { '0_0': [0, 1], '1_0': [1, 1] } };
  const ids = { '0_0': ['a'], '1_0': ['b'] }, old = { heights: [[4], [6]], high: [40, 60] };
  const base = Buffer.alloc(28);
  for (let i = 0; i < 6; i++) base.writeInt16LE(-20 - i, 4 * i + 2);
  base[25] = 143;
  const lot = { photo: '123', storeys: 2, ring: [10, 10, 14, 10, 14, 4, 10, 4] };
  const restore = (far, lots) => {
    const tiles = [{ buildings: [[]], yards: [[10, 9, 14, 9, 0]] }, { buildings: [[]] }];
    const out = addSeen(city, tiles, old, far, [2, 2, 2, 2], lots, ids);
    assert.equal(tiles[0].buildings.length, 1 + lots.length);
    assert.equal(tiles[0].yards.length, lots.length ? 0 : 1);
    return out;
  };
  const out = restore(base, [lot]);
  assert.deepEqual(city.far['1_0'], [2, 1]);
  assert.deepEqual(Array.from({ length: 6 }, (_, i) => out.readInt16LE(6 * i + 2)), [24, 14, 20, 30, 76, 20]);
  assert.equal(out[38], 143);
  assert.deepEqual(restore(out, [lot]), out);
  assert.equal(ids['0_0'].length, 2);
  const removed = restore(out, []);
  assert.deepEqual(ids['0_0'], ['a']);
  assert.deepEqual(city.far['1_0'], [1, 1]);
  assert.equal(removed.readInt16LE(22), -25);
  assert.equal(removed[25], 143);
});

test('infill never picks up an interpolated plate or a neighbouring tenant', () => {
  const read = f => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url)));
  const { x0, z0, size } = read('public/data/world.json').tile;
  for (const { ring, anonymous } of read('data/raw/houses_seen.json')) if (anonymous) {
    const x = (ring[0] + ring[4]) / 2, z = (ring[1] + ring[5]) / 2;
    const k = Math.floor((x - x0) / size) + '_' + Math.floor((z - z0) / size);
    const h = read('public/data/p/' + k + '.json').houses[Math.round(x * 10) + ',' + Math.round(z * 10)];
    assert.ok(!h?.n && !h?.p);
  }
});
