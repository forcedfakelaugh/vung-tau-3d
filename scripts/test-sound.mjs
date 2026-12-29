import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, praying, shoreFrom } from '../src/sound.js';

const land = x => x > 100 ? -2 : 3;                       // sea east of x = 100
test('surf grows towards the shore, comes from the sea and fades inland and aloft', () => {
  const at = (x, y = 4) => shoreFrom(land, x, y, 0);
  assert.ok(at(95).loud > at(40).loud && at(40).loud > at(-60).loud && at(-60).loud > 0);
  assert.equal(at(-400).loud, 0); assert.ok(at(60).x > .99); assert.ok(at(95, 600).loud < .1);
});
test('bells only at the hours of prayer; an engine grows louder as it comes near and rises with speed', () => {
  assert.ok(praying(5) && praying(12) && praying(17.5)); assert.ok(!praying(9) && !praying(22));
  assert.ok(engine(3, 5).loud > 2 * engine(10, 5).loud && engine(10, 5).loud > 0); assert.equal(engine(40, 5).loud, 0);
  assert.ok(engine(3, 0).loud > .2 && engine(3, 8).rate > engine(3, 0).rate && engine(3, 20).rate < 2.2);
});
