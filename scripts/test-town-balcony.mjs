import test from 'node:test';
import assert from 'node:assert/strict';
import { balcony, makePlan, opening, unitSeed, FRONT, TUBE, BLANK } from '../src/facadePlan.js';
import { shellOf } from '../src/facadeShell.js';

test('town balconies have a door and keep the same depth up the house', () => {
  let count = 0, deep = 0;
  for (let seed = 0; seed < 65536; seed++) {
    const d = balcony(seed, TUBE, FRONT, 1, 3);
    assert.equal(d, balcony(seed, TUBE, FRONT, 2, 3));
    assert.equal(balcony(seed, TUBE, BLANK, 1, 3), 0);
    if (!d) continue;
    count++;
    if (d > 1) deep++;
    assert.equal(opening(seed, TUBE, FRONT, 0, 2.5, 1, 0, 2, 3.2)[4], 2);
  }
  assert.ok(Math.abs(count / 65536 - 25 / 40) < .01);
  assert.ok(Math.abs(deep / count - 19 / 25) < .01);
});

test('one paired frontage keeps the observed balconies on exactly two shell panels', () => {
  const [b] = makePlan([[7.6, 0, [0, 0, 0, 10, 12, 10, 12, 0]]], () => 0, [], null, 1, null,
    () => ({ w: 0, f: [0, [1 + 7 + 21], 0, [1 + 14 + 21]] }));
  const wall = b.walls[b.front], shell = shellOf([b]), seeds = [];
  for (let i = 0; i < shell.inf.length; i += 4) {
    if ((shell.inf[i + 1] & 32771) === FRONT) seeds.push(shell.inf[i]);
  }
  assert.deepEqual(seeds, [0, 1].flatMap(u => Array(4).fill(unitSeed(wall, u))));
  assert.deepEqual([0, 1].map(u => !!balcony(unitSeed(wall, u), b.type, wall.kind, 1, wall.n)), [false, true]);
});
