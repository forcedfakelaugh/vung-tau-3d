import * as THREE from 'three';

// How the player's rider moves: a foot goes down at a stop, the trunk follows throttle, brakes and bends, the head looks
// into the bend, the back of the shirt fills with wind. Rest pose in metres, forward is -z, right side given, left mirrored.
export const JOINTS = { hip: [0, .87, .14], neck: [0, 1.37, .02], head: [0, 1.5, -.02], elbow: [.27, 1.12, -.1], wrist: [.3, 1, -.3], knee: [.17, .8, -.3], ankle: [.15, .46, -.22] };
const V = (...a) => new THREE.Vector3(...a), { clamp, smoothstep: smooth, lerp } = THREE.MathUtils;
const NAMES = ['hips', 'trunk', 'head', 'shirt', 'thigh', 'shin', 'foot', 'armR', 'armL'], SHOULDER = [.146, 1.276, .039], TIP = .15;   // TIP: height of the ankle when the toes stand on the road

export function makePose(group, shift) {
  const J = Object.fromEntries(Object.entries(JOINTS).map(([k, [x, y, z]]) => [k, V(x, y, z + shift)])), left = v => V(-v.x, v.y, v.z);
  const rest = { hips: J.hip, trunk: J.hip, head: J.neck, shirt: V(0, 1.05, .2 + shift), thigh: V(-.085, J.hip.y - .01, J.hip.z - .02), shin: left(J.knee), foot: left(J.ankle), armR: V(SHOULDER[0], SHOULDER[1], SHOULDER[2] + shift), armL: V(-SHOULDER[0], SHOULDER[1], SHOULDER[2] + shift) };
  const B = {}; for (const n of NAMES) { B[n] = new THREE.Bone(); B[n].position.copy(rest[n]); }
  const at = { hips: group, trunk: B.hips, head: B.trunk, shirt: B.trunk, thigh: group, shin: group, foot: group, armR: group, armL: group };      // the leg is laid by hand, joint by joint
  for (const n of NAMES) { at[n].add(B[n]); if (at[n] !== group) B[n].position.sub(rest[n === 'trunk' ? 'hips' : 'trunk']); }
  const home = Object.fromEntries(NAMES.map(n => [n, B[n].position.clone()]));
  const skeleton = new THREE.Skeleton(NAMES.map(n => B[n]), NAMES.map(n => new THREE.Matrix4().setPosition(rest[n]).invert()));

  // Which bones carry each corner of a body part, from where it lies in the rest pose.
  const legDir = rest.shin.clone().sub(rest.thigh), long = legDir.length(), shinDir = rest.foot.clone().sub(rest.shin), low = shinDir.length(); legDir.normalize(); shinDir.normalize();
  const armDir = [J.elbow.clone().sub(rest.armR).normalize(), left(J.elbow).sub(rest.armL).normalize()];
  const fold = legDir.clone().add(shinDir).normalize();
  function weigh(geo, part) {
    const P = geo.attributes.position, idx = new Uint16Array(P.count * 4), w = new Float32Array(P.count * 4), p = V(), q = V();
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); let set;
      if (part === 'legs') {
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
    B.trunk.rotation.set(-.07 - .06 * tuck - .16 * Math.abs(bar) + clamp(push * .014, -.11, .06) + breath, bar * .36, -lean * .3 - tip * .8);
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
  const arm = (i, from, to) => { const b = i ? B.armR : B.armL; b.position.copy(from); b.quaternion.setFromUnitVectors(armDir[i ? 0 : 1], d.subVectors(to, from).normalize()); };   // i: 0 left, 1 right
  return { skeleton, weigh, update, shoulder, arm };
}

export const WRIST = [.004, .028, .146], UPPER = .3;
export function armReach(pose, shoulder, elbow, wrist) {
  const axis = V(), pole = V();
  return (i, seen, front, GRIP, PIVOT) => {
    const s = i * 2 - 1; wrist.set(s * (GRIP[0] + WRIST[0]), GRIP[1] + WRIST[1], GRIP[2] + WRIST[2] - PIVOT).applyMatrix4(front); seen ? pose.shoulder(shoulder, s) : shoulder.set(s * .3, 1.13, .06);   // through the rider's eyes the arms come in from below
    axis.subVectors(wrist, shoulder); const D = axis.length(), [u, f] = seen ? [.262, .218] : [UPPER, .27], k = Math.max(1, D / (u + f - .006)), U = u * k, F = f * k;      // at full lock the outer arm gives a little
    const along = (D * D + U * U - F * F) / (2 * D), out = Math.sqrt(Math.max(U * U - along * along, 0)); axis.normalize();
    pole.set(s * (seen ? .28 : .75), -1, .15).addScaledVector(axis, -pole.dot(axis)).normalize(); elbow.copy(shoulder).addScaledVector(axis, along).addScaledVector(pole, out);
  };
}

// Sweep from the palm up. Keep the same vertices and transport the wrist axes around both bends.
export function bareArm(k, skin, count = 20) {
  const circle = Array.from({ length: count }, (_, j) => [Math.cos(2 * Math.PI * j / count), Math.sin(2 * Math.PI * j / count)]);
  const hand = V(), fore = V(), upper = V(), x = V(), y = V(), t = V(), inward = V(), radial = V(), p = V(), q = new THREE.Quaternion();
  let geo, row;
  function ring(center, dir, offset, w, h = w, bend = false) {
    x.applyQuaternion(q.setFromUnitVectors(t, dir)); t.copy(dir); y.crossVectors(x, t);
    for (let j = 0; j < count; j++) {
      const [a, b] = circle[j];
      radial.copy(x).multiplyScalar(a).addScaledVector(y, b);
      // Tighter round the elbow tip, more room on the inside so the skin never folds over.
      const c = radial.dot(inward), r = bend ? .004 + .015 * (c + Math.sqrt(c * c + .01)) : 1;
      p.copy(center).addScaledVector(offset, r).addScaledVector(x, a * w).addScaledVector(y, b * h);
      const i = row * count + j;
      if (geo) geo.attributes.position.setXYZ(i, p.x, p.y, p.z);
      else {
        k.vert(p.x, p.y, p.z, 0, 0, 0, skin);
        const next = row * count + (j + 1) % count;
        if (row) k.i.push(i - count, i, next - count, next - count, i, next);
      }
    }
    row++;
  }
  const axis = V(), dir = V(), offset = V(), origin = V();
  function arc(center, a, b, radius, w, h, steps, bend = false) {
    const angle = a.angleTo(b);
    axis.crossVectors(a, b).normalize(); inward.crossVectors(axis, a);
    origin.copy(inward).addScaledVector(a, -Math.tan(angle / 2));
    for (let i = 0; i <= steps; i++) {
      dir.copy(a).applyAxisAngle(axis, angle * i / steps);
      inward.crossVectors(axis, dir);
      offset.subVectors(origin, inward).multiplyScalar(radius);
      ring(center, dir, offset, w, h, bend);
    }
  }
  return (A, E, W, angle) => {
    row = 0;
    hand.set(Math.sin(angle), 0, Math.cos(angle)); t.copy(hand); x.set(hand.z, 0, -hand.x);
    fore.subVectors(E, W).normalize(); upper.subVectors(A, E).normalize();
    ring(W, hand, offset.copy(hand).multiplyScalar(-.053), .0233, .0175);
    ring(W, hand, offset.copy(hand).multiplyScalar(-.044), .024, .018);
    arc(W, hand, fore, .029, .024, .018, 7);
    for (const [f, w, h] of [[.77, .025, .020], [.61, .028, .024], [.48, .031, .0285], [.4, .0325, .031], [.34, .033, .032]]) {
      ring(E, fore, offset.subVectors(W, E).multiplyScalar(f), w, h);
    }
    arc(E, fore, upper, 1, .031, .031, 12, true);
    for (const [d, r] of [[.092, .034], [.113, .0365], [.14, .039], [.18, .04]]) ring(E, upper, offset.copy(upper).multiplyScalar(d), r);
    if (!geo) geo = k.build();
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    return geo;
  };
}
