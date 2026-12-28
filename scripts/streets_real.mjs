// Gives every road of public/data/world.json its row of src/streets-real.js and its measured width. Run again after prepare.py; running it twice changes nothing.
// A house that stands closer than the measured width keeps that piece of road narrower: nothing may stand in a carriageway.
import fs from 'fs';
import { REAL } from '../src/streets-real.js';
const D = new URL('../public/data/', import.meta.url), W = JSON.parse(fs.readFileSync(new URL('world.json', D))), N = JSON.parse(fs.readFileSync(new URL('p/streets.json', D))), R = W.roads;
// Whole streets are one line in OSM: cut where the row changes, so that each part has its own width. New pieces go to the end, other numbers stay.
for (const [n, i] of (W.cuts ?? []).slice().reverse()) { R[i][2].push(...R[n][2].slice(2)); R.length = n; N.roads.length = n; }
W.cuts = []; const row = (n, side, x, z) => REAL.find(q => q.on[0] === n && q.on[1] === side && x >= q.on[2] && x < q.on[3] && z >= q.on[4] && z < q.on[5]);
for (let i = 0; i < R.length; i++) { const n = N.streets[N.roads[i]], p = R[i][2]; if (!REAL.some(q => q.on[0] === n) || R[i][1] < 7) continue; let was = null;
  for (let k = 0; k + 3 < p.length; k += 2) { const q = row(n, 0, (p[k] + p[k + 2]) / 2, (p[k + 1] + p[k + 3]) / 2); if (!q) break; if (was && q !== was) { W.cuts.push([R.length, i]); R.push([R[i][0], R[i][1], p.slice(k), ...R[i].slice(3)]); N.roads.push(N.roads[i]); p.length = k + 2; break; } was = q; } }
const name = N.roads.map(i => N.streets[i]), G = 24, key = (x, z) => Math.floor(x / G) * 1e5 + Math.floor(z / G), walls = new Map();
const houses = []; for (const f of fs.readdirSync(new URL('t/', D))) JSON.parse(fs.readFileSync(new URL('t/' + f, D))).buildings.forEach(([, , p], n) => houses.push({ k: f.slice(0, -5), n, p }));
for (const H of houses) for (let p = H.p, i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
  const w = [p[j], p[j + 1], p[i], p[i + 1], H], seen = new Set(), n = Math.ceil(Math.hypot(w[2] - w[0], w[3] - w[1]) / 8); for (let k = 0; k <= n; k++) seen.add(key(w[0] + (w[2] - w[0]) * k / n, w[1] + (w[3] - w[1]) * k / n)); for (const k of seen) walls.has(k) ? walls.get(k).push(w) : walls.set(k, [w]);
}
const toSeg = (x, z, [a, b, c, d]) => { const e = c - a, f = d - b, t = Math.min(Math.max(((x - a) * e + (z - b) * f) / (e * e + f * f || 1), 0), 1); return Math.hypot(x - a - e * t, z - b - f * t); };
const samples = p => { const o = []; for (let i = 0; i + 3 < p.length; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.round(l / 2)); for (let k = i ? 1 : 0; k <= n; k++) o.push([p[i] + (p[i + 2] - p[i]) * k / n, p[i + 1] + (p[i + 3] - p[i + 1]) * k / n, (p[i + 2] - p[i]) / l, (p[i + 3] - p[i + 1]) / l]); } return o; };
const front = p => { let d = 99; for (const [x, z] of samples(p)) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const w of walls.get(key(x + a * G, z + b * G)) ?? []) d = Math.min(d, toSeg(x, z, w)); return d; };
// A few fronts drawn too far out over the kerb are pulled back, by no more than MOVE metres; the page puts these outlines in place of those of its tile.
const MOVE = 1.6, trim = {}, middle = p => { let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; } return [x / p.length * 2, z / p.length * 2]; };
function pull(line, half) {
  const S = samples(line), hit = new Set(); for (const [x, z] of S) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const w of walls.get(key(x + a * G, z + b * G)) ?? []) if (toSeg(x, z, w) < half) hit.add(w[4]);
  const next = [];
  for (const H of hit) {
    const q = H.p.slice(); let far = 0;
    for (let i = 0; i < q.length; i += 2) { let d = 1e9, s; for (const v of S) { const e = Math.hypot(q[i] - v[0], q[i + 1] - v[1]); if (e < d) { d = e; s = v; } } if (d >= half) continue; const lat = (q[i] - s[0]) * -s[3] + (q[i + 1] - s[1]) * s[2], m = (half + .02 - Math.abs(lat)) * Math.sign(lat); far = Math.max(far, Math.abs(m)); q[i] = Math.round((q[i] - s[3] * m) * 100) / 100; q[i + 1] = Math.round((q[i + 1] + s[2] * m) * 100) / 100; }
    if (far > MOVE || !far) return false; next.push([H, q]);
  }
  for (const [H, q] of next) { for (const l of walls.values()) for (const w of l) if (w[4] === H) for (const e of [0, 2]) for (let i = 0; i < q.length; i += 2) if (w[e] === H.p[i] && w[e + 1] === H.p[i + 1]) { w[e] = q[i]; w[e + 1] = q[i + 1]; break; } H.old ??= H.p; H.p = q; (trim[H.k] ??= {})[H.n] = H; } return true;
}
// distance to the nearest other line of the same street that runs alongside: [metres, same way]
const beside = i => { const S = samples(R[i][2]), got = []; for (const [x, z, ux, uz] of S) { let best = 99; for (const j of same.get(name[i])) if (j !== i) { const p = R[j][2]; for (let k = 0; k + 3 < p.length; k += 2) { const ex = p[k + 2] - p[k], ez = p[k + 3] - p[k + 1], l = Math.hypot(ex, ez) || 1; if (Math.abs(ex * ux + ez * uz) < .9 * l) continue; const t = ((x - p[k]) * ex + (z - p[k + 1]) * ez) / l / l; if (t < 0 || t > 1) continue; const d = Math.hypot(x - p[k] - ex * t, z - p[k + 1] - ez * t); if (d > 4 && d < 26) best = Math.min(best, d); } } got.push(best); } got.sort((a, b) => a - b); return got[got.length >> 1]; };
const same = new Map(); name.forEach((n, i) => { if (n) same.has(n) ? same.get(n).push(i) : same.set(n, [i]); });
const old = fs.existsSync(new URL('real-widths.json', import.meta.url)) ? JSON.parse(fs.readFileSync(new URL('real-widths.json', import.meta.url))) : {}, was = {}, tell = new Map(); let kept = 0;
// 667228136157538, 479669164526342, 1833129994116333, 541006728828743.
// Allow about two metres for the side strip where mapped centre lines
// pinch together. Move the matching ends of crossing streets with them.
const offsets = new Map([
  ['5613.0,-5567.6', [5613.5,-5567.0]],
  ['5563.2,-5530.8', [5563.4,-5530.5]],
  ['4905.4,-5041.6', [4905.6,-5041.3]],
  ['2713.4,-3640.1', [2714.5,-3639.0]],
  ['1758.5,-2618.3', [1758.7,-2618.1]],
  ['1674.5,-2534.4', [1675.6,-2533.2]],
  ['7953.1,-7200.1', [7955.9,-7199.5]],
  ['7945.1,-7160.7', [7947.2,-7160.2]],
  ['7926.3,-7098.8', [7927.5,-7098.3]],
  ['7900.4,-7041.5', [7902.7,-7040.5]],
  ['7826.7,-6938.1', [7827.5,-6937.4]],
  ['6648.2,-6215.2', [6648.9,-6214.1]],
  ['6450.4,-6094.4', [6451.2,-6093.1]],
  ['5811.6,-5700.5', [5812.0,-5699.9]],
  ['1169.1,-1524.1', [1168.0,-1524.6]],
  ['1206.6,-1598.7', [1204.3,-1599.8]],
  ['1237.3,-1660.0', [1235.0,-1661.2]],
  ['1313.4,-1810.3', [1312.0,-1811.0]],
  ['1351.2,-1879.1', [1349.3,-1880.1]],
  ['1397.0,-1964.4', [1395.4,-1965.4]],
  ['1404.9,-1978.0', [1403.2,-1978.9]],
  ['1410.5,-1987.8', [1408.3,-1988.9]],
  ['1423.6,-2018.6', [1422.0,-2019.3]],
  ['1447.7,-2073.5', [1446.4,-2074.2]],
  ['1481.2,-2143.8', [1480.1,-2144.3]],
  ['1501.7,-2183.2', [1499.5,-2184.4]],
  ['1541.4,-2256.1', [1539.2,-2257.3]],
  ['1592.0,-2359.5', [1589.9,-2360.6]],
  ['1645.5,-2464.5', [1643.0,-2465.8]],
  ['6508.4,-6129.8', [6509.4,-6128.2]],
  // 30 Tháng 4: three lanes each way with a hedge between them all along (1226558992344102, 1522743162032321).
  ['1166,-5017.6', [1164.9,-5018.2]],
  ['1151.3,-4988.9', [1150.4,-4989.4]],
  ['1000.3,-4683.9', [999.2,-4684.5]],
  ['961,-4604.9', [959.9,-4605.4]],
  ['802.1,-4285.5', [803.1,-4285]],
  ['761,-4202.1', [762.3,-4201.4]],
  ['728,-4138.3', [729.5,-4137.5]],
  // Bình Giã south of Trần Bình Trọng: OSM draws the line 4 to 5 m from the eastern fronts and 16 to 17 m from the western ones.
  // The drive of 31/1/2025 (1364562364976743, 508594045588430, 620028187517696) shows equal pavements on both sides and rides 5 to 10 m west of the line.
  ['600.3,-1742.6', [597.6,-1746.4]],
  ['612.9,-1751.4', [609.5,-1756.3]],
  ['634.8,-1766.6', [631.2,-1771.3]],
  ['674,-1799.3', [670.3,-1803.7]],
  ['687,-1810.5', [683.2,-1814.8]],
  ['694.9,-1817.4', [691.3,-1821.9]],
  ['706.4,-1825.8', [703.0,-1830.3]],
  ['733.2,-1845.8', [730.5,-1849.8]],
  ['753.6,-1857.9', [751.7,-1861.2]],
  ['769.7,-1867.6', [768.0,-1871.0]],
  ['777.3,-1870.8', [775.8,-1874.3]],
  ['816.8,-1887.3', [814.8,-1891.8]],
  ['887,-1920.3', [884.4,-1925.9]],
  ['935,-1941.8', [932.4,-1947.4]],
  ['958,-1952.3', [955.5,-1958.0]],
  ['996.3,-1969.3', [993.8,-1975.0]],
  ['1046.1,-1991.3', [1043.5,-1996.9]],
  ['1088.9,-2012.5', [1086.1,-2018.0]],
  ['1119.3,-2029', [1116.7,-2034.3]],
  ['1145.9,-2040.8', [1144.0,-2044.5]],
  ['1155,-2046.1', [1153.0,-2049.7]],
  ['1165.3,-2051.7', [1163.1,-2055.2]],
  ['1175.7,-2059.3', [1172.8,-2062.3]],
  ['1184.4,-2070.6', [1180.9,-2072.7]],
  ['1187.9,-2078.4', [1184.1,-2080.0]],
  ['1191.9,-2088.9', [1188.0,-2090.2]],
  ['1197.8,-2111.3', [1193.8,-2112.3]],
  ['1225.9,-2223.9', [1220.1,-2224.8]],
  ['1226.4,-2231.1', [1220.5,-2231.8]],
  ['1227.9,-2240.8', [1222.1,-2241.7]],
  ['1229.8,-2252', [1223.9,-2252.8]],
  ['1231.3,-2264.9', [1225.3,-2265.3]],
  ['1231.5,-2276.1', [1225.5,-2276.4]],
  ['1232.2,-2283.6', [1226.2,-2283.5]],
  ['1231.1,-2292.2', [1225.4,-2291.6]],
  ['1230.8,-2295.2', [1225.2,-2294.6]],
  ['1230.4,-2299.2', [1224.9,-2298.7]],
  ['1229.3,-2310.7', [1224.1,-2310.2]],
  ['1228,-2326.7', [1223.3,-2326.3]],
  ['1227.8,-2329.3', [1223.2,-2328.9]],
  ['1224.8,-2356.6', [1221.1,-2356.0]],
  ['1215,-2403', [1212.2,-2401.9]],
  ['1204,-2421.2', [1203.2,-2420.7]],
]);
for (const [, , p] of R) for (let k = 0; k < p.length; k += 2) {
  const q = offsets.get(p[k] + ',' + p[k+1]);
  if (q) [p[k], p[k+1]] = q;
}
R.forEach((r, i) => {
  // Mapillary 920543823570090: the service lane overlaps the main road
  // in the source. Leave about 1.2 m for the flowering trees between them.
  if (name[i] === 'Đường 2 Tháng 9' && r[0] === 'secondary') {
    const p = r[2];
    for (let k = 2; k < p.length - 2; k += 2) {
      if (p[k] === 4214.7 && p[k+1] === -5626.3) p[k+1] = -5627.7;
      if (p[k] === 4116.3 && p[k+1] === -5560) p[k+1] = -5562;
    }
  }
  // 937878654339332: the kerb curves back in front of Điện máy XANH.
  // Interpolate the missing bend on the long straight chord, leaving the junction fixed.
  if (name[i] === 'Nguyễn An Ninh' && r[2][0] === 1154.6 && r[2][2] === 1232.2) {
    const bend = [];
    for (const [along, inset] of [[19,0],[24,.25],[28,.95],[32,1.3],[39,1.35],[53,.55],[66,0]]) {
      bend.push(1154.6 + .7813*along + .6242*inset, -2893.2 + .6242*along - .7813*inset);
    }
    r[2].splice(2, 0, ...bend);
  }
  const id = `${r[2][0]},${r[2][1]},${r[2][2]}`; if (r[3]) { r[1] = old[id] ?? r[1]; r.length = 3; }                                    // as mapped, before the last run
  if (!same.has(name[i]) || !REAL.some(q => q.on[0] === name[i]) || !/^(primary|secondary|tertiary|residential)$/.test(r[0]) || (r[1] < 4.5 && name[i] !== 'Đường 3 Tháng 2')) return;
  const S = samples(r[2]), [mx, mz] = S[S.length >> 1], near = beside(i), side =
    // This six-metre way, between the memorial and Paradise, is the main carriageway.
    name[i] === 'Đường 3 Tháng 2' && r[2][0] === 1130.9 && r[2][2] === 1124.7 ? 1 :
    name[i] === 'Võ Văn Kiệt' ? (r[1] >= 12 ? 0 : 1) : near < 99 && r[1] <= 6.5 && r[0] === 'primary' && /Tháng|Giáp/.test(name[i]) && name[i] !== 'Đường 30 Tháng 4' || r[0] === 'secondary' && /Tháng 9|Giáp/.test(name[i]) ? 2 : near < 99 ? 1 : 0;
  const q = row(name[i], side, mx, mz); if (!q || q.on[0] === 'Trần Phú' && r[1] < 8) return;
  was[id] = r[1]; let w = q.w || r[1];
  if (side && q.w) w = Math.min(w, Math.floor((near - .9) * 2) / 2);                   // the planted strip stays
  // 2088894078231634: leave room for the last planted strip at Paradise.
  if (name[i] === 'Nguyễn An Ninh' && side && mx > 2090) w = Math.min(w, 8.5);
  if (q.w && w !== r[1]) { const f = Math.floor((front(r[2]) - .3) * 4) / 2; if (w > r[1] && f < w && !pull(r[2], w / 2 + .3)) { w = Math.max(r[1], f); kept++; } }
  if (front(r[2]) < w / 2) pull(r[2], w / 2 + .3);                                      // stood on the road before, too
  if (w === 11 || w === 22 && name[i] !== 'Thùy Vân') w -= .5;
  r[1] = w; r[3] = q.id; const l = S.length * 2, k = `${q.id} ${name[i]}/${side}`; tell.set(k, (tell.get(k) ?? new Map()).set(w, (tell.get(k)?.get(w) ?? 0) + l));
});
const keyOf = p => middle(p).map(v => Math.round(v * 10)).join(); let pulled = 0;
W.trim = Object.fromEntries(Object.entries(trim).map(([k, o]) => [k, Object.values(o).map(H => (pulled++, [H.n, H.p, keyOf(H.old), keyOf(H.p)]))]));
fs.writeFileSync(new URL('real-widths.json', import.meta.url), JSON.stringify(was)); fs.writeFileSync(new URL('world.json', D), JSON.stringify(W)); fs.writeFileSync(new URL('p/streets.json', D), JSON.stringify(N));
for (const [k, m] of [...tell].sort((a, b) => parseInt(a[0]) - parseInt(b[0]))) console.log(k, Object.fromEntries(m)); console.log('pieces kept narrower by a house', kept, 'fronts pulled back', pulled);
