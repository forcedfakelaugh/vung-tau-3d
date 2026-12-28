import { quayWalls, drawQuay } from '../src/quay.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeRoads, openRoads, levelRoads } from '../src/roads.js';
import { makeHeight } from '../src/height.js';
import { frame } from '../src/sites/halong/route.js';

const read = file => readFileSync(new URL('../public/data/' + file, import.meta.url));
const city = JSON.parse(read('world.json'));
const bytes = read('height.bin');
const h = Float32Array.from(new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2), v => v * city.grid.scale);
const land = makeHeight(city.grid, h);
const roads = openRoads(computeRoads(city));
levelRoads(city, h, land, roads);

test('Bãi Dứa road stays level across both lanes below the usual hill cutoff', () => {
  for (let s = 1650; s <= 1910; s++) {
    const f = frame(s);
    assert.ok(Math.abs(land(...f.at(-6)) - land(...f.at(6))) < .65, 'station ' + s);
  }
});

test('Dốc Nghinh Phong không có hõm và mép đường không sụt', () => {
  const p = city.roads.find(r => r[2][0] === -1184.5 && r[2][1] === -304.5)[2], line = []; let low = 0;
  for (let i = 2; i < p.length; i += 2) {
    const l = Math.hypot(p[i] - p[i-2], p[i+1] - p[i-1]), u = (p[i] - p[i-2]) / l, v = (p[i+1] - p[i-1]) / l;
    for (let t = 0; t < l; t += 2) { const x = p[i-2] + u*t, z = p[i-1] + v*t; if (z > 1050) line.push([-7, 0, 7].map(e => land(x - v*e, z + u*e))); }
  }
  assert.ok(line.length > 500);
  const mid = line.map(q => q[1]), up = []; let top = 0;
  for (const y of mid) up.push(top = Math.max(top, y));
  top = 0;
  for (let i = mid.length - 1; i >= 0; i--) { top = Math.max(top, mid[i]); low = Math.max(low, Math.min(top, up[i]) - mid[i]); }
  assert.ok(low < 2.5, 'hõm ' + low);
  for (const [a, , b] of line) assert.ok(Math.abs(a - b) < .4);
});

test('Đường ven biển nằm đúng cao độ đo từ ảnh', () => {
  for (const { street, points } of JSON.parse(readFileSync(new URL('../data/raw/road_heights.json', import.meta.url))).roads) for (const [lon, lat, y] of points.slice(2, -2)) {
    const got = land((lon - 107.083) * 111320 * Math.cos(10.337 * Math.PI / 180), (10.337 - lat) * 110574);
    assert.ok(Math.abs(got - y) < 3, `${street} ${lon},${lat}: ${got} thay vì ${y}`);
  }
});

for (const [name, width] of [['Hạ Long', 14], ['Trần Phú', 9]]) {
  test(name + ' has less than 2% cross slope at 95% of samples', () => {
    const st = roads.streets.find(s => s.cls === 'primary' && s.w === width && s.len > 3000);
    const slopes = [];
    for (let s = 0; s < st.len; s += 5) {
      const [x, z, u, v] = roads.point(st, s);
      slopes.push(Math.abs(land(x - 6*v, z + 6*u) - land(x + 6*v, z - 6*u)) / 12);
    }
    slopes.sort((a, b) => a - b);
    assert.ok(slopes[Math.floor(slopes.length * .95)] < .02);
  });
}

test('The exposed base follows the downhill frontage without changing the surveyed height', async () => {
  const { makePlan, BLANK } = await import('../src/facadePlan.js');
  const house = [7.6, 0, [-1090, 460, -1075, 460, -1075, 480, -1090, 480]];
  const [b] = makePlan([house], x => 3 + (x + 1090) * 2);
  assert.equal(b.h, 7.6);
  assert.ok(b.hi > b.lo && b.hi - b.lo < 9);
  assert.ok(b.walls.every(w => w.kind !== BLANK));
  const [flat] = makePlan([house], () => 12);
  assert.equal(flat.hi, 12);
});

test('Ô Cấp retains mature roadside trees outside the carriageway', () => {
  const { size, x0, z0 } = city.tile;
  let count = 0;
  for (const key of Object.keys(city.tiles)) {
    const [i, j] = key.split('_').map(Number), x = x0 + i * size, z = z0 + j * size;
    if (x > -1050 || x + size < -1300 || z > 500 || z + size < 70) continue;
    const { street } = JSON.parse(read('t/' + key + '.json'));
    for (let t = 0; t < street.length; t += 5) {
      const u = x + street[t] / 10, v = z + street[t + 1] / 10;
      if (v < 100 || v > 460 || ![2, 3].includes(street[t + 2] & 15)) continue;
      const sample = roads.probe(u, v);
      if (sample.dc > 2 || roads.streets[sample.id[sample.near]]?.w !== 14) continue;
      assert.ok(sample.dc > .3);
      if (street[t + 3] >= 90 && street[t + 4] >= 100) count++;
    }
  }
  assert.ok(count >= 12, String(count));
});

test('Kè Trần Phú bám đất và không lấn lòng đường', () => {
  const walls = [...quayWalls(city, roads, land).values()].flat();
  const runs = new Map();
  for (const w of walls) {
    const [x,z,u,v,,style] = w;
    runs.set(style, (runs.get(style) || 0) + Math.hypot(x-u,z-v));
    const faces = [];
    drawQuay({ plane: p => faces.push(p) }, w, land, 1);
    for (const [a,y,b] of faces.flat()) {
      assert.ok(Number.isFinite(y) && roads.probe(a,b).dc > .2);
    }
    for (const [a,y,b] of [faces[0][0], faces[0][3], faces[2][1], faces[2][2]]) {
      assert.ok(y <= land(a,b), [a,y,b].join(','));
    }
  }
  assert.ok(runs.get(8) > 380 && runs.get(9) > 400 && runs.get(10) > 490);
});
