// The sound of the town, all made on the spot from noise and tones: no recording is loaded. Surf from the nearest shore, wind and tyres, the player's
// electric scooter, the engines and horns of what drives by, and the bells of the Catholic churches at the hours of prayer.
// Nothing exists before the first click or key: browsers allow no sound earlier.
const BELLS = [[-618, -1000], [-1907, -4940], [-2596, -5247], [6364, -8430], [4062, -7146], [2447, -6408], [2834, -6719], [-359, -3400], [1245, -2512], [7362, -9212], [2843, -5932], [3155, -6385], [-2275, -3703]];      // from OpenStreetMap
const PRAYER = [[4.5, 5.5], [11.75, 12.25], [17, 18.25]], REACH = [5, 12, 25, 45, 75, 120, 180, 260, 360], KEY = 'vungtau.sound';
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
// Firing strokes a second of a small petrol engine behind an automatic gear: up at once, then nearly level.
export const strokes = v => 13 + 27 * min(v / 7, 1) + v * .7;

export function makeSound({ land, camera, ride, hour, traffic, still, small, button, Context = globalThis.AudioContext ?? globalThis.webkitAudioContext }) {
  let on = true, ac = null, out, town, bike, voices, waves, last = 0, honk = 0, bell = 0, speed = 0; try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* storage unavailable */ }
  const show = () => { button.setAttribute('aria-pressed', on); button.title = `${on ? 'Tắt' : 'Bật'} âm thanh (N)`; };
  const to = (p, v, t = .15) => p.setTargetAtTime(v, ac.currentTime, t);

  function build() {
    ac = new Context({ latencyHint: 'playback' }); const rate = ac.sampleRate, noise = ac.createBuffer(1, rate * 5, rate), n = noise.getChannelData(0);
    let a = 0, b = 0, c = 0; for (let i = 0; i < n.length; i++) { const w = random() * 2 - 1; a = .985 * a + .03 * w; b = .87 * b + .13 * w; c = .4 * c + .25 * w; n[i] = (a - b * .15 + b + c + w * .12) * .8; }      // about pink, without the rumble
    for (let i = 0; i < rate / 10; i++) { const k = i / (rate / 10), j = n.length - rate / 10 + i | 0; n[j] = n[j] * (1 - k) + n[i] * k; }
    const make = (kind, set = {}) => { const o = ac[`create${kind}`](); for (const k in set) if (o[k] instanceof AudioParam) o[k].value = set[k]; else o[k] = set[k]; return o; };
    const chain = (...l) => { l.reduce((p, q) => (p.connect(q), q)); return l; }, hiss = () => { const s = make('BufferSource', { buffer: noise, loop: true, loopStart: .1 }); s.start(0, .1 + random() * 4); return s; };
    const pan = () => ac.createStereoPanner ? make('StereoPanner') : make('Gain'), tone = (type, f) => { const o = make('Oscillator', { type, frequency: f }); o.start(); return o; };
    out = make('Gain', { gain: 0 }); chain(out, make('DynamicsCompressor', { threshold: -14, ratio: 5, attack: .004, release: .2 }), ac.destination);
    const deep = make('BiquadFilter', { type: 'highpass', frequency: 75, Q: .5 }); deep.connect(out); town = make('Gain'); town.connect(deep);              // whatever stands still while a panel is open
    const surf = make('Gain', { gain: 0 }), air = make('BiquadFilter', { type: 'lowpass', frequency: 8000 }), side = pan(); chain(surf, air, side, deep);
    chain(hiss(), make('BiquadFilter', { type: 'lowpass', frequency: 420 }), make('Gain', { gain: .16 }), surf);      // the sea behind the breakers
    waves = { surf, air, side, l: [0, 1, 2].map(i => { const f = make('BiquadFilter', { type: 'lowpass', frequency: 300, Q: .3 }), g = make('Gain', { gain: 0 }), p = pan(); chain(hiss(), f, g, p, surf); return { f, g, p, next: i * 2.7 }; }) };
    // the player's own: motor, tyres, wind
    const [m1, m2] = [tone('triangle', 60), tone('sine', 120)], motor = make('Gain', { gain: 0 }), whine = make('Gain', { gain: .35 }); chain(m1, motor); chain(m2, whine, motor); chain(motor, make('BiquadFilter', { type: 'lowpass', frequency: 1400 }), town);
    const tf = make('BiquadFilter', { type: 'lowpass', frequency: 300 }), tg = make('Gain', { gain: 0 }), wf = make('BiquadFilter', { type: 'bandpass', frequency: 500, Q: .5 }), wg = make('Gain', { gain: 0 }); chain(hiss(), tf, tg, town); chain(hiss(), wf, wg, town);
    const rf = make('Gain', { gain: 0 }); chain(hiss(), make('BiquadFilter', { type: 'lowpass', frequency: 260 }), rf, town);
    bike = { m1, m2, motor, tf, tg, wf, wg, far: rf };
    voices = Array.from({ length: small ? 3 : 5 }, () => {      // one vehicle each: strokes through the ring of an exhaust pipe, and breath
      const o = tone('sawtooth', 20), low = make('BiquadFilter', { type: 'bandpass', frequency: 170, Q: 1.1 }), high = make('BiquadFilter', { type: 'bandpass', frequency: 640, Q: 1.4 }), hg = make('Gain', { gain: .5 }), breath = make('Gain', { gain: 0 }), beat = make('Gain', { gain: .5 }), body = make('Gain', { gain: 1 }), road = make('Gain', { gain: 0 }), g = make('Gain', { gain: 0 }), p = pan();
      chain(o, low, body); chain(o, high, hg, body); chain(hiss(), make('BiquadFilter', { type: 'bandpass', frequency: 1100, Q: .6 }), breath, body); chain(o, beat); beat.connect(breath.gain); chain(hiss(), make('BiquadFilter', { type: 'lowpass', frequency: 900 }), road, g); chain(body, make('BiquadFilter', { type: 'lowpass', frequency: 2400 }), g, p, town);
      return { o, low, high, body, road, g, p, v: null, d: 0 };
    });
    bell = 3; honk = 8;
  }

  const right = { x: 1, z: 0 }, side = (dx, dz) => { const l = hypot(dx, dz) || 1; return clamp((dx * right.x + dz * right.z) / l, -1, 1); }, lay = (p, v, t) => { if (p.pan) to(p.pan, v, t); };
  function roll(w, t) {                                   // one wave: it swells, breaks, and runs up the sand
    const { f, g, p } = w, big = .55 + random() * .45, rise = 1.6 + random() * 1.4, fall = 1.1 + random() * .7;
    if (p.pan) p.pan.setValueAtTime(random() * 1.2 - .6, t);
    g.gain.setTargetAtTime(.3 * big, t, rise * .4); g.gain.setTargetAtTime(big, t + rise, .16); g.gain.setTargetAtTime(.0001, t + rise + .7, fall);
    f.frequency.setTargetAtTime(420, t, .6); f.frequency.setTargetAtTime(2600 + 1800 * big, t + rise, .2); f.frequency.setTargetAtTime(1500, t + rise + .8, .9); f.frequency.setTargetAtTime(300, t + rise + 3.6, .7);
    w.next = t + rise + 4.6 + random() * 3.4;
  }
  function beep(v, d, x, z) {                             // a short double touch of the horn
    const g = ac.createGain(), f = ac.createBiquadFilter(), p = ac.createStereoPanner?.() ?? ac.createGain(), t = ac.currentTime + .02, loud = .16 / (1 + (d / 14) ** 1.3), n = random() < .6 ? 2 : 1; f.type = 'lowpass'; f.frequency.value = 2600; if (p.pan) p.pan.value = side(x, z) * .8;
    g.gain.value = 0; for (let i = 0; i < n; i++) { const a = t + i * .21; g.gain.setTargetAtTime(loud, a, .006); g.gain.setTargetAtTime(0, a + .12, .012); }
    for (const h of v.car ? [415, 522] : [492, 498]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = h; o.connect(f); o.start(t); o.stop(t + .6); o.onended = () => p.disconnect(); } f.connect(g); g.connect(p); p.connect(town);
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
    const { x, y, z } = camera.position, e = camera.matrixWorld.elements, ground = max(land(x, z), 0), alt = max(y - ground, 0), low = 1 / (1 + (alt / 45) ** 1.5); right.x = e[0]; right.z = e[2];
    const s = shoreFrom(land, x, y, z); to(waves.surf.gain, s.loud * 2, .5); to(waves.air.frequency, 700 + 8000 * exp(-s.near / 90), .5); lay(waves.side, side(s.x, s.z) * ease(s.near, 4, 40) * .7, .4);
    for (const w of waves.l) if (w.next < t + .3) roll(w, max(w.next, t));
    to(town.gain, paused ? 0 : 1, .15); if (paused) return;
    const v = ride.on ? Math.abs(ride.speed) : 0, pull = clamp((v - speed) / max(dt, .01) / 4, -.4, 1); speed = v;
    to(bike.m1.frequency, 55 + v * 21, .08); to(bike.m2.frequency, (55 + v * 21) * 3, .08); to(bike.motor.gain, v > .15 ? .02 + .035 * max(pull, 0) + .012 * min(v / 12, 1) : 0, .12);
    to(bike.tf.frequency, 180 + v * 30); to(bike.tg.gain, .1 * min(v / 14, 1)); to(bike.wf.frequency, 350 + v * 28); to(bike.wg.gain, ride.on ? .26 * min(v / 20, 1.2) ** 2 : .05 * ease(alt, 30, 300));

    const all = still || !traffic()?.group.visible ? [] : traffic().stats.list, near = []; to(bike.far.gain, min(all.length / 60, 1) * .08 * low, .8);
    for (const c of all) { const d = hypot(c.x - x, c.y - y, c.z - z); if (d < 75) near.push([d, c]); } near.sort((a, b) => a[0] - b[0]); near.length = min(near.length, voices.length);
    for (const o of voices) if (o.v && !near.some(q => q[1] === o.v)) { o.v = null; to(o.g.gain, 0, .12); o.free = t + .4; }
    for (const [d, c] of near) {
      let o = voices.find(o => o.v === c); const fresh = !o; if (fresh) { o = voices.find(o => !o.v && !(o.free > t)); if (!o) continue; o.v = c; o.d = d; o.trim = .93 + random() * .14; }
      const go = Math.abs(c.v), shift = 343 / (343 + clamp((d - o.d) / max(dt, .02), -30, 30)), plug = c.parts[0][0] === 'electric' || c.kind === 'cart' || c.kind === 'cyclo', heavy = c.kind === 'bus' || c.kind === 'truck'; o.d = d;
      const f = (c.car ? heavy ? 38 + go * 3 : 30 + go * 4 : strokes(go)) * o.trim * shift, k = fresh ? .01 : .1; to(o.o.frequency, f, k); to(o.low.frequency, c.car ? 110 : 175 * o.trim, k); to(o.high.frequency, c.car ? 420 : 660 * o.trim, k);
      to(o.body.gain, plug ? 0 : c.car ? heavy ? .8 : .3 : .55 + .45 * min(go / 8, 1), k); to(o.road.gain, (c.car ? .5 : .16) * min(go / 12, 1), k);
      to(o.g.gain, .6 * ease(-d, -75, -45) / (1 + (d / 6) ** 1.35), .12); lay(o.p, side(c.x - x, c.z - z) * ease(d, 1, 8) * .85, fresh ? .01 : .12);
    }
    const h = hour();
    if ((honk -= dt) < 0) { honk = 14 + random() * 32; const c = near.map(q => q).filter(([d, c]) => d > 9 && c.v > 2 && c.kind !== 'cyclo')[0]; if (c && h > 6 && h < 21.5) beep(c[1], c[0], c[1].x - x, c[1].z - z); }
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
