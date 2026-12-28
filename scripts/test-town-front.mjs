import test from 'node:test';
import assert from 'node:assert/strict';
import { makePlan } from '../src/facadePlan.js';
import { applyPlaces } from '../src/places.js';
import { dressHouses } from '../src/townFront.js';
import { shellOf, roofRows } from '../src/facadeShell.js';

function row(width, record, id = 0) {
  const list = Array.from({ length: 120 }, (_, i) => {
    const x = i * 9;
    return [7.3, 0, [x, 0, x, 12, x + 9, 12, x + 9, 0]];
  });
  const plan = makePlan(list, () => 0, [['residential', width, [-10, -width / 2 - 2, 1300, -width / 2 - 2]]],
    list.map((_, i) => id + i), list.length, null, () => record);
  applyPlaces(plan, {});
  return plan;
}

test('a hand door protects the whole row, including a reading on a side wall and unobserved units', () => {
  for (const record of [{ f: [0, [3 + 14], 0, 0] }, { sides: { 1: [0, [6]] } }, null]) {
    const plan = row(9, record, record ? 0 : 1e6); // site and estate collision rows start at 1e6
    const before = structuredClone(plan), shell = shellOf(plan), roofs = roofRows(plan);
    dressHouses(plan);
    assert.deepEqual(plan, before);
    assert.deepEqual(shellOf(plan), shell);
    assert.deepEqual(roofRows(plan), roofs);
  }
});

test('one house per footprint, stable frontages, more open or glazed shops on wider roads, no lettering', () => {
  const shares = [3, 5.5, 9].map(width => {
    const plan = dressHouses(row(width)), doors = plan.flatMap(b => b.walls[b.front].fronts);
    assert.equal(new Set(plan.map(b => b.id)).size, 120);
    assert.equal(plan.length, 120);
    assert.equal(doors.length, 240);
    assert.ok(doors.every(f => !f.signs.length));
    assert.deepEqual(plan, dressHouses(row(width)));
    return doors.filter(f => [5, 7].includes(f.what)).length / doors.length;
  });
  assert.ok(shares[0] < .2 && shares[1] > .3 && shares[2] > shares[1]);
});

test('generated panels and grilles use existing wall vertices, with no lettering or extra shells', () => {
  const plan = row(9), before = shellOf(plan);
  const after = shellOf(dressHouses(plan));
  assert.deepEqual(after.pos, before.pos);
  assert.deepEqual(after.index, before.index);
  const doors = plan.flatMap(b => b.walls[b.front].fronts);
  let panels = 0, grilles = 0;
  for (let i = 0; i < after.col.length; i += 4) {
    if (after.inf[i + 1] & 32768) continue;
    const flags = after.col[i + 2];
    if (flags & 32) {
      assert.ok([5, 7].includes(flags & 15));
      assert.ok(after.col[i] > 0 && after.col[i] <= 8);
      panels++;
    }
    if (flags & 128) { assert.equal(flags & 15, 6); grilles++; }
  }
  assert.ok(panels && grilles);
  assert.equal(panels, doors.filter(f => f.panel).length * 4);
  assert.equal(grilles, doors.filter(f => f.yard).length * 4);
});
