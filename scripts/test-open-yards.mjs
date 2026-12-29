import test from 'node:test'; import assert from 'node:assert/strict'; import { cut, isShop, openYards, clearRoads, dropLoose } from './open_yards.mjs';
const s = { a: [0, 0], u: [1, 0], n: [0, 1], len: 5, deep: 6 };
test('a wall across the shop front is opened, its ends stay', () => assert.deepEqual(cut([-3, 4, 8, 4, 1], s), [[-3, 4, .3, 4, 1], [4.8, 4, 8, 4, 1]]));
test('walls beside, behind or beyond the strip are left alone', () => { for (const w of [[0, 1, 0, 5, 0], [0, -2, 5, -2, 0], [-3, 7, 8, 7, 0]]) { const l = cut(w, s); assert.equal(l.length, 1); assert.equal(l[0], w); } });
test('twice gives the same, and only shops open', () => { const t = [{ yards: [[-3, 4, 8, 4, 1]] }]; assert.equal(openYards(t, [s]).gone, 1); const once = JSON.stringify(t); assert.equal(openYards(t, [s]).gone, 0); assert.equal(JSON.stringify(t), once); assert.equal(isShop({ ground: 'fence' }), false); });

test('a guessed wall in a carriageway goes, one behind the pavement or copied from a photo stays', () => {
  const roads = [['residential', 8, [0, 0, 60, 0]], ['footway', 2, [0, 20, 60, 20]]], keep = [[10, 6, 16, 6, 1], [10, 20, 16, 20, 0], [10, 3, 16, 3, 0, 3]];
  const tiles = [{ yards: [[10, 4.2, 14, 4.4, 1], [20, 9, 20, 3, 0], ...keep] }, {}];
  assert.equal(clearRoads(tiles, roads, .6).gone, 2); assert.deepEqual(tiles[0].yards, keep);
});

test('a guessed gate that touches no house goes, a wall between two houses or copied from a photo stays', () => {
  const house = x => [6, 0, [x, 0, x + 5, 0, x + 5, 8, x, 8]], keep = [[5.5, 4, 8, 4, 0], [8, 4, 11, 4, 1], [11, 4, 14.5, 4, 0], [40, 4, 44, 4, 0, 3]];
  const loose = [[60, 4, 63, 4, 1], [20.5, 4, 26, 4, 0], [26, 4, 28, 4, 1]];
  const tiles = [{ buildings: [house(0)], yards: [...keep, ...loose] }, { buildings: [house(15)] }];
  assert.equal(dropLoose(tiles, 1.2).gone, 3); assert.deepEqual(tiles[0].yards, keep); assert.equal(dropLoose(tiles, 1.2).gone, 0);
});
