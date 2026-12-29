// The player's rider: feet on the board while riding, toes on the road at a stop, nothing moving when motion is reduced.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makePose } from '../src/bike-pose.js';

const TOE = [new THREE.Vector3(-.043, -.086, -.177), new THREE.Vector3(.043, -.086, -.177)];
function settle(speed, whole, lean = 0) {
  const g = new THREE.Group(), p = makePose(g, -.22); for (let i = 0; i < 200; i++) p.update(.02, speed, lean, 0, whole, true);
  g.updateMatrixWorld(true); const foot = p.skeleton.bones[6]; return { p, g, toes: TOE.map(v => v.clone().applyMatrix4(foot.matrixWorld)) };
}
test('chân trái chạm mặt đường khi dừng', () => { for (const t of settle(0, true).toes) { assert.ok(Math.abs(t.y) < .012, `mũi chân cao ${t.y}`); assert.ok(t.x < -.2, 'ra ngoài thân xe'); } });
test('chân ở trên sàn khi chạy và khi nhìn từ mắt người lái', () => { for (const [v, whole] of [[10, true], [0, false]]) for (const t of settle(v, whole).toes) assert.ok(Math.abs(t.y - .374) < .002, `${t.y}`); });
test('trọng số xương của mỗi đỉnh cộng lại bằng 1', () => {
  const { p } = settle(0, true);
  for (const part of ['legs', 'trunk']) { const g = p.weigh(new THREE.BoxGeometry(.5, 1.4, .5, 8, 20, 8).translate(0, .9, -.2), part), w = g.attributes.skinWeight; for (let i = 0; i < w.count; i++) assert.ok(Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) < 1e-5); }
});
test('giảm chuyển động: đứng yên thì không cử động', () => { const { p, g } = settle(0, true), at = () => { g.updateMatrixWorld(true); return p.skeleton.bones.flatMap(b => b.matrixWorld.elements); }, a = at(); for (let i = 0; i < 100; i++) p.update(.02, 0, 0, 0, true, true); at().forEach((v, i) => assert.ok(Math.abs(v - a[i]) < 1e-6)); });
