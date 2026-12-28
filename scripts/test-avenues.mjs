import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { REAL, REAL_ROWS, realOf } from '../src/streets-real.js';
import { computeRoads, openRoads } from '../src/roads.js';
import { streetScale } from '../src/plants-street.js';

const read = file => JSON.parse(fs.readFileSync(new URL('../' + file, import.meta.url)));
test('the red footpath leaves room for the planted strip on narrow service roads', () => {
  for (const r of REAL.filter(r => r.verge)) {
    assert.ok(REAL_ROWS[r.id][2] & 16);
    const roads = openRoads(computeRoads({ grid: { x0: -50, z0: -50, nx: 11, nz: 11, step: 10 },
      roads: [['secondary', 5, [-40, 0, 40, 0], r.id]] }));
    assert.ok(roads.probe(0, 4.8).dp < 0);
    assert.ok(roads.probe(0, 6).dp > 0);
  }
});

test('the middle stretch of Võ Văn Kiệt carries both directions', () => {
  const { roads } = read('public/data/world.json');
  const names = read('public/data/p/streets.json');
  const main = roads.filter((r, i) => names.streets[names.roads[i]] === 'Võ Văn Kiệt' && r[1] >= 12);
  assert.ok(main.length);
  for (const [, , , id] of main) {
    const r = realOf(id);
    assert.equal(r.half, 0);
    assert.equal(r.mid, 1);
    assert.ok(r.shoulder);
  }
});

test('young median palms keep their scale without shrinking trees over shops', () => {
  assert.ok(streetScale(40, 6, 5, true) < streetScale(40, 6, 5));
  for (const s of Object.values(read('data/raw/street_trees.json').streets)) if (s.median) {
    const [gap, height, crown, kind] = s.median;
    assert.ok(gap > crown && crown > 0 && height > 0);
    assert.ok(['codau', 'muong', 'cau'].includes(kind));
  }
});

test('surveyed median rows have roots clear of both carriageways', () => {
  const city = read('public/data/world.json'), roads = openRoads(computeRoads(city));
  const { x0, z0, size } = city.tile, street = 'Nguyễn An Ninh';
  const rows = read('data/raw/street_trees.json').streets[street].medianRows;
  const counts = rows.map(() => 0);
  for (const key of Object.keys(city.tiles)) {
    const [i,j] = key.split('_').map(Number), X = x0+i*size, Z = z0+j*size;
    if (X+size < rows[0][0] || X > rows.at(-1)[1] || Z+size < -3000 || Z > -1800) continue;
    const trees = read('public/data/t/'+key+'.json').street ?? [];
    for (let k=0;k<trees.length;k+=5) {
      const x = X+trees[k]/10, z = Z+trees[k+1]/10;
      const index = rows.findIndex(([a,b]) => a <= x && x < b);
      if (index < 0) continue;
      const f = roads.probe(x,z);
      let halves = 0;
      for (let j=0;j<f.n;j++) if (f.d[j] < 5 && realOf(roads.streets[f.id[j]].real)?.on[0] === street) halves++;
      if (halves < 2) continue;
      assert.ok(f.dc >= .3, x+' '+z);
      counts[index]++;
    }
  }
  assert.ok(counts.every(n => n >= 4), counts.join(','));
});

test('the median of Lê Hồng Phong carries only the surveyed palms and conifers', () => {
  const city = read('public/data/world.json'), roads = openRoads(computeRoads(city));
  const { x0, z0, size } = city.tile, street = 'Lê Hồng Phong', codes = { cau: 7, tung: 14, thong: 15 };
  const rows = read('data/raw/street_trees.json').streets[street].medianRows, counts = rows.map(() => 0);
  for (const key of Object.keys(city.tiles)) {
    const [i,j] = key.split('_').map(Number), X = x0+i*size, Z = z0+j*size;
    if (X+size < rows[0][0] || X > rows.at(-1)[1] || Z+size < -3100 || Z > -800) continue;
    const trees = read('public/data/t/'+key+'.json').street ?? [];
    for (let k=0;k<trees.length;k+=5) {
      const x = X+trees[k]/10, z = Z+trees[k+1]/10, f = roads.probe(x,z);
      const halves = []; for (let j=0;j<f.n;j++) if (f.d[j] < 5 && realOf(roads.streets[f.id[j]].real)?.on[0] === street) halves.push(j);
      const between = halves.some(a => halves.some(b => f.ux[a]*f.ux[b]+f.uz[a]*f.uz[b] < -.8 || a !== b && f.d[a]+f.d[b] < 5));
      const index = rows.findIndex(([a,b]) => a <= x && x < b);
      if (!between || index < 0) continue;
      assert.equal(trees[k+2] & 15, codes[rows[index][5]], x+' '+z);
      assert.ok(f.dc >= .3, x+' '+z);
      counts[index]++;
    }
  }
  assert.ok(counts.every(n => n >= 15), counts.join(','));
});

test('3 Tháng 2 separates mature median crowns from the service lane saplings', () => {
  const city = read('public/data/world.json'), roads = openRoads(computeRoads(city));
  const { x0, z0, size } = city.tile, street = 'Đường 3 Tháng 2';
  const { medianRows, median } = read('data/raw/street_trees.json').streets[street];
  const counts = medianRows.map(() => [0, 0]);
  for (const key of Object.keys(city.tiles)) {
    const [i,j] = key.split('_').map(Number), X = x0+i*size, Z = z0+j*size;
    if (X+size < medianRows[0][0] || X > medianRows.at(-1)[1] || Z+size < -8150 || Z > -1350) continue;
    const trees = read('public/data/t/'+key+'.json').street ?? [];
    for (let k=0;k<trees.length;k+=5) {
      const x = X+trees[k]/10, z = Z+trees[k+1]/10;
      const index = medianRows.findIndex(([a,b]) => a <= x && x < b);
      if (index < 0) continue;
      const f = roads.probe(x,z), halves = [];
      for (let j=0;j<f.n;j++) {
        const row = realOf(roads.streets[f.id[j]].real);
        if (f.d[j] < 5 && row?.on[0] === street) halves.push(row.half);
      }
      if (!halves.length) continue;
      assert.ok(f.dc >= .3, x+' '+z);
      if (halves.length !== 2 || trees[k+2] !== 36) continue;
      const side = halves.includes(2), h = side ? median[1] : medianRows[index][3];
      if (Math.abs(trees[k+3]/10-h) <= .11*h) counts[index][+side]++;
    }
  }
  for (const [centre, side] of counts) assert.ok(centre >= 40 && side >= 100, JSON.stringify(counts));
});
