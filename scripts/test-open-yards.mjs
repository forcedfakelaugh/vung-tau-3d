import test from 'node:test'; import assert from 'node:assert/strict'; import { cut, isShop, openYards } from './open_yards.mjs';
const s = { a: [0, 0], u: [1, 0], n: [0, 1], len: 5, deep: 6 };
test('a wall across the shop front is opened, its ends stay', () => assert.deepEqual(cut([-3, 4, 8, 4, 1], s), [[-3, 4, .3, 4, 1], [4.8, 4, 8, 4, 1]]));
test('walls beside, behind or beyond the strip are left alone', () => { for (const w of [[0, 1, 0, 5, 0], [0, -2, 5, -2, 0], [-3, 7, 8, 7, 0]]) { const l = cut(w, s); assert.equal(l.length, 1); assert.equal(l[0], w); } });
test('twice gives the same, and only shops open', () => { const t = [{ yards: [[-3, 4, 8, 4, 1]] }]; assert.equal(openYards(t, [s]).gone, 1); const once = JSON.stringify(t); assert.equal(openYards(t, [s]).gone, 0); assert.equal(JSON.stringify(t), once); assert.equal(isShop({ ground: 'fence' }), false); });
