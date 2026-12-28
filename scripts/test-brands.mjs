import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fitBox, shelves, wordBox } from '../src/brand-fit.js';
const F = JSON.parse(fs.readFileSync(new URL('../src/brand-fronts.json', import.meta.url))), boards = F.flatMap(f => f[5]);

test('a logo keeps its shape and stays in the middle of its box', () => {
  assert.deepEqual(fitBox([0, 4, 0, 1], 2), [1, 3, 0, 1]);
  assert.deepEqual(fitBox([0, 2, 0, 4], 1), [0, 2, 1, 3]);
});
test('words keep clear of the logo and inside the board', () => {
  const b = [0, 6, 3, 4], a = [.3, 2, 3.2, 3.8], w = wordBox(b, a);
  assert.ok(w[0] >= a[1] && w[1] <= b[1] && w[2] >= b[2] && w[3] <= b[3] && w[3] - w[2] < a[3] - a[2]);
  assert.equal(wordBox([0, 2, 0, 1], [0, 2, 0, 1]), null);
});
test('pictures on the sheet do not overlap', () => {
  const s = [[50, 20], [40, 30], [60, 10], [30, 30]], p = shelves(s, 100, 100);
  for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) assert.ok(p[i][0] + s[i][0] <= p[j][0] || p[j][0] + s[j][0] <= p[i][0] || p[i][1] + s[i][1] <= p[j][1] || p[j][1] + s[j][1] <= p[i][1]);
  assert.equal(shelves([[200, 10]], 100, 100), null);
});
test('every board shows something (some real ones could not be read), and has a sound box', () => {
  assert.ok(F.length > 80);
  for (const b of boards) {
    assert.ok(b.l || b.t || b.bg, JSON.stringify(b)); if (b.l) assert.ok(fs.existsSync(new URL(`../public/logo/${b.l}.webp`, import.meta.url)), b.l);
    assert.ok(b.b[1] > b.b[0] && b.b[3] > b.b[2] && b.b[3] < 60, JSON.stringify(b));
  }
});
test('every logo a landmark asks for is a file, named without .webp', () => {
  const dir = new URL('../src/sites/', import.meta.url); let n = 0;
  for (const id of fs.readdirSync(dir)) {
    const f = new URL(`${id}/build.js`, dir); if (!fs.existsSync(f)) continue;
    for (const [, list] of fs.readFileSync(f, 'utf8').matchAll(/export const logos\s*=\s*\[([^\]]*)\]/g))
      for (const [, l] of list.matchAll(/['"]([^'"]+)['"]/g)) { n++; assert.ok(fs.existsSync(new URL(`../public/logo/${l}.webp`, import.meta.url)), `${id}: ${l}`); }
  }
  assert.ok(n > 10);
});
