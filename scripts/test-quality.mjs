// Run with node --test scripts/test-quality.mjs. The renderer is stubbed to vary frame times independently of hardware.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = { search: '?quality=constructor' };
globalThis.matchMedia = () => ({ matches: false });
globalThis.document = { addEventListener() {}, hidden: false };
let saved = '{"level":"middle","scale":"bogus"}';
globalThis.localStorage = { getItem: () => saved, setItem: (_, value) => { saved = value; } };

const { Q, makeGovernor, guess } = await import('../src/quality.js');
const renderer = { getContext: () => ({ getExtension: () => null }) };
const resize = () => {};

test('ignore invalid URL and cached scale, start low on basic hardware', () => {
  const g = makeGovernor({ renderer, resize });
  assert.equal(g.pick, 'auto');
  assert.equal(g.level, 'middle');
  assert.equal(g.scale, 1);
  assert.equal(guess('Intel UHD Graphics 620', 8, 8, 1e6, false), 'light');
  assert.equal(guess('SwiftShader', 16, 16, 1e6, false), 'light');
});

test('slow frames still trigger a downgrade, even below 4 fps', async () => {
  const g = makeGovernor({ renderer, resize, change: async level => Object.assign(Q, level) });
  const start = performance.now();
  for (let n = 1; n <= 45; n++) {
    const now = start + n * 320;
    g.begin(now);
    g.end(now, false);
    await Promise.resolve();
  }
  assert.equal(g.level, 'light');
});

test('the last manual choice during shader compilation wins', async () => {
  const levels = [];
  const g = makeGovernor({ renderer, resize, change: async level => {
    await Promise.resolve();
    levels.push(level.name);
    Object.assign(Q, level);
  } });
  const ready = new Promise(resolve => { g.tell = resolve; });
  for (const name of ['full', 'middle', 'light']) g.choose(name);
  await ready;
  assert.deepEqual(levels, ['full', 'light']);
  assert.equal(g.level, g.pick);
  assert.equal(JSON.parse(saved).pick, 'light');
});

test('an iPhone starts light, and lean after iOS killed the page', async () => {
  const old = globalThis.matchMedia, search = globalThis.location, kept = globalThis.localStorage, every = globalThis.setInterval, listen = globalThis.addEventListener;
  const box = new Map([['vungtau.hinh', '{"level":"middle","pick":"auto"}']]);
  Object.assign(globalThis, { matchMedia: () => ({ matches: true }), location: { search: '' }, innerWidth: 393, innerHeight: 660, devicePixelRatio: 3, setInterval: () => 0, addEventListener() {}, localStorage: { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: k => box.delete(k) } });
  document.createElement = () => ({ getContext: () => null });
  try {
    assert.equal(guess('Apple GPU', 6, 0, 1e6, true), 'light');
    const first = await import('../src/quality.js?phone=1'); assert.equal(first.lean, false); assert.equal(first.BORN.name, 'light');      // although "middle" was kept from before
    box.set('vungtau.hinh', '{"pick":"full"}');
    const second = await import('../src/quality.js?phone=2'); assert.equal(second.killed, true); assert.equal(second.lean, true); assert.equal(second.BORN.name, 'light');      // the mark was never taken away
    box.delete('vungtau.dangmo');
    const third = await import('../src/quality.js?phone=3'); assert.equal(third.killed, false); assert.equal(third.lean, true);
  } finally { Object.assign(globalThis, { matchMedia: old, location: search, localStorage: kept, setInterval: every, addEventListener: listen }); }
});
