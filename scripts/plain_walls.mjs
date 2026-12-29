// Finds the walls of landmarks that a rider sees from a road and that their build.js left without any picture, writes src/sites/plainwalls-data.js (drawn by plainwalls.js).
// Every edge of a landmark's houses that faces a road is looked at square on: a grid of samples keeps the nearest face; the largest bare rectangles of one plane and colour are the plain walls.
// Run after changing a landmark: node scripts/plain_walls.mjs
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { makeHeight } from '../src/height.js';

// Looked at one by one (29/12/2026): fronts drawn from photographs that are plain in the photograph too, sheds, fences, sign walls. Nothing is added there.
const LEAVE = new Set(['imperial', 'lottemart', 'nhathovungtau', 'vungtauplaza', 'merastis', 'oceanbank', 'oscland', 'bidvthd', 'vuonda', 'npl02', 'kedoc', 'bot', 'halong-baidua', 'halong-ocap', 'gac304', 'lamsonsquare', 'doubletree', 'densophuhai']);
// Shrines, halls, long yard walls: streaks, but no windows.
const BLIND = new Set(['dinhthangtam', 'vomleloi', 'biahoitn', 'soho', 'sanxanh', 'petro121', 'thongnhat50']);

const at = p => new URL(`../${p}`, import.meta.url), STEP = .25, MINW = 4, MINH = 3, FRONT = 6;

const pen = new Proxy({}, { get: (t, k) => k in t ? t[k] : /^create/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 50 }) : () => {}, set: (t, k, v) => (t[k] = v, true) });

export async function faces(plan, build, small, land) {
  const [X, Z] = plan.at, Y = Math.max(land(X, Z), 0); let seed = 1; for (const c of plan.id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const paint = (w, h, draw) => { draw(pen, w, h); return [0, 0, 1, 1]; };
  const kit = { THREE, small, site: plan, roads: [], logos: new Map(), land: (x, z) => land(X + x, Z + z) - Y, paint, sign: () => [0, 0, 1, 1], post() {}, wall() {}, lamp() {},
    random: () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; },
    mesh(g, color = '#ffffff', o = {}) { const m = new THREE.Mesh(g); m.userData = { color, kind: 'matt', ...o }; return m; } };
  const root = await build(kit), out = [], M = new THREE.Matrix4(), v = new THREE.Vector3(), col = new THREE.Color(); root.updateMatrixWorld(true);
  const take = (o, matrix) => {
    const G = o.geometry, p = G.attributes.position, vc = G.attributes.color, uv = G.attributes.uv, ix = G.index, P = [], flip = matrix.determinant() < 0; col.set(o.userData.color);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(matrix); P.push([v.x, v.y, v.z]); }
    const n = ix ? ix.count : p.count, solid = o.userData.kind !== 'cut' && !o.userData.glow, one = q => uv && q.every(i => uv.getX(i) === uv.getX(q[0]) && uv.getY(i) === uv.getY(q[0])), plain = '#' + col.getHexString();
    for (let i = 0; i + 2 < n; i += 3) { const q = [0, 1, 2].map(j => ix ? ix.getX(i + j) : i + j); if (flip) q.reverse();
      const c = vc ? '#' + col.clone().multiply(new THREE.Color(vc.getX(q[0]), vc.getY(q[0]), vc.getZ(q[0]))).getHexString() : plain; out.push([P[q[0]], P[q[1]], P[q[2]], solid && (!o.userData.cell || one(q)) ? c : null, o.userData.kind === 'cut']); }
  };
  root.traverse(o => { if (!o.isMesh) return; if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); take(o, M.clone().premultiply(o.matrixWorld)); } else take(o, o.matrixWorld); });
  return out;
}
// what is seen of the edge a-b from outside: per sample [distance in front of the edge, colour or null, upright and square on]
function look(tris, ax, az, ux, uz, nx, nz, nu, nv) {
  const D = new Float32Array(nu * nv).fill(-Infinity), K = new Array(nu * nv).fill(null);
  for (const [a, b, c, color, both] of tris) {
    const q = [a, b, c].map(p => { const x = p[0] - ax, z = p[2] - az; return [(x * ux + z * uz) / STEP, p[1] / STEP, x * nx + z * nz]; }), area = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]);
    if (Math.abs(area) < 1e-4 || area < 0 && !both) continue;
    const u0 = Math.max(0, Math.ceil(Math.min(q[0][0], q[1][0], q[2][0]) - .5)), u1 = Math.min(nu - 1, Math.floor(Math.max(q[0][0], q[1][0], q[2][0]) - .5)), v0 = Math.max(0, Math.ceil(Math.min(q[0][1], q[1][1], q[2][1]) - .5)), v1 = Math.min(nv - 1, Math.floor(Math.max(q[0][1], q[1][1], q[2][1]) - .5));
    const deep = Math.max(q[0][2], q[1][2], q[2][2]) - Math.min(q[0][2], q[1][2], q[2][2]);
    for (let j = v0; j <= v1; j++) for (let i = u0; i <= u1; i++) {
      const x = i + .5, y = j + .5, s = ((q[1][0] - x) * (q[2][1] - y) - (q[2][0] - x) * (q[1][1] - y)) / area, t = ((q[2][0] - x) * (q[0][1] - y) - (q[0][0] - x) * (q[2][1] - y)) / area, r = 1 - s - t; if (s < -1e-6 || t < -1e-6 || r < -1e-6) continue;
      const d = s * q[0][2] + t * q[1][2] + r * q[2][2], k = j * nu + i; if (d > FRONT || d < -1.5 || d <= D[k]) continue; D[k] = d; K[k] = deep < .06 ? color : null;
    }
  }
  return { D, K };
}
function largest(ok, nu, nv) {
  const H = new Int32Array(nu); let best = null;
  for (let j = 0; j < nv; j++) { for (let i = 0; i < nu; i++) H[i] = ok(j * nu + i) ? H[i] + 1 : 0;
    const st = []; for (let i = 0; i <= nu; i++) { const h = i < nu ? H[i] : 0; let from = i; while (st.length && st.at(-1)[1] >= h) { const [s, g] = st.pop(), w = i - s; if (w * STEP >= MINW && g * STEP >= MINH && (!best || w * g > best.a)) best = { a: w * g, i0: s, i1: i, j0: j - g + 1, j1: j + 1 }; from = s; } st.push([from, h]); } }
  return best;
}
export async function plainWalls(edges) {
  const city = JSON.parse(fs.readFileSync(at('public/data/world.json'))), G = city.grid, land = makeHeight(G, Float32Array.from(new Int16Array(new Uint8Array(fs.readFileSync(at('public/data/height.bin'))).buffer), v => v * G.scale)), out = {};
  for (const id of [...new Set(edges.map(e => e.id))].sort()) { if (LEAVE.has(id)) continue;
    const plan = { ...(await import(at(`src/sites/${id}/plan.js`))).default, id }, build = (await import(at(`src/sites/${id}/build.js`))).default, both = []; for (const small of [false, true]) both.push(await faces(plan, build, small, land));
    const rows = [];
    for (const e of edges.filter(e => e.id === id)) {
      const L = Math.hypot(e.x1 - e.x0, e.z1 - e.z0), ux = (e.x1 - e.x0) / L, uz = (e.z1 - e.z0) / L, nx = -uz, nz = ux, ax = e.x0 - plan.at[0], az = e.z0 - plan.at[1], nu = Math.floor(L / STEP), nv = Math.ceil((e.h + 1) / STEP), [A, B] = both.map(t => look(t, ax, az, ux, uz, nx, nz, nu, nv)), used = new Uint8Array(nu * nv);
      for (let turn = 0; turn < 4; turn++) {
        const count = new Map(); for (let k = 0; k < nu * nv; k++) if (!used[k] && A.K[k] && A.K[k] === B.K[k] && Math.abs(A.D[k] - B.D[k]) < .05) { const q = `${A.K[k]} ${Math.round(A.D[k] * 10)}`; count.set(q, (count.get(q) ?? 0) + 1); }
        let best = null; for (const q of [...count].sort((a, b) => b[1] - a[1]).slice(0, 4)) { const [c, d] = q[0].split(' '), r = largest(k => !used[k] && A.K[k] === c && B.K[k] === c && Math.abs(A.D[k] - d / 10) < .08 && Math.abs(B.D[k] - d / 10) < .08, nu, nv); if (r && (!best || r.a > best.a)) best = { ...r, c }; }
        if (!best) break; const { i0, i1, j0, j1, c } = best; for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) used[j * nu + i] = 1;
        const d = A.D[(j0 + j1 >> 1) * nu + (i0 + i1 >> 1)], [lr, lg, lb] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); if (lr * .3 + lg * .59 + lb * .11 < 95) continue;                  // dark: cladding or the inside of a shop
        const p = i => [ax + ux * i * STEP + nx * d, az + uz * i * STEP + nz * d], [a, b] = [p(i0), p(i1)], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, my = (j0 + j1) / 2 * STEP;
        if (rows.some(r => { const l = Math.hypot(r[2] - r[0], r[3] - r[1]), x = (r[2] - r[0]) / l, z = (r[3] - r[1]) / l, s = (mx - r[0]) * x + (mz - r[1]) * z; return s > 0 && s < l && my > r[4] && my < r[5] && Math.abs((mx - r[0]) * z - (mz - r[1]) * x) < .3; })) continue;
        rows.push([...a, ...b, j0 * STEP, j1 * STEP].map(v => +v.toFixed(2)).concat(c, e.main || BLIND.has(id) ? 1 : 0));
      }
    }
    if (rows.length) out[id] = rows;
  }
  return out;
}

// edges of the landmarks' houses that face a road with nothing in between
export async function roadEdges() {
  const C = 60, key = (x, z) => `${Math.floor(x / C)},${Math.floor(z / C)}`, grid = new Map(), city = JSON.parse(fs.readFileSync(at('public/data/world.json'))), sites = [], out = [];
  for (const [kind, , p] of city.roads) if (/^(primary|secondary|tertiary|trunk|residential|unclassified|living_street)/.test(kind)) for (let i = 0; i + 3 < p.length; i += 2) {
    const s = [p[i], p[i + 1], p[i + 2], p[i + 3], kind], n = Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / 30) || 1, seen = new Set(); for (let j = 0; j <= n; j++) seen.add(key(s[0] + (s[2] - s[0]) * j / n, s[1] + (s[3] - s[1]) * j / n)); for (const k of seen) (grid.get(k) ?? grid.set(k, []).get(k)).push(s); }
  for (const d of fs.readdirSync(at('src/sites'), { withFileTypes: true }).filter(d => d.isDirectory() && fs.existsSync(at(`src/sites/${d.name}/plan.js`))).sort((a, b) => a.name < b.name ? -1 : 1)) for (const h of (await import(at(`src/sites/${d.name}/plan.js`))).default.houses ?? []) sites.push({ id: d.name, h: h.h, q: Array.from({ length: h.ring.length / 2 }, (_, k) => [h.ring[2 * k], h.ring[2 * k + 1]]) });
  const near = (x, z) => { let b = null; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of grid.get(key(x + i * C, z + j * C)) ?? []) { const e = s[2] - s[0], f = s[3] - s[1], t = Math.min(1, Math.max(0, ((x - s[0]) * e + (z - s[1]) * f) / (e * e + f * f || 1))), px = s[0] + e * t, pz = s[1] + f * t, d = Math.hypot(px - x, pz - z); if (!b || d < b.d) b = { d, px, pz, k: s[4] }; } return b; };
  const side = (a, b, c, d, x, z) => (c - a) * (z - b) - (d - b) * (x - a), cross = (a, b, c, d, p, q, r, s) => side(a, b, c, d, p, q) * side(a, b, c, d, r, s) < 0 && side(p, q, r, s, a, b) * side(p, q, r, s, c, d) < 0;
  for (const s of sites) { if (s.h < 3.5) continue; const n = s.q.length; let A = 0; s.q.forEach(([a, b], i) => { const [c, d] = s.q[(i + 1) % n]; A += a * d - c * b; });
    s.q.forEach((p, i) => { let a = p, b = s.q[(i + 1) % n]; if (A > 0) [a, b] = [b, a]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 5) return; const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, r = near(mx, mz); if (!r || r.d > 22 || r.d < 2 || ((r.px - mx) * nx + (r.pz - mz) * nz) / r.d < .6) return;
      for (const o of sites) if (o !== s) for (let j = 0; j < o.q.length; j++) { const p = o.q[j], q = o.q[(j + 1) % o.q.length]; if (Math.abs(p[0] - mx) < 60 && Math.abs(p[1] - mz) < 60 && cross(mx + nx * .3, mz + nz * .3, r.px, r.pz, ...p, ...q)) return; }
      out.push({ id: s.id, h: s.h, x0: a[0], z0: a[1], x1: b[0], z1: b[1], main: /^(primary|secondary|trunk)/.test(r.k), look: [r.px, r.pz, Math.atan2(mx - r.px, r.pz - mz)] }); }); }
  return out;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const walls = await plainWalls(await roadEdges()), n = Object.values(walls).flat().length;
  fs.writeFileSync(at('src/sites/plainwalls-data.js'), `// Made by scripts/plain_walls.mjs, not by hand. Last figure 1: no windows are guessed there.\nexport const WALLS = {\n${Object.entries(walls).map(([id, r]) => `  '${id}': [${r.map(q => JSON.stringify(q)).join(', ')}],`).join('\n')}\n};\n`);
  console.log(`${n} plain walls on ${Object.keys(walls).length} landmarks`);
}
