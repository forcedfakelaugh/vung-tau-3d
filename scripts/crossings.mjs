// Finds where other streets cross a divided road and writes one box for each such junction: public/data/world.json `boxes` = [ax, az, bx, bz, width].
// The line runs along the divided road, over the part that is crossed; the width reaches over both halves. Inside there is only asphalt (roads.js, ground.js):
// no strip between the halves, no paint; zebras and stop lines stand round it. Run after streets_real.mjs; running it twice changes nothing.
import fs from 'fs';
import { computeRoads, openRoads, STRIPE } from '../src/roads.js';
// prepare.py also needs the open junctions before it assigns building numbers, using the initial road widths.
const preview = process.argv.includes('--stdin');
const file = new URL('../public/data/world.json', import.meta.url), W = JSON.parse(fs.readFileSync(preview ? 0 : file)); W.boxes = [];
const roads = openRoads(computeRoads(W)), { streets, probe, point } = roads, parts = [], out = [], long = [];
const half = (f, i) => { const st = streets[f.id[i]]; return !st.kind && roads.oneWay(st, f.s[i]) && st.w >= 5; };
streets.forEach((st, id) => {
  if (st.kind || st.w < 5) return;
  const at = [];                                         // every metre: null, or [near edge, far edge, crossed in the middle, crossed anywhere, goes on outside]
  for (let s = 0; s <= st.len; s++) {
    at.push(null); if (!roads.oneWay(st, s)) continue; const [x, z, ux, uz] = point(st, s), P = d => probe(x + uz * d, z - ux * d);      // the other half is on the left
    let far = 0, gap = 0, first = false; for (let d = st.w / 2 + .5; d < 24 && !far; d += .5) { const f = P(d); for (let i = 0; i < f.n; i++) if (f.id[i] !== id && f.d[i] < 0 && half(f, i) && f.ux[i] * ux + f.uz[i] * uz < -.85) { gap = d + f.d[i]; far = gap + streets[f.id[i]].w; first = id < f.id[i]; break; } }
    if (!first) continue;                                // the other half tells it
    const cross = (d, wide = 5) => { const f = P(d); for (let i = 0; i < f.n; i++) { const o = streets[f.id[i]]; if (o.kind < 2 && o.w >= wide && f.d[i] < 0 && Math.abs(f.ux[i] * uz - f.uz[i] * ux) > .6) return true; } return false; };
    let any = false; for (let d = -st.w / 2 + .5; d < far; d += 2) any ||= cross(d);
    at[s] = [-st.w / 2, far, cross((st.w / 2 + gap) / 2), any, cross(-st.w / 2 - 3, 6) || cross(far + 3, 6)];
  }
  for (let s = 0; s < at.length; s++) {
    if (!at[s]?.[3]) continue; let e = s; for (let k = s; k < at.length && k - e <= 10 && at[k]; k++) if (at[k][3]) e = k;
    const part = at.slice(s, e + 1), a = s, b = e; s = e;
    const end = k => { const [x, z, ux, uz] = point(st, k), m = (at[k][0] + at[k][1]) / 2; return [x + uz * m, z - ux * m]; }, [, , ux, uz] = point(st, (a + b) / 2);
    parts.push({ u: [ux, uz], A: end(a), B: end(b), w: Math.min(at[a][1] - at[a][0], at[b][1] - at[b][0]), mid: part.some(q => q[2]), on: part.some(q => q[4]) });
  }
});
// A street often ends and another begins right in the junction: pieces of one line belong together.
for (let more = true; more;) { more = false;
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    const p = parts[i], q = parts[j], [ux, uz] = p.u, turn = ux * q.u[0] + uz * q.u[1]; if (Math.abs(turn) < .94) continue;
    const on = v => [(v[0] - p.A[0]) * ux + (v[1] - p.A[1]) * uz, (v[1] - p.A[1]) * ux - (v[0] - p.A[0]) * uz], [a, h] = on(q.A), [b, k] = on(q.B), [end] = on(p.B), lo = Math.min(a, b), hi = Math.max(a, b);
    if (lo > end + 10 || hi < -10 || Math.abs(h + k) / 2 > 5) continue;
    const all = [[0, p.A], [end, p.B], [a, q.A], [b, q.B]].sort((x, y) => x[0] - y[0]); p.A = all[0][1]; p.B = all[3][1]; p.w = Math.min(p.w, q.w); p.mid ||= q.mid; p.on ||= q.on; parts.splice(j--, 1); more = true;
  } }
for (const { A, B, w, mid, on } of parts) {
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (!mid || !on || l < 2) continue;
  if (l > 75) { long.push([...A.map(Math.round), Math.round(l)]); continue; }
  out.push([...A, ...B, w].map(v => Math.round(v * 100) / 100));
}
if (preview) {
  process.stdout.write(JSON.stringify({ boxes: out, stripe: STRIPE }));
} else {
  W.boxes = out; fs.writeFileSync(file, JSON.stringify(W));
  console.log('junction boxes', out.length, 'median length', out.map(b => Math.hypot(b[2] - b[0], b[3] - b[1])).sort((a, b) => a - b)[out.length >> 1]?.toFixed(1), 'zebra strip', STRIPE, 'too long, left alone', JSON.stringify(long));
}
