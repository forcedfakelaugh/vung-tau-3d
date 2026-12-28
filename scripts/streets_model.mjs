// Where is number 123 on this street? Learned from the numbers already on the map and from the noisy positions of addressed places.
const KX = 111320 * Math.cos(10.337 * Math.PI / 180), KY = 110574;
export const project = (lon, lat) => [(lon - 107.083) * KX, -(lat - 10.337) * KY];                // as in prepare.py

export const plain = s => (s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9/]+/g, ' ').trim();
const ALIAS = [[/\bba thang hai\b|\b3 ?\/ ?2\b(?! ?\/)/, '3 thang 2'], [/\bbacu\b/, 'ba cu'], [/\bba muoi thang (?:tu|4)\b/, '30 thang 4'], [/\b2 ?\/ ?9\b(?! ?\/)/, '2 thang 9'], [/\b30 ?\/ ?4\b(?! ?\/)/, '30 thang 4'], [/\bthuy van\b/, 'thuy van'], [/\bnam ky khoi nghia\b|\bnkkn\b/, 'nam ky khoi nghia'], [/\bphan chau trinh\b/, 'phan chu trinh'], [/\bngo van huyen\b/, 'ngo van huyen']];
export const streetKey = s => { let k = plain(s).replace(/\bhem(\d)/, 'hem $1'); for (const [a, b] of ALIAS) k = k.replace(a, b); return k.replace(/\b(duong|pho|street|str|st|ql51)\b/g, ' ').replace(/\s+/g, ' ').trim(); };

// ---- a street as one long line, built from all map ways that carry its name
class Line {
  constructor(p) { this.p = p; this.s = [0]; for (let i = 1; i < p.length; i++) this.s.push(this.s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.len = this.s.at(-1); }
  at(s) { const { p } = this; let i = 1; while (i < p.length - 1 && this.s[i] < s) i++; const l = this.s[i] - this.s[i - 1] || 1, t = (s - this.s[i - 1]) / l, dx = (p[i][0] - p[i - 1][0]) / l, dz = (p[i][1] - p[i - 1][1]) / l; return { x: p[i - 1][0] + dx * t * l, z: p[i - 1][1] + dz * t * l, dx, dz }; }
  near(x, z) {                                             // s along the line, d sideways: > 0 on the right hand (x east, z south)
    let best = { d: 1e9 }; const { p } = this;
    for (let i = 1; i < p.length; i++) { const ex = p[i][0] - p[i - 1][0], ez = p[i][1] - p[i - 1][1], L = ex * ex + ez * ez; if (!L) continue; const t = Math.max(0, Math.min(1, ((x - p[i - 1][0]) * ex + (z - p[i - 1][1]) * ez) / L)), qx = p[i - 1][0] + ex * t - x, qz = p[i - 1][1] + ez * t - z, d = Math.hypot(qx, qz); if (d < Math.abs(best.d)) best = { d: d * (ex * qz - ez * qx > 0 ? -1 : 1), s: this.s[i - 1] + t * Math.sqrt(L) }; }
    return best;
  }
}
function spine(ways) {                                     // ways: point lists; .oneway marks one half of a divided road
  const P = [], id = new Map(), adj = [], node = q => { const k = `${Math.round(q[0] * 2)},${Math.round(q[1] * 2)}`; if (!id.has(k)) { id.set(k, P.length); P.push(q); adj.push(new Map()); } return id.get(k); };
  const join = (a, b, w) => { if (a !== b) { adj[a].set(b, w); adj[b].set(a, w); } }, D = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
  const half = [];                                          // the two halves of a divided road are tied together every 12 m, or the longest way through would go up one and back down the other
  for (const w of ways) for (let i = 1; i < w.length; i++) { const n = w.oneway ? Math.ceil(Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]) / 12) || 1 : 1; let a = node(w[i - 1]); for (let k = 1; k <= n; k++) { const b = node(k === n ? w[i] : [0, 1].map(j => w[i - 1][j] + (w[i][j] - w[i - 1][j]) * k / n)); join(a, b, D(a, b)); a = b; if (w.oneway) half.push(b); } }
  for (const a of half) for (const b of half) if (b < a && !adj[a].has(b) && D(a, b) < 32) join(a, b, D(a, b));
  const flood = (from, seen) => { const q = [from]; seen[from] = from; for (const a of q) for (const b of adj[a].keys()) if (seen[b] === undefined) { seen[b] = from; q.push(b); } };
  for (;;) {                                               // bridge gaps (roundabouts, junctions) between the pieces, nearest first
    const seen = []; P.forEach((_, i) => { if (seen[i] === undefined) flood(i, seen); }); let best = [150];
    for (let a = 0; a < P.length; a++) for (let b = 0; b < a; b++) if (seen[a] !== seen[b]) { const d = D(a, b); if (d < best[0]) best = [d, a, b]; }
    if (best.length < 2) break; join(best[1], best[2], best[0]);
  }
  const far = from => { const d = P.map(() => 1e9), up = [], open = new Set([from]); d[from] = 0; while (open.size) { let a = -1; for (const o of open) if (a < 0 || d[o] < d[a]) a = o; open.delete(a); for (const [b, w] of adj[a]) if (d[a] + w < d[b]) { d[b] = d[a] + w; up[b] = a; open.add(b); } } let e = from; d.forEach((v, i) => { if (v < 1e9 && v > d[e]) e = i; }); return [e, up, d[e]]; };
  let best = [[], 0]; const done = []; P.forEach((_, i) => { if (done[i] !== undefined) return; flood(i, done); const [a] = far(i), [b, up, l] = far(a); if (l > best[1]) { const path = [b]; while (path.at(-1) !== a) path.push(up[path.at(-1)]); best = [path.map(k => P[k]), l]; } });
  return best[0].length > 1 && new Line(best[0]);
}
export function makeStreets(ways) {                        // [{ name, p: [[x, z], ...] }] -> key -> street
  const by = new Map(); for (const w of ways) { const k = streetKey(w.name); if (!by.has(k)) by.set(k, { key: k, name: w.name.normalize('NFC').replace(/^Đường (?!\d)/, ''), ways: [], obs: [] }); by.get(k).ways.push(Object.assign(w.p, { oneway: w.oneway })); }
  for (const [k, s] of by) { s.line = spine(s.ways); if (!s.line) by.delete(k); }
  return by;
}

// ---- addresses
export function parseAddress(text, streets) {
  let a = ` ${streetKey(text)} `, best = null;
  for (const k of streets.keys()) { if (k.startsWith('hem')) continue; const i = a.indexOf(` ${k} `); if (i >= 0 && (!best || i < best.i || i === best.i && k.length > best.k.length)) best = { i, k }; }
  if (!best) return null;
  const before = a.slice(0, best.i).replace(/\b(so|no|so nha|kiot|lo)\b/g, ' ').trim(), hem = before.match(/\bhem (\d+[a-z]?(?:\/\d+[a-z]?)*)/), nums = [...before.replace(/\bhem \d+[a-z]?(?:\/\d+[a-z]?)*/, ' ').matchAll(/(?<![a-z\d/])\d+ ?[a-z]?\d?(?![a-z\d])(?:\/\d+[a-z]?\d?)*/g)].map(m => m[0].replace(' ', ''));
  let no = nums.find(n => n.includes('/')) ?? nums.at(-1) ?? null, alley = hem?.[1] ?? null; if (nums.length > 1 && !no?.includes('/')) no = nums[0];
  if (no?.includes('/')) { const p = no.split('/'); no = p.pop(); alley = p.join('/'); }
  const m = no?.match(/^(\d+)([a-z]?)/); if (!m || +m[1] > 2500 || +m[1] < 1) no = null;
  const label = no && nums.length ? (nums.find(n => n.includes('/')) ?? (alley ? `${alley}/${no}` : no)).toUpperCase().replace(/^0+/, '') : null;
  const st = alley && streets.get(`hem ${alley} ${best.k}`);
  // [street, number on it]; a number inside an alley the map does not know stands at the mouth of the alley
  if (alley) return st && no ? { st, n: value(no), label, alley: true } : { st: streets.get(best.k), n: value(alley), label, alley: true, mouth: true };
  return { st: streets.get(best.k), n: no && value(no), label };
}
const value = t => { const m = t.match(/^(\d+)([a-z]?)/); return +m[1] + (m[2] ? Math.min(m[2].charCodeAt(0) - 96, 9) * .1 : 0); };   // 12B -> 12.2: still even, just after 12

// ---- numbers along a street
const wmed = l => { const q = l.slice().sort((a, b) => a.s - b.s); let t = q.reduce((a, o) => a + o.w, 0) / 2; for (const o of q) if ((t -= o.w) <= 0) return o.s; };
function rising(obs) {                                     // best rising curve through noisy points (pool adjacent violators, medians)
  const B = []; for (const o of obs.slice().sort((a, b) => a.n - b.n)) {
    const q = B.at(-1); if (q && q.n1 === o.n) { q.l.push(o); q.s = wmed(q.l); } else B.push({ l: [o], n0: o.n, n1: o.n, s: o.s });
    while (B.length > 1 && B.at(-2).s >= B.at(-1).s) { const y = B.pop(), x = B.at(-1); x.l.push(...y.l); x.n1 = y.n1; x.s = wmed(x.l); }
  }
  return B.map(b => ({ s: b.s, n: b.l.reduce((a, o) => a + o.n * o.w, 0) / b.l.reduce((a, o) => a + o.w, 0), w: b.l.reduce((a, o) => a + o.w, 0) }));
}
const parity = n => Math.floor(n) & 1;
export function fit(st, skip) {                            // obs: { n, s, d, w, sure }
  const O = st.obs.filter(o => !skip?.(o)), L = st.line.len, m = { L, O };
  let up = (st.start ?? 0) * 6; for (const a of O) for (const b of O) if (b.n > a.n + 3) up += Math.sign(b.s - a.s) * a.w * b.w * Math.min(Math.abs(b.s - a.s) / 60, 1);
  m.dir = up < 0 ? -1 : 1; m.sure = O.length > 1 ? Math.abs(up) : 0; const S = O.map(o => ({ ...o, s: m.dir > 0 ? o.s : L - o.s }));
  let v = 1.5; for (const o of O) if (Math.abs(o.d) > 2 && Math.abs(o.d) < 45) v += (parity(o.n) ? -1 : 1) * Math.sign(o.d) * m.dir * (o.sure ? 4 : .4);
  m.even = v > 0 ? 1 : -1; m.vote = v;                     // even numbers on the right when the numbers rise, as is the rule in Vietnam, unless the map says otherwise
  m.curve = [0, 1].map(q => S.length ? rising(S.map(o => parity(o.n) === q ? o : { ...o, w: o.w * .04 })) : []);
  const g = []; for (const c of m.curve) for (let i = 4; i < c.length; i += 2) g.push((c[i].s - c[i - 4].s) / (c[i].n - c[i - 4].n || 1)); g.sort((a, b) => a - b);
  m.step = g.length ? Math.max(.8, Math.min(g[g.length >> 1], 6)) : 2.6;      // metres per number
  return m;
}
export function locate(m, n) {                             // -> { s along the street, side, near: distance in numbers to the closest known one }
  const c = m.curve[parity(n)]; let s, near = 1e9; for (const o of m.O) if (parity(o.n) === parity(n)) near = Math.min(near, Math.abs(o.n - n));
  if (!c.length) s = Math.min(n * m.step, m.L); else if (n <= c[0].n) s = Math.max(c[0].s - (c[0].n - n) * m.step, Math.min(c[0].s, 0)); else if (n >= c.at(-1).n) s = Math.min(c.at(-1).s + (n - c.at(-1).n) * m.step, Math.max(m.L, c.at(-1).s));
  else { let i = 1; while (c[i].n < n) i++; s = c[i - 1].s + (c[i].s - c[i - 1].s) * (n - c[i - 1].n) / (c[i].n - c[i - 1].n || 1); }
  return { s: m.dir > 0 ? s : m.L - s, side: (parity(n) ? -1 : 1) * m.even * m.dir, near };
}
