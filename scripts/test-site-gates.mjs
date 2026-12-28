import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFloors } from '../src/sites/floors.js';
import { strips, brink } from '../src/sites/strips.js';

// Ways ridden in the page, in metres from `at`: turned by the frame of the landmark (own) or along the world axes. Heights count from the ground at `at`.
const WAYS = {
  dailietsi: null, captreo: null, cauda: null,
  dentholietsi: { own: true, way: [[0, 20.6], [0, 17], [5, 16.4]], end: .92 },
  baotang: { own: true, way: [[-3, 47.8], [-3, 41], [5, 38], [9, 33]], end: -5.83 },
  'cho-ben-da': { own: true, way: [[0, -20.8], [0, 0], [0, 17.4]], end: 1.4 },
  'cang-ben-da': { way: [[-86, 28.6], [-78.5, 25.4], [-71.6, 46], [-67.5, 57], [-71, 70]], end: 7.4 },
};
for (const [id, w] of Object.entries(WAYS)) {
  const { default: plan } = await import(`../src/sites/${id}/plan.js`), site = { r: 60, ...plan }, laid = makeFloors([site], () => 0), c = Math.cos(site.turn ?? 0), s = Math.sin(site.turn ?? 0);
  test(`${id}: declared floors are well formed`, () => {
    assert.ok(site.floors.length);
    for (const f of site.floors) { assert.ok(f.x[0] < f.x[1]); assert.ok(f.path.length > 1); f.path.forEach((p, i) => { assert.ok(p.every(Number.isFinite)); if (i) assert.ok(p[0] > f.path[i - 1][0], 'z must rise'); }); }
  });
  test(`${id}: nothing declared away from it`, () => assert.equal(laid(site.at[0] + 900, 500, site.at[1]), -Infinity));
  if (!w) continue;
  test(`${id}: no gap and no high step on the way in`, () => {
    let last = null; const at = ([x, z]) => w.own ? [site.at[0] + x * c + z * s, site.at[1] - x * s + z * c] : [site.at[0] + x, site.at[1] + z];
    for (let i = 0; i + 1 < w.way.length; i++) { const [a, b] = w.way[i], [d, e] = w.way[i + 1], n = Math.ceil(Math.hypot(d - a, e - b) * 10); for (let k = 0; k <= n; k++) {
      const p = [a + (d - a) * k / n, b + (e - b) * k / n], [X, Z] = at(p), y = laid(X, last === null ? 500 : last + .6, Z);
      assert.ok(y > -Infinity, `gap at ${p.map(v => v.toFixed(1))}`); if (last !== null) assert.ok(Math.abs(y - last) < .3, `step at ${p.map(v => v.toFixed(1))}`); last = y; } }
    assert.ok(Math.abs(last - w.end) < .02, `ends at ${last}`);
  });
}
test('Đài Liệt sĩ: the ramp climbs to the top without a break', async () => {
  const { default: plan, TOP, RAMP, HEART, Y } = await import('../src/sites/dailietsi/plan.js'); assert.ok(TOP && RAMP && HEART && Y > 5);
  const laid = makeFloors([{ r: 60, ...plan }], () => 0), pts = RAMP.map(p => [...p]); let last = null;
  for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k <= 40; k++) { const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k / 40, z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k / 40, y = laid(plan.at[0] + x, 500, plan.at[1] + z); assert.ok(y > -Infinity, `gap at ${x.toFixed(1)},${z.toFixed(1)}`); if (last !== null) assert.ok(Math.abs(y - last) < .6); last = y; }
});
test('strips cover a slanting outline without gaps, brink walls only the high edges', () => {
  const ring = [[0, 0], [10, 3], [8, 12], [-3, 8]], laid = makeFloors([{ at: [0, 0], turn: .7, r: 20, floors: strips(.7, ring, 2) }], () => 0);
  for (let x = 1; x < 7; x += .13) for (let z = 3; z < 8; z += .13) assert.equal(laid(x, 3, z), 2);
  const walls = []; brink([[0, 0], [10, 0], [10, 10], [0, 10]], 1, (x, z) => z > 5 ? 1 : 0, r => walls.push(r)); assert.ok(walls.length >= 2 && walls.every(r => r.length === 8));
  assert.ok(walls.every(r => r.filter((_, i) => i & 1).reduce((a, b) => a + b) / 4 < 6));
});
