import test from 'node:test';
import assert from 'node:assert/strict';
import { makePlan, readLook, setPaints, R_FLAT, R_TILE, R_SHEET } from '../src/facadePlan.js';
import { applyPlaces, houseKey } from '../src/places.js';
import { terrace, shellOf, frontBay } from '../src/facadeShell.js';

const make = look => makePlan([[7.2, 0, [0, 0, 5, 0, 5, 12, 0, 12]]], () => 0,
  [['residential', 6, [-15, -7, 20, -7]]], null, 1, null, () => [1, look])[0];

test('old numeric looks and partially observed hand fronts', () => {
  assert.deepEqual(readLook(4 + 12 + 72), { ground: 6, balcony: 2, roof: 0, sign: 0, gate: -1 });
  assert.equal(readLook([0]).ground, null);
  assert.equal(readLook([1]).ground, 0);
  assert.equal(readLook([6]).fence, true);
  assert.equal(readLook([6]).ground, 6);
  assert.equal(readLook([14]).balcony, 2);
});

test('hand sign replaces a guessed tenant at the door, with measured colours and position', () => {
  setPaints(['#ccccbb', '#333333', '#aabbcc', '#c8141e', '#ffffff']);
  for (const [where, position] of ['over door', 'full width', 'roof', 'vertical'].entries()) {
    const b = make([3 + 14, 2, 3, 4, 5, where, 'Quán Mẫu']);
    const w = b.walls[b.front];
    applyPlaces([b], { houses: { [houseKey(b)]: { p: [[b.front, .5, 4, 1, 'Old name']] } } });
    assert.equal(w.paints[0], '#ccccbb');
    assert.equal(w.looks[0].trim, '#333333');
    assert.equal(w.looks[0].awning, '#aabbcc');
    assert.equal(w.fronts[0].what, 5);
    assert.equal(w.fronts[0].signs.length, 1);
    const s = w.fronts[0].signs[0];
    assert.deepEqual([s.text, s.bg, s.fg, s.where], ['Quán Mẫu', '#c8141e', '#ffffff', position]);
  }
});

test('roof codes distinguish flat decks, gables, hips, metal and terraces', () => {
  const buildings = [1, 2, 3, 4, 5].map(roof => make([roof * 21]));
  assert.deepEqual(buildings.map(b => b.roof), [R_FLAT, R_TILE, R_TILE, R_SHEET, R_FLAT]);
  assert.equal(terrace(buildings[0], 1).kind, 'bare');
  assert.equal(terrace(buildings[4], 1).kind, 'canopy');
  assert.deepEqual(buildings.slice(1).map(b => b.caps[0].kind), [2, 3, 4, 5]);
  const peak = b => {
    const s = shellOf([b]), w = b.walls[b.front], depths = [];
    for (let k = 0; k < s.pos.length; k += 3) if (s.pos[k + 1] === s.hi)
      depths.push((w.a[0] - s.pos[k]) * w.nx + (w.a[1] - s.pos[k + 2]) * w.nz);
    assert.ok(s.hi > b.h && Math.max(...depths) < 6);
    return Math.min(...depths);
  };
  assert.ok(Math.abs(peak(buildings[1])) < 1e-5);
  assert.ok(peak(buildings[2]) > 0);
  peak(buildings[3]); peak(buildings[4]);
});

test('two roofs on a stepped outline respect both the shared wall and the notch', () => {
  const ring = [0, 0, 10, 0, 10, 12, 4, 12, 4, 2, 0, 2];
  const [b] = makePlan([[7.2, 0, ring]], () => 0, [], null, 1, null,
    () => ({ w: 4, f: [1, [42], 1, [105]] }));
  assert.deepEqual(b.caps.map(c => c.kind), [2, 5]);
  const a = frontBay(b, 0, 5), c = frontBay(b, 1, 5);
  assert.ok(a.r <= 5 && c.l >= 5);
  assert.ok(a.depth > 5 && c.depth === 2);
  assert.ok(shellOf([b]).pos.every(Number.isFinite));
});

test('lettering on the awning keeps the shop trade and replaces the board', () => {
  const b = make([3, 0, 3, 4, 5, 64 + 9 * 4, 'NGHỆ THUẬT TÓC']);
  applyPlaces([b], {});
  const [sign] = b.walls[b.front].fronts[0].signs;
  assert.equal(sign.where, 'valance');
  assert.equal(sign.trade, 9);
});

test('a measured upper floor overrides the shed heuristic even with global tile ids', () => {
  const ring = [0, 0, 40, 0, 40, 30, 0, 30];
  const [b] = makePlan([[7.6, 0, ring, 2]], () => 0, [], [900]);
  assert.equal(b.n, 2);
});

test('different edges of one outline keep their own doors, colours and signs', () => {
  setPaints(['#ccccbb', '#333333', '#aabbcc']);
  const record = { w: 0, f: [1, [3]], sides: { 1: [2, [3, 0, 3, 1, 2, 64, 'ĐIỆN TỬ'], 3, [2]] } };
  const [b] = makePlan([[7, 0, [0, 0, 0, 5, 10, 5, 10, 0]]], () => 0, [], null, 1, null, () => record);
  applyPlaces([b], {});
  assert.equal(b.units, 1);
  const side = b.walls[1];
  assert.equal(side.units, 2);
  assert.deepEqual(side.paints, ['#333333', '#aabbcc']);
  assert.equal(side.fronts[0].signs[0].text, 'ĐIỆN TỬ');
  assert.equal(side.fronts[1].what, 4);
});

test('a gap between two shops can borrow an awning but no lettering or trade', () => {
  const row = (x, shade) => {
    const w = { strip: 'Bình Giã', kind: 1, road: 3, len: 5, units: 1, shop: true,
      a: [x, 0], tx: 1, tz: 0, nx: 0, nz: 1, seed: 13, looks: shade ? [{ hand: true, awning: shade }] : [] };
    return { type: 0, front: 0, walls: [w], cx: x, cz: 0 };
  };
  const gap = row(6), beyond = row(20), a = row(0, '#556677'), b = row(14, '#778899');
  applyPlaces([gap, b, beyond, a], {});
  const w = gap.walls[0];
  assert.equal(w.shade[0], '#556677');
  assert.equal(w.fronts[0].signs.length, 0);
  assert.equal(beyond.walls[0].shade, undefined);
  assert.equal(a.walls[0].shade, undefined);
});
