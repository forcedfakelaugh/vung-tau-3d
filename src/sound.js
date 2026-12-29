// The sound of the town. The surf, what drives by and its horns are recordings (public/sound, see docs/KYTHUAT.md); only the low hum of the player's
// electric scooter and the bells of the Catholic churches at the hours of prayer are made on the spot, from tones.
// Nothing runs all the time, it is heard as static: a vehicle sounds once, as it goes by, and away from the sea the town is quiet between two of them.
// Nothing exists before the first click or key: browsers allow no sound earlier.
const BELLS = [[-618, -1000], [-1907, -4940], [-2596, -5247], [6364, -8430], [4062, -7146], [2447, -6408], [2834, -6719], [-359, -3400], [1245, -2512], [7362, -9212], [2843, -5932], [3155, -6385], [-2275, -3703]];      // from OpenStreetMap
const PRAYER = [[4.5, 5.5], [11.75, 12.25], [17, 18.25]], REACH = [5, 12, 25, 45, 75, 120, 180, 260, 360], KEY = 'vungtau.sound', LOOP = 60;
const { hypot, min, max, random, sin, cos, PI, exp } = Math, clamp = (v, a, b) => min(max(v, a), b), ease = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// How loud the surf is at (x, y, z), 0 to 1, where it comes from, and how far off it breaks. `land`: ground height, below zero in the sea.
export function shoreFrom(land, x, y, z) {
  let sum = 0, dx = 0, dz = 0, near = Infinity; const up = max(y, 0);
  for (let i = 0; i < 16; i++) {
    const a = i * PI / 8, u = sin(a), w = cos(a), r = REACH.find(r => land(x + u * r, z + w * r) < -.4); if (!r) continue;
    const d = hypot(r, up), g = (1 - ease(r, 200, 380)) / (1 + (d / 25) ** .95); sum = max(sum, g); near = min(near, d); dx += u * g; dz += w * g;
  }
  const l = hypot(dx, dz) || 1; return { loud: sum, near, x: dx / l, z: dz / l };
}
export const praying = hour => PRAYER.some(([a, b]) => hour >= a && hour <= b);
// When and how close something at (x, z) from the listener goes by, moving at (u, w) against them: seconds from now, metres.
export function passing(x, z, u, w) { const q = u * u + w * w, t = q > .01 ? -(x * u + z * w) / q : -1; return { t, d: hypot(x + u * t, z + w * t) }; }
// public/sound/xe.mp3: seven passes of six seconds, closest at the third, then two horns of one second, each after half a second of silence.
const PASS = 3, CLIP = { bike: [.5, 7, 13.5], car: [20, 26.5, 33], bus: [39.5], horn: [46, 47.5] };

export function makeSound({ land, camera, ride, hour, traffic, still, small, button, Context = globalThis.AudioContext ?? globalThis.webkitAudioContext }) {
  let on = true, ac = null, out, town, bike, voices, waves, clips, me, last = 0, honk = 0, bell = 0, gap = 0, turn = 0, speed = 0; const heard = new WeakMap(); try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* storage unavailable */ }
  const show = () => { button.setAttribute('aria-pressed', on); button.title = `${on ? 'Tắt' : 'Bật'} âm thanh (N)`; };
  const to = (p, v, t = .15) => p.setTargetAtTime(v, ac.currentTime, t);

  function build() {
    ac = new Context({ latencyHint: 'playback' });
    const make = (kind, set = {}) => { const o = ac[`create${kind}`](); for (const k in set) if (o[k] instanceof AudioParam) o[k].value = set[k]; else o[k] = set[k]; return o; };
    const chain = (...l) => { l.reduce((p, q) => (p.connect(q), q)); return l; };
    const pan = () => ac.createStereoPanner ? make('StereoPanner') : make('Gain'), tone = (type, f) => { const o = make('Oscillator', { type, frequency: f }); o.start(); return o; };
    out = make('Gain', { gain: 0 }); chain(out, make('DynamicsCompressor', { threshold: -14, ratio: 5, attack: .004, release: .2 }), ac.destination);
    const deep = make('BiquadFilter', { type: 'highpass', frequency: 75, Q: .5 }); deep.connect(out); town = make('Gain'); town.connect(deep);              // whatever stands still while a panel is open
    const surf = make('Gain', { gain: 0 }), air = make('BiquadFilter', { type: 'lowpass', frequency: 8000 }), side = pan(); chain(surf, air, side, deep);
    waves = { surf, air, side };
    // the player's own motor
    const [m1, m2] = [tone('sine', 55), tone('sine', 110)], motor = make('Gain', { gain: 0 }), half = make('Gain', { gain: .3 }); chain(m1, motor); chain(m2, half, motor); chain(motor, make('BiquadFilter', { type: 'lowpass', frequency: 260 }), town);      // a low hum only: a real one's whine, held for minutes, hurts the ear
    bike = { m1, m2, motor };
    voices = [];
    bell = 3; honk = 8;
  }

  const right = { x: 1, z: 0 }, side = (dx, dz) => { const l = hypot(dx, dz) || 1; return clamp((dx * right.x + dz * right.z) / l, -1, 1); }, lay = (p, v, t) => { if (p.pan) to(p.pan, v, t); };
  const load = name => fetch(`${import.meta.env.BASE_URL}sound/${name}.mp3`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b));
  // Fetched only once the sea is within hearing. The file ends with its first second again, so the loop lies inside it, clear of the silence an mp3 begins with.
  function fetchSurf() {
    waves.asked = true;
    load('song-bien').then(buffer => { const s = ac.createBufferSource(); Object.assign(s, { buffer, loop: true, loopStart: .3, loopEnd: .3 + LOOP }); s.connect(waves.surf); s.start(0, .3 + random() * (LOOP - 1)); })
      .catch(() => { setTimeout(() => { waves.asked = false; }, 30000); });
  }
  function fetchClips() { clips = 'asked'; load('xe').then(b => { clips = b; }).catch(() => { setTimeout(() => { clips = null; }, 30000); }); }
  // `long` seconds of the vehicle recordings from `from`, on the side of (x, z)
  function play(from, long, rate, x, z, loud) {
    const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner?.() ?? ac.createGain(), o = { s, g, p, done: false }; s.buffer = clips; s.playbackRate.value = rate; if (p.pan) p.pan.value = side(x, z) * .8;
    g.gain.value = 0; to(g.gain, loud, .06); s.connect(g); g.connect(p); p.connect(town); s.start(0, from, long); s.onended = () => { o.done = true; p.disconnect(); }; return o;
  }
  function toll(d, x, z) {                                // one stroke of a bell
    const t = ac.currentTime + .02, p = ac.createStereoPanner?.() ?? ac.createGain(), f = ac.createBiquadFilter(), loud = .13 / (1 + (d / 90) ** 1.4); f.type = 'lowpass'; f.frequency.value = 700 + 4200 * exp(-d / 160); if (p.pan) p.pan.value = side(x, z) * .7; f.connect(p); p.connect(town);
    [[.5, .5, 5], [1, .8, 3.4], [1.19, .55, 2.6], [1.5, .3, 2], [2, .6, 1.8], [2.52, .22, 1.1], [3.01, .2, .8], [4.1, .12, .5]].forEach(([h, a, long], i) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 392 * h; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * loud, t + .006); g.gain.setTargetAtTime(0, t + .006, long * .45); o.connect(g); g.connect(f); o.start(t); o.stop(t + 9); if (!i) o.onended = () => p.disconnect();
    });
  }

  // `paused`: a panel is open and the town stands still. The sea goes on.
  function update(now, paused = false) {
    if (!ac || ac.state !== 'running' || now - last < 90) return; const dt = min((now - last) / 1000, .5), t = ac.currentTime; last = now;
    to(out.gain, on ? .9 : 0, .2); if (!on) return;
    const { x, y, z } = camera.position, e = camera.matrixWorld.elements, ground = max(land(x, z), 0), alt = max(y - ground, 0); right.x = e[0]; right.z = e[2];
    const s = shoreFrom(land, x, y, z); to(waves.surf.gain, s.loud * 1.1, .5); to(waves.air.frequency, 700 + 8000 * exp(-s.near / 90), .5); lay(waves.side, side(s.x, s.z) * ease(s.near, 4, 40) * .7, .4);
    if (s.loud && !waves.asked) fetchSurf();
    to(town.gain, paused ? 0 : 1, .15); if (paused) return;
    const v = ride.on ? Math.abs(ride.speed) : 0, pull = clamp((v - speed) / max(dt, .01) / 4, -.4, 1); speed = v;
    const hum = 55 + 55 * min(v / 14, 1); to(bike.m1.frequency, hum, .15); to(bike.m2.frequency, hum * 2, .15); to(bike.motor.gain, v > .15 ? .006 + .009 * max(pull, 0) + .003 * min(v / 12, 1) : 0, .12);

    // the listener's own speed over the ground, smoothed; a jump to another place counts as standing still
    let mx = 0, mz = 0; if (me) { mx = (x - me.x) / max(dt, .02); mz = (z - me.z) / max(dt, .02); if (hypot(mx, mz) > 40) mx = mz = 0; mx = me.u += (mx - me.u) * .5; mz = me.w += (mz - me.w) * .5; } me = { x, z, u: mx, w: mz };
    const all = still || alt > 60 || !traffic()?.group.visible ? [] : traffic().stats.list; if (all.length && !clips) fetchClips(); gap -= dt;
    voices = voices.filter(o => !o.done); for (const o of voices) { const c = o.c, d = hypot(c.x - x, c.y - y, c.z - z); lay(o.p, side(c.x - x, c.z - z) * ease(d, 1, 8) * .8, .12); if (d > 60 || Math.abs(c.v) < 1) to(o.g.gain, 0, .3); }
    if (clips?.duration && gap < 0 && voices.length < (small ? 1 : 2)) {
      let best = null; for (const c of all) {
        if (Math.abs(c.v) < 2 || c.parts[0][0] === 'electric' || c.kind === 'cart' || c.kind === 'cyclo' || heard.get(c) > t) continue;
        const u = c.hx * c.v - mx, w = c.hz * c.v - mz, q = passing(c.x - x, c.z - z, u, w), rate = clamp(hypot(u, w) / 10, .88, 1.15) * (.96 + random() * .08), lead = PASS / rate;
        if (q.t > lead * .55 && q.t < lead && q.d < 14 && (!best || q.d < best.d)) best = { c, d: q.d, rate, skip: PASS - q.t * rate };
      }
      if (best) {
        const { c, rate, skip } = best, l = CLIP[c.kind === 'bus' || c.kind === 'truck' ? 'bus' : c.car ? 'car' : 'bike'], o = play(l[turn++ % l.length] + skip, 6 - skip, rate, c.x - x, c.z - z, .5 / (1 + (hypot(best.d, alt) / 6) ** 1.3));
        o.c = c; voices.push(o); heard.set(c, t + 20); gap = 1.5 + random() * 3;
      }
    }
    const h = hour();
    if ((honk -= dt) < 0) {
      honk = 18 + random() * 40; const c = clips?.duration && h > 6 && h < 21.5 && all.find(c => c.v > 2 && c.kind !== 'cyclo' && c.kind !== 'cart' && hypot(c.x - x, c.z - z) > 10 && hypot(c.x - x, c.z - z) < 45);
      if (c) play(CLIP.horn[c.car ? 1 : 0], 1, .97 + random() * .06, c.x - x, c.z - z, .4 / (1 + (hypot(c.x - x, c.z - z) / 14) ** 1.3));
    }
    if ((bell -= dt) < 0) { bell = 2.6; if (praying(h)) { let b = null, m = 420; for (const q of BELLS) { const d = hypot(q[0] - x, q[1] - z, alt); if (d < m) { m = d; b = q; } } if (b) toll(m, b[0] - x, b[1] - z); } }
  }

  // the first touch allows it, and so does any later one after the system took it away
  const wake = () => { if (!on || document.hidden || !Context) return; try { if (!ac) build(); if (ac.state !== 'running') ac.resume().catch(() => {}); } catch { ac = null; } };
  for (const e of ['pointerup', 'keydown', 'click']) addEventListener(e, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else wake(); });
  function toggle() { on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* session only */ } show(); if (on) wake(); else if (ac) { to(out.gain, 0, .05); setTimeout(() => { if (!on) ac.suspend(); }, 300); } }
  button.onclick = () => { button.blur(); toggle(); }; show();
  return { update, toggle, get on() { return on; }, get context() { return ac; }, get out() { return out; } };
}
