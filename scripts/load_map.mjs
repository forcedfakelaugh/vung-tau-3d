// The still map shown while the city loads: coast, hills and main roads, written straight into index.html so that it is there before any data.
// Run after a change of coast or main roads (rebuild.sh does): node scripts/load_map.mjs
import fs from 'node:fs';
const at = p => new URL(`../${p}`, import.meta.url), { grid, roads } = JSON.parse(fs.readFileSync(at('public/data/world.json')));
const raw = fs.readFileSync(at('public/data/height.bin')), H = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);
const UNIT = 5, SKIP = 2, step = grid.step * SKIP, nx = Math.floor((grid.nx - 1) / SKIP) + 1, nz = Math.floor((grid.nz - 1) / SKIP) + 1;      // map units of 5 m, heights every 20 m
const low = -1e-3, height = (i, j) => i < 0 || j < 0 || i >= nx || j >= nz ? -2 : H[j * SKIP * grid.nx + i * SKIP] * grid.scale;

// Rings around everything at or above a level (marching squares; where two corners touch only across, the middle of the square decides).
function rings(level) {
  const next = new Map(), pts = new Map();
  const cut = (i, j, k, l) => {
    const id = `${Math.min(i, k)},${Math.min(j, l)},${i === k ? 'v' : 'h'}`;
    if (!pts.has(id)) { const a = height(i, j), b = height(k, l), t = (level - a) / (b - a); pts.set(id, [grid.x0 + (i + (k - i) * t) * step, grid.z0 + (j + (l - j) * t) * step]); }
    return id;
  };
  for (let j = -1; j < nz; j++) for (let i = -1; i < nx; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], up = c.map(p => height(...p) >= level); if (up.every(Boolean) || !up.some(Boolean)) continue;
    const from = [], to = [];
    for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; if (up[k] !== up[n]) (up[k] ? from : to).push([k, cut(...c[k], ...c[n])]); }
    if (from.length === 1) next.set(from[0][1], to[0][1]);
    else { const high = c.reduce((s, p) => s + height(...p), 0) / 4 >= level; for (const [k, id] of from) next.set(id, to.find(([n]) => n === (k + (high ? 1 : 3)) % 4)[1]); }
  }
  const out = [];
  while (next.size) { const ring = []; let id = next.keys().next().value; while (next.has(id)) { ring.push(pts.get(id)); const n = next.get(id); next.delete(id); id = n; } out.push(ring); }
  return out;
}
const area = r => Math.abs(r.reduce((s, [x, z], i) => { const [a, b] = r[(i + 1) % r.length]; return s + x * b - a * z; }, 0) / 2);
// Fewest points that stay within `off` metres of the line.
function thin(p, off) {
  if (p.length < 3) return p; const [ax, az] = p[0], [bx, bz] = p.at(-1), l = Math.hypot(bx - ax, bz - az); let far = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = l ? Math.abs((p[i][0] - ax) * (bz - az) - (p[i][1] - az) * (bx - ax)) / l : Math.hypot(p[i][0] - ax, p[i][1] - az); if (d > far) { far = d; k = i; } }
  return far > off ? [...thin(p.slice(0, k + 1), off).slice(0, -1), ...thin(p.slice(k), off)] : [p[0], p.at(-1)];
}
function draw(list, close) {
  let s = '';
  for (const p of list) {
    let [x, z] = p[0].map(v => Math.round(v / UNIT)), part = '';
    for (const q of p.slice(1)) { const a = Math.round(q[0] / UNIT), b = Math.round(q[1] / UNIT); if (a === x && b === z) continue; part += `${part && a >= x ? ' ' : ''}${a - x}${b < z ? '' : ' '}${b - z}`; x = a; z = b; }
    if (part) s += `M${p[0].map(v => Math.round(v / UNIT)).join(' ')}l${part}${close ? 'z' : ''}`;
  }
  return s;
}
const shape = (level, least, off) => draw(rings(level).filter(r => area(r) > least).map(r => thin([...r, r[0]], off).slice(0, -1)).filter(r => r.length > 2), true);

// Main roads light up outwards from Bãi Trước, one group for each step of the loading.
const STEPS = 6, main = roads.filter(r => /^(primary|secondary|tertiary)$/.test(r[0])).map(([, , c]) => { const p = []; for (let i = 0; i < c.length; i += 2) p.push([c[i], c[i + 1]]); return p; });
const away = p => { const [x, z] = p[p.length >> 1]; return Math.hypot(x + 1007, z + 752); };
main.sort((a, b) => away(a) - away(b));
const near = main.filter(p => away(p) < 7500), share = near.length / STEPS, groups = Array.from({ length: STEPS }, (_, k) => k === STEPS - 1 ? main.slice(Math.floor(k * share)) : main.slice(Math.floor(k * share), Math.floor((k + 1) * share)));
const words = [['Núi Lớn', -1760, -2960], ['Núi Nhỏ', -640, 370], ['Bãi Trước', -1750, -560], ['Bãi Sau', 2150, -700]];
const u = v => Math.round(v / UNIT), X = [-2900, 3300], Z = [-6300, 1900];
const svg = `<svg viewBox="${u(X[0])} ${u(Z[0])} ${u(X[1] - X[0])} ${u(Z[1] - Z[0])}" aria-hidden="true">
<path class="land" d="${shape(low, 8000, 9)}"/>
<path class="hill" d="${shape(30, 40000, 10)}"/>
<path class="hill" d="${shape(110, 20000, 10)}"/>
${groups.map(g => `<path class="way" d="${draw(g.map(p => thin(p, 7)), false)}"/>`).join('\n')}
${words.map(([t, x, z]) => `<text${t.startsWith('Bãi') ? ' class="sea"' : ''} x="${u(x)}" y="${u(z)}">${t}</text>`).join('')}
</svg>`;
const page = fs.readFileSync(at('index.html'), 'utf8'), made = page.replace(/<!-- load_map -->[^]*?<!-- \/load_map -->/, () => `<!-- load_map -->${svg}<!-- /load_map -->`);
if (!made.includes(svg)) throw new Error('index.html: thiếu chỗ đặt bản đồ lúc tải (load_map)');
if (made !== page) fs.writeFileSync(at('index.html'), made);
console.log('bản đồ lúc tải', svg.length, 'bytes');
