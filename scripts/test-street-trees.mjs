import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeCollider } from '../src/collide.js';
import { STREET, streetScale, ENVELOPE, fitCrown, waterfrontTree, packTree, treeStep, crownStep, crownWidth } from '../src/plants-street.js';
import { TREES } from '../src/plants-models.js';

test('street trunks and pit flags agree at both distances', () => {
  const budget = [[1598,202],[1580,186],[4448,322],[2690,222],[1228,148],[1492,212],[1052,124],[928,174],[1972,198],[1808,158],[1816,194],[1918,244],[1052,124],[396,126],[870,110],[230,92]];
  for (const [i, [name, h, d]] of STREET.entries()) {
    for (const pit of [0, 16, 32]) assert.equal(streetScale(i + pit, h, d), 1);
    for (const lod of [0, 1]) {
      const g = TREES[name](lod), { position, aMove } = g.attributes;
      assert.ok(g.index.count / 3 <= budget[i][lod], name);
      let low = Infinity;
      for (let j = 0; j < position.count; j++) if (aMove.getZ(j)) low = Math.min(low, position.getY(j));
      assert.ok(low > 1 && low < h, name + ' ' + low);
      g.dispose();
    }
  }
});

test('photo references and dimensions of the street survey', () => {
  const { streets } = JSON.parse(fs.readFileSync(new URL('../data/raw/street_trees.json', import.meta.url)));
  for (const s of Object.values(streets)) {
    assert.ok(s.photos.length && s.sure > 0 && s.sure <= 1);
    assert.ok(s.m.length === 5 && s.m.every(v => v > 0) && s.m[4] <= 100);
    for (const [start, end, left, right, height, width, i, kind] of s.rows ?? []) {
      assert.ok(['x', '-z'].includes(s.axis) && start < end && s.photos[i]);
      for (const v of [height, width, kind]) if (Array.isArray(v)) assert.equal(v.length, 2);
      assert.ok([height, width].flat().every(v => Number.isFinite(v) && v > 0));
      assert.ok([left, right].every(v => Number.isFinite(v) && v >= 0)); // 0: no tree on that side in the photos
      for (const k of [kind].flat()) assert.ok(TREES[{ keo: 'keoPho', banglang: 'keoPho', dua: 'duaB' }[k] ?? k]);
    }
    let previous = -Infinity;
    for (const [start, end, step, height, width, kind, photo] of s.medianRows ?? []) {
      assert.ok(['x', '-z'].includes(s.axis) && start >= previous && start < end);
      assert.ok([step, height, width].every(v => Number.isFinite(v) && v > 0));
      assert.ok(TREES[kind === 'keo' ? 'keoPho' : kind] && /^\d+$/.test(photo));
      previous = end;
    }
    for (const [, , ids] of s.trunks ?? []) for (const i of [ids].flat()) assert.ok(s.photos[i]);
    for (const [, , r, i] of s.clear ?? []) assert.ok(r > 0 && s.photos[i]);
  }
});

test('the pruning envelope covers the foliage of both meshes', () => {
  for (const [name, [radius, low]] of Object.entries(ENVELOPE)) for (const lod of [0, 1]) {
    const g = TREES[name](lod), { position: p, aMove } = g.attributes;
    for (let i = 0; i < p.count; i++) if (aMove.getZ(i)) {
      assert.ok(Math.hypot(p.getX(i), p.getZ(i)) <= radius && p.getY(i) >= low, name);
    }
    g.dispose();
  }
});

test('street trees lean away from a high wall but may spread above a low roof', () => {
  const wall = [2, -10, 4, -10, 4, 10, 2, 10];
  const fit = h => fitCrown(makeCollider([[h, 0, wall]]), 0, 0, 'sao', 1, .38, 1);
  assert.deepEqual(fit(4), [.38, 1]);
  const [turn, width] = fit(12);
  assert.ok(turn >= 2 * Math.PI && Math.cos(turn) < -.99);
  assert.equal(width, .62);                                    // leans on the wall, but stays a crown
  assert.equal(waterfrontTree(-1419.2, -1398.3, 'bang', 1)[0], 'philao');
  assert.equal(waterfrontTree(-1162, -1206, 'sao', 1)[0], 'duaB');
});

test('a street tree carries its measured crown width beside its size', () => {
  for (const kind of [0, 18, 45]) for (const size of [.08, .43, 1, 2.37, 3.9, 5]) for (let step = 0; step < 10; step++) {
    const k = packTree(kind, size, step);
    assert.equal(Math.floor(k) - 100, kind); assert.equal(treeStep(k), step);
    assert.ok(Math.abs(k % 1 * 4 - Math.min(size, 3.9)) < .015);
  }
  assert.equal(crownStep(0, 0, 1), 0); assert.equal(crownStep(7, 30, 1), 0);      // no measurement; palms keep their shape
  assert.ok(crownWidth(crownStep(0, 10.2, .7)) > 1.4 && crownWidth(crownStep(0, 6, 1)) === 1);
});
