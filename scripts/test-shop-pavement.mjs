import { shopHours, CLOSED, DAY, MEAL } from '../src/props-clock.js';
import { frontage } from '../src/pavement-sample.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { shopPavement } from '../src/shop-pavement.js';
import { insideOf } from '../src/facadeSigns.js';

const front = (x, trade, what = 5, text = '') => ({
  front: 0, walls: [{ a: [x - 4, 0], tx: 1, tz: 0, nx: 0, nz: 1, len: 8, units: 1,
    fronts: [{ what, goods: insideOf(text, trade, true), signs: [{ text, trade }] }] }]
});

function layout(rows, blocked = [], depth = 5, far = () => false) {
  const props = [], spots = [], taken = blocked.slice(), reserve = (...spot) => taken.push(spot);
  const bikes = shopPavement(rows, {
    far, reserve, height: () => 1, ramp() {},
    road: (x, z) => ({ x, z: depth + 5, d: depth - z, w: 10 }),
    clear: (x, z, r, gap) => z >= r && z + gap <= depth && taken.every(([a, b, s]) => Math.hypot(x - a, z - b) >= r + s),
    put: (kind, x, z, nx, nz, { r }) => { reserve(x, z, r); if (!far(x, z, 0)) { props.push(kind); spots.push([kind, z]); } }
  });
  Object.defineProperty(props, 'spots', { value: spots });
  return { props, bikes };
}

test('closed shutters and gates have no parked customers, even with an eatery sign', () => {
  for (const what of [0, 4, 6]) assert.deepEqual(layout([front(0, 0, what)]).bikes, []);
  assert.deepEqual(layout([front(0, 0, 4)]).props, []);
});

test('shop displays and scooter groups follow the trade and stay put across tile seams', () => {
  const rows = [front(0, 1), front(10, 2), front(20, 6, 5, 'Vỏ xe'), front(30, 0)];
  const all = layout(rows);
  assert.deepEqual(layout([...rows].reverse()), all);
  assert.ok(all.props.includes('tyres') && all.props.includes('crates') && all.props.includes('set'));
  assert.ok(all.bikes.length >= 30);
  const left = layout(rows, [], 5, (x, z, margin) => x >= margin);
  const right = layout(rows, [], 5, (x, z, margin) => x < -margin);
  assert.equal(left.bikes.length + right.bikes.length, all.bikes.length);
  for (let i = 0; i < all.bikes.length; i += 5) {
    const [x, z, hx, hz] = all.bikes.slice(i, i + 4);
    assert.ok(Math.abs(hx) > .1 && Math.abs(hz) > .7);
    for (const d of [-.92, .92]) {
      assert.ok(Math.abs(x + hx * d - Math.round(x / 10) * 10) > .52);
      assert.ok(z + hz * d > 0 && z + hz * d < 5);
    }
  }
});

test('a post or a narrow pavement prevents parking', () => {
  const rows = [front(0, 1)], [x, z] = layout(rows).bikes;
  assert.ok(Number.isFinite(x));
  const { bikes } = layout(rows, [[x, z, .4]]);
  for (let i = 0; i < bikes.length; i += 5) assert.ok(Math.hypot(x - bikes[i], z - bikes[i + 1]) >= .79);
  assert.deepEqual(layout(rows, [], 1.65).bikes, []);
});

test('deep forecourts keep displays, and busy trades get more customers', () => {
  const sample = (trade, text) => layout(Array.from({ length: 40 }, (_, i) => front(i * 10, trade, 5, text)), [], 12);
  const grocery = sample(2, 'Tạp hóa'), food = sample(0, 'Cơm');
  for (const kind of ['water', 'crates', 'gas']) assert.ok(grocery.props.includes(kind));
  for (const kind of ['cart', 'set', 'parasol', 'board']) assert.ok(food.props.includes(kind));
  for (const busy of [food, sample(1, 'Cà phê'), sample(6, 'Sửa xe')])
    assert.ok(busy.bikes.length > grocery.bikes.length);
});

test('a hand-read shutter overrides a presumed open ground floor', () => {
  const shop = front(0, 1);
  shop.walls[0].looks = [{ hand: true, ground: 4 }];
  assert.deepEqual(layout([shop]), { props: [], bikes: [] });
});

test('meal periods, quieter intervals and closing time', () => {
  for (const h of [6, 8.99, 11, 12.99, 17, 21.99]) assert.equal(shopHours(h), MEAL);
  for (const h of [9, 10, 13, 16, 22]) assert.equal(shopHours(h), DAY);
  for (const h of [23, 24, 0, 5.99]) assert.equal(shopHours(h), CLOSED);
});

test('narrow glass shops keep a central passage, fences stay clear', () => {
  const b = front(0, 4, 7), w = b.walls[0];
  w.len = 3.4; w.a[0] = -1.7;
  const { bikes } = layout([b]);
  assert.ok(bikes.length > 0);
  for (let i = 0; i < bikes.length; i += 5) {
    const span = Math.abs(bikes[i + 2]) * .62 + .4;
    assert.ok(Math.abs(bikes[i]) >= .52 + span && Math.abs(bikes[i]) + span <= 1.7);
  }
  w.looks = [{ hand: true, ground: 6, fence: true }];
  assert.deepEqual(layout([b]), { props: [], bikes: [] });
});

test('street samples influence density without overriding the trade', () => {
  assert.ok(frontage('shop', 'Ba Cu').bikes > frontage('shop', 'Đường 3 Tháng 2').bikes);
  assert.ok(frontage('meals', 'Thống Nhất').shade > frontage('meals', 'Ba Cu').shade);
  assert.equal(frontage('repair', 'Thống Nhất').shade, 0);
});

test('a food cart stands at the door, at the counted rate, never out on the pavement', () => {
  const { spots } = layout(Array.from({ length: 400 }, (_, i) => front(i * 10, 0, 5, 'Cơm')), [], 12).props;
  const carts = spots.filter(([kind]) => kind === 'cart');
  assert.ok(carts.length > 400 * .17 && carts.length < 400 * .31, `${carts.length}`);
  assert.ok(carts.every(([, z]) => z < .5));
});
