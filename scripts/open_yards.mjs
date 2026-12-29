// The yard walls of the model are guessed. Where a photo shows a shop open to the street, no wall stands before it:
// cut the pieces out that cross the strip between the shop front and the road.
const SHOP = ['open', 'glazed', 'shutter'];
export const isShop = o => SHOP.includes(o.ground) || !!o.sign && o.ground !== 'fence';     // a named door is one too; a named fence keeps its yard

// strip: { a: [x, z], u: [x, z] along the front, n: [x, z] outward, len, deep }. Returns what is left of one wall [ax, az, bx, bz, ...rest].
export function cut(wall, { a, u, n, len, deep }) {
  const [ax, az, bx, bz, ...rest] = wall, p = [ax - a[0], az - a[1]], d = [bx - ax, bz - az], L = Math.hypot(...d);
  let t0 = 0, t1 = 1;
  for (const [v, lo, hi] of [[u, .25, len - .25], [n, .3, deep]]) {
    const s = p[0] * v[0] + p[1] * v[1], q = d[0] * v[0] + d[1] * v[1];
    if (Math.abs(q) < 1e-6) { if (s < lo || s > hi) return [wall]; continue; }
    const x = (lo - s) / q, y = (hi - s) / q; t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y));
  }
  if ((t1 - t0) * L < .15) return [wall];
  const at = t => [ax + d[0] * t, az + d[1] * t].map(v => Math.round(v * 10) / 10);
  return [[0, t0], [t1, 1]].filter(([s, e]) => (e - s) * L > .5).map(([s, e]) => [...at(s), ...at(e), ...rest]);
}

export function openYards(tiles, strips) {
  const cells = new Map(), key = (x, z) => `${Math.floor(x / 30)},${Math.floor(z / 30)}`, touched = new Set(); let gone = 0;
  for (const s of strips) { const x = s.a[0] + s.u[0] * s.len / 2 + s.n[0] * s.deep / 2, z = s.a[1] + s.u[1] * s.len / 2 + s.n[1] * s.deep / 2, r = Math.hypot(s.len, s.deep) / 2;
    for (let i = Math.floor((x - r) / 30); i <= Math.floor((x + r) / 30); i++) for (let j = Math.floor((z - r) / 30); j <= Math.floor((z + r) / 30); j++) { const k = `${i},${j}`; (cells.get(k) ?? cells.set(k, []).get(k)).push(s); } }
  tiles.forEach((t, i) => { if (!t.yards?.length) return;
    const out = []; let any = false;
    for (const w of t.yards) { const near = new Set(), n = Math.ceil(Math.hypot(w[2] - w[0], w[3] - w[1]) / 10); for (let q = 0; q <= n; q++) for (const s of cells.get(key(w[0] + (w[2] - w[0]) * q / Math.max(n, 1), w[1] + (w[3] - w[1]) * q / Math.max(n, 1))) ?? []) near.add(s);
      let left = [w]; for (const s of near) left = left.flatMap(v => cut(v, s)); if (left.length !== 1 || left[0] !== w) { any = true; gone++; } out.push(...left); }
    if (any) { t.yards = out; touched.add(i); } });
  return { touched, gone };
}

// Guessed yard walls that would stand on the pavement of a street whose line was put right in streets_real.mjs: nearer than `room` metres to its line.
export function clearPavement(tiles, lines, room) {
  const near = (x, z) => lines.some(p => { for (let i = 0; i + 3 < p.length; i += 2) { const e = p[i + 2] - p[i], f = p[i + 3] - p[i + 1], t = Math.min(Math.max(((x - p[i]) * e + (z - p[i + 1]) * f) / (e * e + f * f || 1), 0), 1); if (Math.hypot(x - p[i] - e * t, z - p[i + 1] - f * t) < room) return true; } return false; });
  const touched = new Set(); let gone = 0;
  tiles.forEach((t, i) => { const n = t.yards?.length; if (!n) return; t.yards = t.yards.filter(([a, b, c, d]) => ![0, .25, .5, .75, 1].some(k => near(a + (c - a) * k, b + (d - b) * k))); if (t.yards.length < n) { touched.add(i); gone += n - t.yards.length; } });
  return { touched, gone };
}

// Guessed yard walls and gates that ended up in a carriageway, or within `room` metres of its edge: prepare.py laid them before the streets got their
// real widths and lines. Walls copied from photos carry a style (sixth number) and stay. roads: [kind, width, [x, z, ...]] as in world.json.
const DRIVEN = /^(primary|secondary|tertiary|trunk|residential|unclassified|living_street)/;
export function clearRoads(tiles, roads, room) {
  const C = 25, cells = new Map(), touched = new Set(); let gone = 0;
  for (const [kind, w, p] of roads) if (DRIVEN.test(kind)) for (let i = 0; i + 3 < p.length; i += 2) {
    const [a, b, c, d] = p.slice(i, i + 4), r = w / 2 + room;
    for (let u = Math.floor((Math.min(a, c) - r) / C); u <= Math.floor((Math.max(a, c) + r) / C); u++) for (let v = Math.floor((Math.min(b, d) - r) / C); v <= Math.floor((Math.max(b, d) + r) / C); v++) { const k = `${u},${v}`; (cells.get(k) ?? cells.set(k, []).get(k)).push([a, b, c - a, d - b, r]); }
  }
  const inRoad = (x, z) => (cells.get(`${Math.floor(x / C)},${Math.floor(z / C)}`) ?? []).some(([a, b, e, f, r]) => { const t = Math.min(Math.max(((x - a) * e + (z - b) * f) / (e * e + f * f || 1), 0), 1); return Math.hypot(x - a - e * t, z - b - f * t) < r; });
  tiles.forEach((t, i) => { const n = t.yards?.length; if (!n) return;
    t.yards = t.yards.filter(([a, b, c, d, , style]) => { if (style) return true; const m = Math.ceil(Math.hypot(c - a, d - b)) || 1; for (let k = 0; k <= m; k++) if (inRoad(a + (c - a) * k / m, b + (d - b) * k / m)) return false; return true; });
    if (t.yards.length < n) { touched.add(i); gone += n - t.yards.length; } });
  return { touched, gone };
}

// Guessed walls and gates that hold on to nothing: after the cuts above, or because the next house stands further back, a gate was left alone on the pavement.
// A run of guessed pieces stays only when both of its ends come within `reach` metres of a house or of a wall copied from a photo.
export function dropLoose(tiles, reach) {
  const C = 25, houses = new Map(), joints = new Map(), touched = new Set(), pieces = []; let gone = 0;
  const add = (map, k, v) => (map.get(k) ?? map.set(k, []).get(k)).push(v);
  const off = (x, z, [a, b, c, d]) => { const e = c - a, f = d - b, t = Math.min(Math.max(((x - a) * e + (z - b) * f) / (e * e + f * f || 1), 0), 1); return Math.hypot(x - a - e * t, z - b - f * t); };
  const side = s => { for (let u = Math.floor((Math.min(s[0], s[2]) - reach) / C); u <= Math.floor((Math.max(s[0], s[2]) + reach) / C); u++) for (let v = Math.floor((Math.min(s[1], s[3]) - reach) / C); v <= Math.floor((Math.max(s[1], s[3]) + reach) / C); v++) add(houses, `${u},${v}`, s); };
  tiles.forEach((t, i) => {
    for (const [, , p] of t.buildings ?? []) for (let k = 0; k < p.length; k += 2) side([p[k], p[k + 1], p[(k + 2) % p.length], p[(k + 3) % p.length]]);
    for (const w of t.yards ?? []) if (w[5]) side(w); else pieces.push({ i, w, up: null });
  });
  const root = p => { while (p.up) p = p.up; return p; };
  for (const p of pieces) for (const e of [0, 2]) {      // pieces of one run share their end points, rounded to 0.1 m
    const x = p.w[e], z = p.w[e + 1], end = { p, x, z, free: true }, u = Math.round(x), v = Math.round(z);
    for (let a = u - 1; a <= u + 1; a++) for (let b = v - 1; b <= v + 1; b++) for (const o of joints.get(`${a},${b}`) ?? []) if (o.p !== p && Math.hypot(o.x - x, o.z - z) < .3) {
      o.free = end.free = false; const m = root(o.p), n = root(p); if (m !== n) n.up = m;
    }
    add(joints, `${u},${v}`, end);
  }
  const loose = new Set();
  for (const list of joints.values()) for (const { p, x, z, free } of list) if (free && !(houses.get(`${Math.floor(x / C)},${Math.floor(z / C)}`) ?? []).some(s => off(x, z, s) < reach)) loose.add(root(p));
  const drop = new Set(pieces.filter(p => loose.has(root(p))).map(p => p.w));
  tiles.forEach((t, i) => { const n = t.yards?.length; if (!n) return; t.yards = t.yards.filter(w => !drop.has(w)); if (t.yards.length < n) { touched.add(i); gone += n - t.yards.length; } });
  return { touched, gone };
}
