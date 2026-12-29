import test from 'node:test';
import assert from 'node:assert/strict';
import { praying, shoreFrom, strokes } from '../src/sound.js';

const land = x => x > 100 ? -2 : 3;                       // sea east of x = 100
test('surf grows towards the shore, comes from the sea and fades inland and aloft', () => {
  const at = (x, y = 4) => shoreFrom(land, x, y, 0);
  assert.ok(at(95).loud > at(40).loud && at(40).loud > at(-60).loud && at(-60).loud > 0);
  assert.equal(at(-400).loud, 0); assert.ok(at(60).x > .99); assert.ok(at(95, 600).loud < .1);
});
test('bells only at the hours of prayer; engines never fall silent or scream', () => {
  assert.ok(praying(5) && praying(12) && praying(17.5)); assert.ok(!praying(9) && !praying(22));
  assert.ok(strokes(0) > 10 && strokes(15) < 60 && strokes(8) > strokes(2));
});
