// Moving about above the town (src/aloft.js): what is under the pointer stays under it, a press without a move is a tap.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';

globalThis.addEventListener = () => {}; globalThis.document = { querySelector: () => null, activeElement: null };
const { makeAloft, slant } = await import('../src/aloft.js');
const land = (x, z) => 60 * Math.exp(-(x * x + z * z) / 2e5) - 5;      // one hill in the sea

function rig() {
  const on = {}, W = 1200, H = 800, dom = { clientHeight: H, addEventListener: (t, f) => (on[t] ??= []).push(f), setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }) };
  const camera = new THREE.PerspectiveCamera(42, W / H, 4, 40000), taps = [], c = makeAloft({ camera, dom, land, bounds: [-9000, -9000, 9000, 9000], still: false, tap: p => taps.push(p) });
  camera.position.set(700, 600, 1500); c.target.set(0, 0, 0); c.update();
  const fire = (type, x, y, more = {}) => { for (const f of on[type] ?? []) f({ type, clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: 'mouse', deltaMode: 0, preventDefault() {}, ...more }); };
  const seen = p => { camera.updateMatrixWorld(); const v = p.clone().project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  return { c, camera, taps, fire, seen, near: (p, x, y) => { const [a, b] = seen(p); assert.ok(Math.hypot(a - x, b - y) < .5, `${a.toFixed(1)}, ${b.toFixed(1)} instead of ${x}, ${y}`); }, run: n => { for (let i = 0; i < n; i++) c.update(1 / 60); } };
}

test('dragging keeps the ground under the pointer and is no tap', () => {
  const r = rig(), p = r.c.hit(600, 420); r.fire('pointerdown', 600, 420); for (let i = 1; i < 11; i++) r.fire('pointermove', 600 + i * 20, 420 + i * 9); r.c.update();
  r.near(p, 800, 510); r.fire('pointerup', 800, 510); assert.equal(r.taps.length, 0);
});
test('the wheel comes closer to what is under the pointer, and back', () => {
  const r = rig(), p = r.c.hit(300, 500), far = r.camera.position.distanceTo(p), from = r.camera.position.clone();
  for (let i = 0; i < 4; i++) r.fire('wheel', 300, 500, { deltaY: -100 }); r.run(90); r.near(p, 300, 500); assert.ok(r.camera.position.distanceTo(p) < far * .5);
  for (let i = 0; i < 4; i++) r.fire('wheel', 300, 500, { deltaY: 100 }); r.run(90); r.near(p, 300, 500); assert.ok(r.camera.position.distanceTo(from) < 5);
  for (let k = 0; k < 9; k++) { for (let i = 0; i < 9; i++) r.fire('wheel', 300, 500, { deltaY: -200 }); r.run(60); } assert.ok(r.camera.position.y > Math.max(land(r.camera.position.x, r.camera.position.z), 0) + 6);
});
test('two fingers pinch and twist about the ground between them', () => {
  const r = rig(), p = r.c.hit(600, 450), at = (l, a, x, y) => [1, -1].forEach((s, i) => r.fire(r.down ? 'pointermove' : 'pointerdown', x + s * l * Math.cos(a), y + s * l * Math.sin(a), { pointerId: i + 1, pointerType: 'touch' }));
  const far = r.camera.position.distanceTo(p); at(80, 0, 600, 450); r.down = true; for (let i = 1; i < 11; i++) { at(80 + i * 8, i * .05, 600 + i * 3, 450 - i * 2); r.c.update(); }
  r.near(p, 630, 430); assert.ok(Math.abs(r.camera.position.distanceTo(p) / far - .5) < .03); assert.equal(r.taps.length, 0);
});
test('a press without a move is a tap on the ground there; the sky is none', () => {
  const r = rig(); r.fire('pointerdown', 500, 500); r.fire('pointermove', 502, 501); r.fire('pointerup', 502, 501); assert.equal(r.taps.length, 1); r.near(r.taps[0], 502, 501);
  r.fire('pointerdown', 500, 500, { button: 2 }); r.fire('pointerup', 500, 500, { button: 2 }); assert.equal(r.taps.length, 1); r.c.enabled = false; r.fire('pointerdown', 500, 500); r.fire('pointerup', 500, 500); assert.equal(r.taps.length, 1);
  assert.ok(slant(300) > slant(6000));
});
test('the right button turns and tilts about the middle of the picture', () => {
  const r = rig(), t = r.c.target.clone(), l = r.camera.position.distanceTo(t), y = r.camera.position.y; r.fire('pointerdown', 600, 400, { button: 2 }); for (let i = 1; i < 6; i++) r.fire('pointermove', 600 + i * 20, 400 + i * 8, { button: 2 }); r.fire('pointerup', 700, 440, { button: 2 });
  assert.ok(r.c.target.distanceTo(t) < .01); assert.ok(Math.abs(r.camera.position.distanceTo(t) - l) < .01); assert.ok(r.camera.position.y > y); assert.equal(r.taps.length, 0);
});
test('from far off it still looks down, and on the town', () => {
  const r = rig(); for (let k = 0; k < 12; k++) { for (let i = 0; i < 9; i++) r.fire('wheel', 100, 700, { deltaY: 200 }); r.run(60); }
  const t = r.c.target, l = r.camera.position.distanceTo(t); assert.ok(l > 4500 && l < r.c.maxDistance + 1, `${l} m`);
  assert.ok(Math.asin((r.camera.position.y - t.y) / l) > .55); assert.ok(Math.hypot(t.x, t.z) < 4000, `${t.x}, ${t.z}`);
});
