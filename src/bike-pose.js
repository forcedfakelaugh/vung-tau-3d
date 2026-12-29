import * as THREE from 'three';

// How the player's rider moves: a foot goes down at a stop, the trunk follows throttle, brakes and bends, the head looks
// into the bend, the back of the shirt fills with wind. Rest pose in metres, forward is -z, right side given, left mirrored.
export const JOINTS = { hip: [0, .87, .14], neck: [0, 1.37, .02], head: [0, 1.5, -.02], elbow: [.27, 1.12, -.1], wrist: [.3, 1, -.3], knee: [.17, .8, -.3], ankle: [.15, .46, -.22] };
const V = (...a) => new THREE.Vector3(...a), { clamp, smoothstep: smooth, lerp } = THREE.MathUtils;
const NAMES = ['hips', 'trunk', 'head', 'shirt', 'thigh', 'shin', 'foot', 'armR', 'armL', 'upperL', 'foreL', 'upperR', 'foreR'], SHOULDER = [.146, 1.276, .039], TIP = .15;   // TIP: height of the ankle when the toes stand on the road

export function makePose(group, shift) {
  const J = Object.fromEntries(Object.entries(JOINTS).map(([k, [x, y, z]]) => [k, V(x, y, z + shift)])), left = v => V(-v.x, v.y, v.z);
  const rest = { hips: J.hip, trunk: J.hip, head: J.neck, shirt: V(0, 1.05, .2 + shift), thigh: V(-.085, J.hip.y - .01, J.hip.z - .02), shin: left(J.knee), foot: left(J.ankle), armR: V(SHOULDER[0], SHOULDER[1], SHOULDER[2] + shift), armL: V(-SHOULDER[0], SHOULDER[1], SHOULDER[2] + shift), upperL: V(), foreL: V(), upperR: V(), foreR: V() };
  const B = {}; for (const n of NAMES) { B[n] = new THREE.Bone(); B[n].position.copy(rest[n]); }
  const at = { hips: group, trunk: B.hips, head: B.trunk, shirt: B.trunk, thigh: group, shin: group, foot: group, armR: group, armL: group, upperL: group, foreL: group, upperR: group, foreR: group };      // the leg is laid by hand, joint by joint
  for (const n of NAMES) { at[n].add(B[n]); if (at[n] !== group) B[n].position.sub(rest[n === 'trunk' ? 'hips' : 'trunk']); }
  const home = Object.fromEntries(NAMES.map(n => [n, B[n].position.clone()]));
  const skeleton = new THREE.Skeleton(NAMES.map(n => B[n]), NAMES.map(n => new THREE.Matrix4().setPosition(rest[n]).invert()));

  // Which bones carry each corner of a body part, from where it lies in the rest pose.
  const legDir = rest.shin.clone().sub(rest.thigh), long = legDir.length(), shinDir = rest.foot.clone().sub(rest.shin), low = shinDir.length(); legDir.normalize(); shinDir.normalize();
  const armDir = [J.elbow.clone().sub(rest.armR).normalize(), left(J.elbow).sub(rest.armL).normalize()];
  const fold = legDir.clone().add(shinDir).normalize();
  const Y = V(0, 1, 0), bound = {}, turn = new THREE.Quaternion();
  // lays a bare arm bone from a to b, turned from where it was bound by the shortest way, and stretched if need be
  function lay(n, a, b) { const o = B[n], h = bound[n]; if (!h) return; d.subVectors(b, a); o.position.copy(a); o.scale.set(1, d.length() / h.l, 1); o.quaternion.copy(h.q).premultiply(turn.setFromUnitVectors(h.d, d.normalize())); }
  function bind(n, a, b) { const D = b.clone().sub(a), l = D.length(); D.normalize(); bound[n] = { l, d: D, q: new THREE.Quaternion().setFromUnitVectors(Y, D) }; skeleton.boneInverses[NAMES.indexOf(n)].compose(a, bound[n].q, V(1, 1, 1)).invert(); }
  // joints: [shoulder, elbow, wrist], only for a bare arm, in the pose it was modelled in
  function weigh(geo, part, joints) {
    const side = part === 'armL' ? 'L' : 'R', half = joints && joints[1].clone().sub(joints[0]).normalize().add(joints[2].clone().sub(joints[1]).normalize()).normalize(); if (joints) { bind('upper' + side, joints[0], joints[1]); bind('fore' + side, joints[1], joints[2]); }
    const P = geo.attributes.position, idx = new Uint16Array(P.count * 4), w = new Float32Array(P.count * 4), p = V(), q = V();
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); let set;
      if (joints) { const f = smooth(q.subVectors(p, joints[1]).dot(half), -.045, .045), n = NAMES.indexOf('upper' + side); set = [[n, 1 - f], [n + 1, f]]; }
      else if (part === 'legs') {
        const thigh = smooth(-p.x, -.01, .05) * smooth(q.subVectors(p, rest.thigh).dot(legDir), -.04, .16), shin = smooth(-p.x, -.01, .05) * smooth(q.subVectors(p, rest.shin).dot(fold), -.045, .045) * (q.subVectors(p, rest.thigh).dot(legDir) > .2 ? 1 : 0);
        const foot = p.x < 0 ? smooth(q.subVectors(p, rest.shin).dot(shinDir), low - .05, low + .005) * shin : 0;
        set = [[0, 1 - Math.max(thigh, shin)], [4, Math.max(thigh, shin) - shin], [5, shin - foot], [6, foot]];
      } else {
        const up = (p.y - J.hip.y) / (J.neck.y - J.hip.y), head = smooth(p.y, J.neck.y - .015, J.neck.y + .06), trunk = smooth(up, -.05, .4);
        const wind = p.y < J.neck.y - .06 ? smooth(p.z - lerp(J.hip.z, J.neck.z, up), .05, .13) * Math.exp(-(((p.y - 1.05) / .15) ** 2)) * .9 : 0;
        const side = p.x > 0 ? 0 : 1, along = q.subVectors(p, side ? rest.armL : rest.armR).dot(armDir[side]), off = q.addScaledVector(armDir[side], -along).length(), arm = smooth(along, 0, .09) * (1 - smooth(off, .062, .08));   // the sleeve
        set = arm > 0 ? [[0, (1 - trunk) * (1 - arm)], [1, trunk * (1 - arm)], [7 + side, arm]] : [[0, (1 - trunk) * (1 - wind)], [1, (trunk - head) * (1 - wind)], [2, head], [3, wind]];
      }
      set.forEach(([b, v], n) => { idx[i * 4 + n] = b; w[i * 4 + n] = Math.max(v, 0); });
      const sum = w[i * 4] + w[i * 4 + 1] + w[i * 4 + 2] + w[i * 4 + 3]; for (let n = 0; n < 4; n++) w[i * 4 + n] /= sum;
    }
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); return geo;
  }

  let down = 1, before = 0, push = 0, clock = 0, tuck = 0, look = 0;
  const hip = V(), ankle = V(), knee = V(), axis = V(), pole = V(), bend = rest.shin.clone().sub(rest.thigh), road = V(), out = V(-.36, .47, -.2 + shift), d = V();
  function update(dt, speed, lean, bar, whole, calm) {
    const v = Math.abs(speed), ease = r => 1 - Math.exp(-dt * r); clock += dt;
    down = clamp(down + (v < .7 ? 2.6 : -2.2) * dt, 0, 1); const f = whole ? down * down * (3 - 2 * down) : 0;      // through the rider's eyes both feet stay on the board
    if (dt > 0) push += (clamp((v - before) / dt, -9, 5) - push) * ease(5); before = v;
    tuck += (Math.min(v / 14, 1.3) - tuck) * ease(2);
    // at a stop the scooter rests a little on the standing leg
    const tip = .055 * f; group.rotation.z = lean + tip;
    const idle = calm ? 0 : f, breath = calm ? 0 : Math.sin(clock * 1.7) * .006;
    B.trunk.rotation.set(-.05 - .07 * tuck + clamp(push * .014, -.11, .06) + breath, bar * .22, -lean * .3 - tip * .8);
    look += ((idle > .9 ? .5 * Math.sin(clock * .37) * Math.max(0, Math.sin(clock * .23)) : 0) - look) * ease(2);
    B.head.rotation.set(.04 + .06 * tuck - clamp(push * .01, -.08, .04), clamp(bar * 1.1 + lean * .5, -.6, .6) + look, -lean * .4 - tip * .2);
    const gust = calm ? .5 : .5 + .3 * Math.sin(clock * 23) + .2 * Math.sin(clock * 37 + 1);
    B.shirt.position.copy(home.shirt); B.shirt.position.z += .045 * Math.min(tuck, 1) * (.6 + .4 * gust); B.shirt.position.y += .012 * tuck * (gust - .5);

    // left foot: floorboard, out past the panel, toes on the road. The road is level while the scooter leans.
    const c = Math.cos(lean + tip), s = Math.sin(lean + tip), X = -.3, Y = TIP; road.set(X * c + Y * s, Y * c - X * s, -.1 + shift);
    ankle.copy(rest.foot).multiplyScalar((1 - f) ** 2).addScaledVector(out, 2 * f * (1 - f)).addScaledVector(road, f * f);
    hip.copy(rest.thigh); axis.subVectors(ankle, hip); const D = Math.min(axis.length(), long + low - .002), along = (D * D + long * long - low * low) / (2 * D), side = Math.sqrt(Math.max(long * long - along * along, 0)); axis.normalize();
    pole.copy(bend); pole.x -= .25 * f; pole.addScaledVector(axis, -pole.dot(axis)).normalize(); knee.copy(hip).addScaledVector(axis, along).addScaledVector(pole, side); ankle.copy(hip).addScaledVector(axis, D);
    B.thigh.quaternion.setFromUnitVectors(legDir, d.subVectors(knee, hip).normalize());
    B.shin.position.copy(knee); B.shin.quaternion.setFromUnitVectors(shinDir, d.subVectors(ankle, knee).normalize());
    B.foot.position.copy(ankle); B.foot.rotation.set(-.42 * f, .22 * f, 0);
    for (const n of ['hips', 'trunk']) B[n].updateMatrix();
  }
  // where the arm starts, in the scooter's own space
  const shoulder = (o, s) => o.set(s * SHOULDER[0], SHOULDER[1] - J.hip.y, SHOULDER[2] + shift - J.hip.z).applyMatrix4(B.trunk.matrix).applyMatrix4(B.hips.matrix);
  const arm = (i, from, to, wrist) => { const n = i ? 'R' : 'L'; lay('upper' + n, from, to); lay('fore' + n, to, wrist); const b = i ? B.armR : B.armL; b.position.copy(from); b.quaternion.setFromUnitVectors(armDir[i ? 0 : 1], d.subVectors(to, from).normalize()); };   // i: 0 left, 1 right
  return { skeleton, weigh, update, shoulder, arm };
}
