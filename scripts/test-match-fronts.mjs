import test from 'node:test';
import assert from 'node:assert/strict';
import { align, matchFronts } from './match_fronts.mjs';
import { makePlan } from '../src/facadePlan.js';

const line = { near: (x, z) => ({ s: x, d: z }) };
const read = (x, z = 8) => ({ x, z, s: x, width: 5, nx: 0, nz: -1 });
const wall = (x, len, z = 8) => ({
  b: {}, wall: 0, s: x + len / 2,
  w: { a: [x + len, z], tx: -1, tz: 0, nx: 0, nz: -1, len }
});

test('one subdivision per wall, preserving order even when the wall runs backwards', () => {
  const found = align([17, 7, 12, 2].map(x => read(x)), [wall(0, 20)], line, 1);
  assert.deepEqual(found.map(c => [c.o.x, c.door.u, c.door.count]), [[2, 3, 4], [7, 2, 4], [12, 1, 4], [17, 0, 4]]);
});

test('a collision at the nearest door can use the next door in street order', () => {
  const hits = align([read(3), read(4.9)], [wall(5, 5), wall(0, 5)], line, 1);
  assert.deepEqual(hits.map(c => c.door.x), [2.5, 7.5]);
});

test('rejects blocked, wrong-side, misoriented and distant candidates, even with an anchor', () => {
  const w = wall(0, 5), o = read(2.5);
  assert.equal(align([o], [w], line, 1, () => true).length, 0);
  assert.equal(align([o], [w], line, -1).length, 0);
  assert.equal(align([{ ...o, nz: -.8, nx: .6 }], [w], line, 1).length, 0);
  const wide = wall(0, 5);
  wide.b.front = 0;
  const far = { ...read(9.5, 14), width: 9, anchor: wide.b };
  assert.equal(align([far], [wide], line, 1).length, 0);
  assert.equal(align([{ ...far, z: 13 }], [wide], line, 1).length, 1);
});

test('only a hand reading can override the chosen front before counting units', () => {
  const plan = record => makePlan([[7, 0, [0, 0, 5, 0, 5, 12, 0, 12]]], () => 0,
    [['residential', 6, [-15, -7, 20, -7]]], null, 1, null, () => record)[0];
  const b = plan(), w = (b.front + 1) % 4;
  assert.deepEqual(plan({ w, f: [0, 2] }), plan([0, 2]));
  const observed = plan({ w, f: [0, [2], 0, [3], 0, [4]] });
  assert.equal(observed.front, w);
  assert.equal(observed.walls[w].units, 3);
  assert.deepEqual(observed.walls[w].looks.map(l => l.ground), [4, 5, 6]);
});

test('street alignment can choose the side of a corner lot facing the observed road', () => {
  const lots = makePlan([[8, 0, [8, 8, 13, 8, 13, 23, 8, 23]]], () => 0,
    [['residential', 6, [-20, 0, 30, 0]]]);
  const point = (x, z) => ({ lon: 107.083 + x / (111320 * Math.cos(10.337 * Math.PI / 180)), lat: 10.337 - z / 110574 });
  const street = 'le loi', ways = [{ tags: { name: 'Lê Lợi', highway: 'primary' }, geometry: [point(0, -20), point(0, 40)] }];
  const reads = [10.5, 15.5, 20.5].map(z => ({ street, ...point(8, z), face: 180, width: 5 }));
  const { wall, units } = matchFronts(lots, reads, ways).get(0);
  assert.notEqual(wall, lots[0].front);
  assert.equal(lots[0].walls[wall].nx, -1);
  assert.deepEqual(units, reads);
});

test('a stepped row can have several surveyed shops on each street-facing edge', () => {
  const plan = makePlan([[7, 0, [0, 8, 0, 20, 20, 20, 20, 9, 10, 9, 10, 8]]], () => 0,
    [['residential', 6, [-20, 0, 40, 0]]]);
  const point = (x, z) => ({ lon: 107.083 + x / (111320 * Math.cos(10.337 * Math.PI / 180)), lat: 10.337 - z / 110574 });
  const ways = [{ tags: { name: 'Ba Cu', highway: 'primary' }, geometry: [point(-20, 0), point(40, 0)] }];
  const reads = [2.5, 7.5, 12.5, 17.5].map(x => ({ street: 'ba cu', ...point(x, x < 10 ? 8 : 9), face: -90, width: 5 }));
  const main = matchFronts(plan, reads, ways).get(0);
  assert.equal(main.extra.length, 1);
  assert.notEqual(main.wall, main.extra[0].wall);
  assert.equal(main.units.length, 2);
  assert.deepEqual(new Set([...main.units, ...main.extra[0].units]), new Set(reads));
});
