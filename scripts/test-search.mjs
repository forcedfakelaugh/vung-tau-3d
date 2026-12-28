// "Tìm phố, chỗ quen" and the links of "Gửi chỗ này"
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { doorStops, find, fold, makeIndex, readView, streetStops, writeView } from '../src/search.js';
import { searchIndex } from './search_index.mjs';
const J = f => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url))), W = J('world.json'), N = J('p/streets.json'), file = J('search.json');
const index = makeIndex(N, W.roads, file, [{ name: 'Lapen Center' }]), first = q => find(index, q)[0], streets = q => find(index, q, 1e4).filter(e => e.kind === 'street');

test('a street is found with and without marks, capitals and "đường"', () => {
  for (const [name, ...typed] of [
    ['Lê Lợi', 'Lê Lợi', 'le loi', 'LE LOI', 'đường Lê Lợi', 'duong le loi', 'Đường  lê lợi ', 'phố lê lợi', 'le lo', 'leloi'],
    ['Thùy Vân', 'thuy van', 'Thuỳ Vân', 'Thùy Vân', 'thùy vân'.normalize('NFD')], ['Lý Thường Kiệt', 'ly thuong kiet', 'li thuong kiet'],
    ['Ba Cu', 'bacu', 'ba cu', 'đường ba cu'], ['Đồ Chiểu', 'do chieu', 'đồ chiểu'], ['Phan Chu Trinh', 'phan châu trinh', 'phan chu trinh'],
    ['Đường 30 Tháng 4', '30/4', '30-4', 'đường 30/4', '30 thang 4', 'ba mươi tháng tư'], ['Đường 3 Tháng 2', '3/2', '3 tháng 2', 'duong 3 thang 2'], ['Đường 2 Tháng 9', '2/9'],
    ['Dương Vân Nga', 'duong van nga', 'Dương Vân Nga', 'đường dương vân nga'], ['Hẻm 105 Lê Lợi', 'hem 105 le loi', '105 lê lợi']]) for (const q of typed) assert.equal(first(q)?.name, name, q);
});
test('pieces of one street are one result, streets that share a name are told apart', () => {
  for (const q of ['Lê Lợi', 'Trương Công Định', 'Quang Trung', 'Đô Lương', 'Hẻm 105 Lê Lợi']) { const l = streets(q).filter(e => e.keys.includes(fold(q))); assert.equal(l.length, 1, q); assert.ok(l[0].ids.length > 1, q); }
  const five = streets('đường số 11').filter(e => e.name === 'Đường số 11'); assert.equal(five.length, 2); assert.notEqual(five[0].note, five[1].note);
  const named = new Set(index.flatMap(e => e.ids ?? [])); N.roads.forEach((n, i) => assert.equal(named.has(i), n >= 0, `road ${i}`));
});
test('places by name, alone or with their street', () => {
  assert.equal(first('lapen').name, 'Lapen Center'); assert.equal(find(index, 'lapen center').filter(e => e.name === 'Lapen Center').length, 1);
  const h = first('highlands thuy van'); assert.match(h.name, /highlands/i); assert.match(h.note, /Thùy Vân/);
  for (const q of ['', '  ', '/', '...', 'xyzzyq']) assert.deepEqual(find(index, q), [], q);
});
test('search.json is what the data gives, and gives twice', () => { const a = JSON.stringify(searchIndex()); assert.equal(a, JSON.stringify(file), 'chạy node scripts/search_index.mjs'); assert.equal(JSON.stringify(searchIndex()), a); });
test('no glyph that phones draw badly, nothing but text in the names', () => { for (const e of index) assert.doesNotMatch(e.name + e.note, /[\u2196-\u2199\u2b08-\u2b0b<>]/, e.name); });

const away = (p, x, z) => { let d = 1e9; for (let i = 2; i < p.length; i += 2) { const ex = p[i] - p[i - 2], ez = p[i + 1] - p[i - 1], t = Math.max(0, Math.min(1, ((x - p[i - 2]) * ex + (z - p[i - 1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(p[i - 2] + ex * t - x, p[i - 1] + ez * t - z)); } return d; };
test('every street has a stop on its own line, along it', () => {
  for (const e of index) if (e.ids) { const [s] = streetStops(W.roads, e.ids); assert.ok(s, e.name); assert.ok(e.ids.includes(s.id)); assert.ok(away(W.roads[s.id][2], s.x, s.z) < .01, e.name); assert.ok(Math.abs(Math.hypot(s.ex, s.ez) - 1) < 1e-9); }
  assert.equal(streetStops(W.roads, first('le loi').ids)[0].busy, false);
});
test('a door on the right hand, a few metres ahead', () => {
  const roads = [['residential', 6, [0, 100, 0, 0, 0, -100]]];        // runs north
  for (const [x, facing, way] of [[8, -Math.PI / 2, 1], [-8, Math.PI / 2, -1]]) {
    const [s] = doorStops(roads, { x, z: -30, facing }), b = s.before(s.side); assert.equal(s.side, way); assert.ok(Math.abs(b.x) < 1e-9); assert.ok(Math.abs(b.z - (-30 + 9 * way)) < 1e-9);
  }
  const [s] = doorStops(roads, { x: 8, z: 4 }), b = s.before(1); assert.ok(Math.abs(b.z - 13) < 1e-9 && b.ez === -1, 'over a corner of the line');
  assert.deepEqual(doorStops(roads, { x: 500, z: 0 }), []);
  assert.equal(doorStops([...roads, ['service', 3.5, [60, 100, 60, -100]]], { x: 8, z: -30 }).length, 1, 'only streets about as near as the nearest');
  let none = 0; index.filter(e => e.kind === 'place').forEach((e, i) => { if (i % 15 === 0 && !doorStops(W.roads, e).length) none++; }); assert.ok(none < 5, `${none} places without a street`);
});

const G = W.grid;
test('a link keeps the spot and the view', () => {
  for (const v of [{ kind: 'xe', x: -860.77, y: 7.57, z: -2419.67, heading: -.12, yaw: 7, pitch: -.2 }, { kind: 'sau', x: 1256.2, y: 4.25, z: -617.2, heading: 2.5, yaw: 2.5, pitch: 0 }]) {
    const t = writeView(v), r = readView(t, G); assert.match(t, /^[a-z]+(_-?[\d.]+){6}$/); assert.equal(r.kind, v.kind); assert.equal(new URLSearchParams(`cho=${t}`).get('cho'), t);
    for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(r[k] - v[k]) < .051); for (const k of ['heading', 'yaw', 'pitch']) assert.ok(Math.abs(Math.sin((r[k] - v[k]) / 2)) < .001);
  }
  const f = { kind: 'bay', camera: [1030, 660, 2700], target: [-20, 40, 800] }; assert.deepEqual(readView(writeView(f), G), f);
});
test('bad and out-of-town links lead nowhere', () => {
  const good = 'xe_-860.8_7.6_-2419.7_-6.9_-6.9_-11.5'; assert.ok(readView(good, G));
  for (const t of [null, '', 'xe', 'xe_1_2_3', `${good}_1`, 'di_-860.8_7.6_-2419.7_0_0_0', 'xe_NaN_0_0_0_0_0', 'xe_1e3_0_0_0_0_0', 'xe_Infinity_0_0_0_0_0', 'xe__0_0_0_0_0', 'xe_99999_5_0_0_0_0', 'xe_0_5_9000_0_0_0', 'xe_0_5000_0_0_0_0', 'xe_0_5_0_0_0_90', 'bay_0_100_0_50000_0_0', 'bay_0_100_0_0_100_0', 'bay_90000_100_0_0_0_0', '<script>_0_0_0_0_0_0', 'xe 0 5 0 0 0 0']) assert.equal(readView(t, G), null, String(t));
});
