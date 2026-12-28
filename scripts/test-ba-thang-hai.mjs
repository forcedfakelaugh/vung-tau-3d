import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { houseKey } from '../src/places.js';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url));
const json = path => JSON.parse(read(path));

test('3 Tháng 2: reviewed setbacks and heights reach the same house in near and far tiles', () => {
  const city = json('public/data/world.json'), far = read('public/data/far.bin'), n = far.length / 15;
  const ids = JSON.parse(zlib.gunzipSync(read('data/raw/building_ids.json.gz')));
  for (const r of json('data/raw/houses_3_thang_2.json')) {
    assert.ok(new Set(r.photos).size >= 2 && r.seen);
    const keys = Object.keys(ids).filter(k => ids[k].includes(r.id));
    assert.equal(keys.length, 1);
    const k = keys[0], i = ids[k].indexOf(r.id), j = city.far[k][0] + i;
    const [h, , p] = json('public/data/t/' + k + '.json').buildings[i];
    if (r.height) assert.equal(h, r.height);
    if (r.ring) assert.deepEqual(p, r.ring);
    const [cx, cz] = [0, 1].map(d => p.reduce((a, v, m) => a + (m % 2 === d ? v * 2 / p.length : 0), 0));
    assert.ok(Math.abs(far.readInt16LE(j * 2) / 2 - cx) < .5);
    assert.ok(Math.abs(far.readInt16LE(2 * n + j * 2) / 2 - cz) < .5);
    assert.ok(Math.abs(far.readUInt16LE(8 * n + j * 2) / 10 - h) < 1);
    if (r.ring) {
      const houses = json('public/data/p/' + k + '.json').houses;
      assert.ok(!houses[r.key]);
      const current = houses[houseKey({ cx, cz })];
      if (r.key === '49860,-51271') assert.ok(Array.isArray(current?.f?.[1]), 'hand front stays on the tiled house');
      else assert.ok(current?.p?.length, 'mapped place follows the long building');
      const depth = far.readUInt16LE(6 * n + j * 2) / 5;
      assert.ok(depth < 11 && depth > 5, 'far box stops behind the yard');
    }
  }
});
