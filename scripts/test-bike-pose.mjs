// The player's rider: feet on the board while riding, toes on the road at a stop, nothing moving when motion is reduced.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Kit, S } from '../src/vehicles-kit.js';
import { makePose, armReach, bareArm } from '../src/bike-pose.js';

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

test('khuỷu tay không phình khi đánh lái, nghiêng người và phanh', () => {
  const A = new THREE.Vector3(), E = A.clone(), W = A.clone(), v = A.clone(), near = A.clone(), front = new THREE.Matrix4();
  const upper = new THREE.Line3(A, E), fore = new THREE.Line3(E, W);
  const distance = line => v.distanceTo(line.closestPointToPoint(v, true, near));
  const a = A.clone(), b = A.clone(), c = A.clone();
  const surfaces = [11, 15, 20].map(n => [n, bareArm(new Kit(), S.skin, n)]);
  for (const seen of [true, false]) for (const lean of [-.45, 0, .45]) for (let j = -10; j <= 10; j++) {
    const bar = j / 20, pose = makePose(new THREE.Group(), -.22), reach = armReach(pose, A, E, W);
    front.makeRotationY(bar).setPosition(0, 0, -.66);
    for (const speed of [12, 16, 9, 0]) {
      pose.update(.5, speed, lean, bar, seen, true);
      for (const side of [0, 1]) for (const [n, surface] of surfaces) {
        reach(side, seen, front, [.335, 1, -.63], -.66);
        const geo = surface(A, E, W, bar), P = geo.attributes.position;
        const radius = row => {
          let r = 0;
          for (let k = 0; k < n; k++) {
            v.fromBufferAttribute(P, row * n + k);
            r = Math.max(r, Math.min(distance(upper), distance(fore)));
          }
          return r;
        };
        // The 13 elbow rings sit between the thickest forearm ring and the upper arm.
        const limit = Math.min(radius(14), radius(28)) * 1.03;
        for (let row = 15; row <= 27; row++) assert.ok(radius(row) <= limit, `phình ở vòng ${row}, góc lái ${bar}`);
        const idx = geo.index.array;
        for (let l = 0; l < idx.length; l += 3) {
          a.fromBufferAttribute(P, idx[l]); b.fromBufferAttribute(P, idx[l + 1]); c.fromBufferAttribute(P, idx[l + 2]);
          assert.ok(b.sub(a).cross(c.sub(a)).dot(v.fromBufferAttribute(geo.attributes.normal, idx[l])) > 0, `gập mặt ở vòng ${Math.floor(idx[l] / n)}`);
        }
      }
    }
  }
});
