import test from 'node:test';
import assert from 'node:assert/strict';
import { sunAt } from '../src/sun.js';
const day = s => Date.parse(s) / 864e5, at = (h, s) => { const [x, y, z] = sunAt(h, day(s)); return [(Math.atan2(x, -z) * 180 / Math.PI + 360) % 360, Math.asin(y) * 180 / Math.PI]; };
const near = (a, b, d) => assert.ok(Math.abs(a - b) < d, `${a} is not near ${b}`);
test('December: rises in the south-east, noon in the south, sets in the south-west', () => {
  for (const [h, az, el] of [[7, 117, 11], [9, 129, 36], [12, 183, 56], [15, 233, 33], [17, 244, 8]]) { const p = at(h, '2026-12-25'); near(p[0], az, 2); near(p[1], el, 1.5); }
});
test('March: rises due east, sets due west', () => { near(at(6.1, '2026-03-21')[0], 90, 2); near(at(18, '2026-03-21')[0], 270, 2); });
test('June: passes north of the zenith', () => { const p = at(12, '2026-06-21'); near(p[0], 353, 6); near(p[1], 77, 1.5); });
