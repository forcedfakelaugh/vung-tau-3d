// From above the town down onto the scooter in one sweep: the place stays in the picture and grows, the view turns towards the street on the way,
// and only over the last metres does it rise from the road to the horizon. Never straight down first.
import * as THREE from 'three';

const JOIN = 60, END = 9;                                 // metres from the place: where the scooter takes over, and where the sweep would end without it
const { min, max, exp, log, hypot, sin, cos, atan2 } = Math, { clamp, lerp, smootherstep } = THREE.MathUtils;
const round = a => atan2(sin(a), cos(a));

// drift: how fast the camera moves already, metres a second. target: what the light and the shadows follow in the air. near: begin just over the place, not where the camera is.
export function makeDive({ camera, spot, fov, drift, target, near = false }) {
  const at = new THREE.Vector3(spot.x, spot.y + 1.5, spot.z), o = new THREE.Vector3(), e = new THREE.Euler(), going = drift?.clone();
  const behind = spot.angle, from = camera.fov, t0 = target?.clone();
  let k = 0, t = 0, pace = near ? 1 : 0;
  o.copy(camera.position).sub(at); e.setFromQuaternion(camera.quaternion, 'YXZ');
  const r0 = near ? JOIN : max(o.length(), JOIN + 1), az = near ? behind : atan2(o.x, o.z), el = near ? .8 : Math.asin(clamp(o.y / o.length(), -1, 1));
  const turn = round(behind - az), low = clamp(el, .75, 1.05), dy = near ? 0 : round(e.y - az), dp = near ? 0 : e.x + el;      // dy, dp: how far off the middle of the picture the place is
  const time = near ? 1.2 : clamp(1.9 + log(r0 / 100) * .45, 2, 3.6), all = log(r0 / END);
  const pose = { p: new THREE.Vector3(), yaw: 0, pitch: 0, r: r0 };
  function sweep(dt) {
    t += dt; k = min(k + dt * pace / time, 1);
    const s = near ? 1 - (1 - k) ** 2 : smootherstep(k, 0, 1), a = az + turn * s, h = lerp(el, low, s), off = 1 - s;
    pose.r = r0 * exp(-all * s); pose.s = s; pose.yaw = a + dy * off; pose.pitch = -h + dp * off;
    pose.p.set(sin(a) * cos(h), sin(h), cos(a) * cos(h)).multiplyScalar(pose.r).add(at);
    if (going) pose.p.addScaledVector(going, t * exp(-t * 5));
  }
  const lens = () => { camera.fov = near ? fov : lerp(from, fov, pose.s); camera.updateProjectionMatrix(); };
  return {
    spot,
    // In the air. True once the scooter should be there.
    step(dt) {
      pace = 1; sweep(dt); camera.position.copy(pose.p); camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ'); lens(); target?.lerpVectors(t0, at, pose.s);
      return pose.r <= JOIN;
    },
    // Over the scooter, whose own view the camera has just been given. True when the two are one. `wait`: the houses there are not loaded, so slow to a stop above them.
    land(dt, wait) {
      pace += ((wait ? 0 : 1) - pace) * (1 - exp(-dt * 8)); sweep(dt);
      const w = smootherstep(log(JOIN / pose.r) / log(JOIN / END), 0, 1); e.setFromQuaternion(camera.quaternion, 'YXZ');
      camera.position.lerpVectors(pose.p, camera.position, w);
      camera.rotation.set(lerp(pose.pitch, e.x, w), pose.yaw + round(e.y - pose.yaw) * w, e.z * w, 'YXZ'); lens();
      return k === 1;
    },
  };
}
