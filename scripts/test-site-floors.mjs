import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFloors } from '../src/sites/floors.js';
import temple from '../src/sites/phodason/plan.js';

const site = { r: 60, ...temple }, c = Math.cos(site.turn), s = Math.sin(site.turn);
const world = (x, z) => [site.at[0] + x * c + z * s, site.at[1] - x * s + z * c];
// The street lies 3.2 m below the yard (measured on the terrain of the page).
const ground = z => z > 16 ? -3.24 : z > -3 ? -3.24 + (16 - z) * .195 : .47 - (z + 3) * .4;
const laid = makeFloors([site], () => 0);

test('the scooter climbs from the street through the gate into the temple yard', () => {
  let y = ground(27);
  for (let z = 27; z > 11.4; z -= .1) {
    const [X, Z] = world(-3.2, z), f = Math.max(ground(z), laid(X, y + .6, Z));
    assert.ok(Math.abs(f - y) < .3, `step of ${(f - y).toFixed(2)} m at ${z.toFixed(1)}`); y = f;
  }
  assert.ok(y > -.4, `ends under the yard, at ${y.toFixed(2)}`);
});
test('the stairs lead to the terrace of the main hall', () => {
  let y = ground(-19);
  for (let z = -19; z > -34; z -= .1) { const [X, Z] = world(.65, z); y = Math.max(ground(z), laid(X, y + .6, Z)); }
  assert.ok(Math.abs(y - 14.2) < .01, `${y}`);
});
test('no declared floor away from the landmark', () => assert.equal(laid(0, 50, 0), -Infinity));
