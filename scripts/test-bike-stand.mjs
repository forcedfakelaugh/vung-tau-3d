import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location ??= { search: '?quality=full' }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const { BIKES, bike, stand } = await import('../src/vehicles-bikes.js'), { dressBike } = await import('../src/vehicles-wear.js');

// anything well off the centre line that reaches the road is a stand
const propped = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getX(i) < -.14 && p.getY(i) < .1) return true; return false; };

test('only a parked bike has its stand down', () => {
  for (const kind of BIKES) for (const q of [.55, .2]) assert.equal(propped(bike(kind, q)), false, kind);
  assert.equal(propped(stand(.55)), true);
  for (let i = 0; i < 40; i++) {
    assert.equal(dressBike(i, false).parts.some(p => p[0] === 'stand'), false);
    assert.equal(dressBike(i, true).parts.filter(p => p[0] === 'stand').length, 1);
  }
});
