// The sound of the town. The surf, the engines of the traffic and its horns are recordings (public/sound, see docs/KYTHUAT.md); only the low hum of the player's
// electric scooter and the bells of the Catholic churches at the hours of prayer are made on the spot, from tones.
// No hiss is synthesized, it is heard as static. Every vehicle close by carries the sound of its own engine; further off the town is quiet.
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
// How loud an engine is from `d` metres away, running at `v` metres a second, and how fast its recording, made at idle, is played.
export const engine = (d, v) => ({ loud: (.4 + .6 * min(v / 6, 1)) * ease(-d, -24, -14) / (1 + (d / 4) ** 2), rate: 1 + .75 * min(v / 9, 1) + .02 * max(v - 9, 0) });
// public/sound/xe.mp3: engines that run into themselves after six seconds (two scooters, a car), then the horns of a scooter and of a car, one second each.
const ENGINE = { bike: [1, 8.5], car: [16] }, HORN = [23, 24.5];

export function makeSound({ land, camera, ride, hour, traffic, still, small, button, Context = globalThis.AudioContext ?? globalThis.webkitAudioContext }) {
  let on = true, ac = null, out, town, bike, voices, waves, clips, last = 0, honk = 0, bell = 0, speed = 0; try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* storage unavailable */ }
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
  // a stretch of the vehicle recordings, starting at `from`: `long` seconds of it, or a six-second round without end
  function play(from, long, rate, x, z, loud) {
    const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner?.() ?? ac.createGain(); s.buffer = clips; s.playbackRate.value = rate; if (p.pan) p.pan.value = side(x, z) * .8;
    g.gain.value = 0; to(g.gain, loud, long ? .01 : .15); s.connect(g); g.connect(p); p.connect(town); s.onended = () => p.disconnect();
    if (long) s.start(0, from, long); else { Object.assign(s, { loop: true, loopStart: from, loopEnd: from + 6 }); s.start(0, from + random() * 5.9); } return { s, g, p };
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

    const all = still || alt > 60 || !traffic()?.group.visible ? [] : traffic().stats.list; if (all.length && !clips) fetchClips();
    if (clips?.duration) {      // the closest engines sound, each from where its vehicle is; the ones already heard have a small advantage, so that two do not take turns
      const near = []; for (const c of all) if (c.parts[0][0] !== 'electric' && c.kind !== 'cart' && c.kind !== 'cyclo') { const d = hypot(c.x - x, c.y - y, c.z - z); if (d < 24) near.push([d, c, d - (voices.some(o => o.c === c) ? 3 : 0)]); }
      near.sort((a, b) => a[2] - b[2]); near.length = min(near.length, small ? 3 : 5);
      voices = voices.filter(o => near.some(q => q[1] === o.c) || (to(o.g.gain, 0, .12), o.s.stop(t + .8), false));
      for (const [d, c] of near) {
        let o = voices.find(o => o.c === c); const heavy = c.kind === 'bus' || c.kind === 'truck', dx = c.x - x, dz = c.z - z, e = engine(d, Math.abs(c.v)), loud = e.loud * (heavy ? 1 : c.car ? .6 : .8);
        const rate = (heavy ? .72 : 1) * e.rate * (.94 + c.id % 7 * .02) * 343 / (343 + (o ? clamp((d - o.d) / max(dt, .02), -30, 30) : 0));
        if (!o) { const l = ENGINE[c.car ? 'car' : 'bike']; o = play(l[c.id % l.length], 0, rate, dx, dz, loud); o.c = c; voices.push(o); }
        else { to(o.g.gain, loud); to(o.s.playbackRate, rate); lay(o.p, side(dx, dz) * ease(d, 1, 8) * .8, .12); } o.d = d;
      }
    }
    const h = hour();
    if ((honk -= dt) < 0) {
      honk = 18 + random() * 40; const c = clips?.duration && h > 6 && h < 21.5 && all.find(c => c.v > 2 && c.kind !== 'cyclo' && c.kind !== 'cart' && hypot(c.x - x, c.z - z) > 10 && hypot(c.x - x, c.z - z) < 45);
      if (c) play(HORN[c.car ? 1 : 0], 1, .97 + random() * .06, c.x - x, c.z - z, .4 / (1 + (hypot(c.x - x, c.z - z) / 14) ** 1.3));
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
