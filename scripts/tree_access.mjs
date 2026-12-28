// Driveways at the doors the game actually draws. Emit strips for street_trees.py.
import fs from 'node:fs';
import { WALL } from '../src/khu5tang-plan.js';
import { makePlan, setPaints, unitSeed, bays, opening, FRONT } from '../src/facadePlan.js';
import { makeHeight } from '../src/height.js';
import { hasHotel, houseKey, applyPlaces } from '../src/places.js';

const read = f => fs.readFileSync(new URL('../public/data/' + f, import.meta.url)), json = f => JSON.parse(read(f));
const city = json('world.json'), G = city.grid, rows = [], houses = {}, strips = [], shopEdges = [];
const gates = [];
const land = makeHeight(G, Float32Array.from(new Int16Array(new Uint8Array(read('height.bin')).buffer), v => v * G.scale));
for (const k of Object.keys(city.tiles)) {
  const t = json('t/' + k + '.json'), p = json('p/' + k + '.json');
  for (const [i, ring, a, b] of city.trim?.[k] ?? []) {
    t.buildings[i][2] = ring;
    if (p.houses?.[a]) p.houses[b] = p.houses[a];
  }
  rows.push(...t.buildings);
  Object.assign(houses, p.houses);
  for (const [x, z, u, v, gate] of t.yards ?? []) if (gate) {
    const d = 4 / (Math.hypot(u - x, v - z) || 1), a = (v - z) * d, b = (x - u) * d;
    strips.push([[x + a, z + b], [u + a, v + b], [u - a, v - b], [x - a, z - b]]);
    gates.push(strips.at(-1));
  }
}
setPaints(city.paints);
const plan = makePlan(rows, land, city.roads, null, rows.length, b => hasHotel({ houses }, houseKey(b)), b => houses[houseKey(b)]);
applyPlaces(plan, { houses });
for (const b of plan) for (const w of b.walls) {
  if (w.kind !== FRONT || w.road > 14) continue;
  const width = w.len / w.units, pt = (s, d) => [w.a[0] + s * w.tx + d * w.nx, w.a[1] + s * w.tz + d * w.nz];
  for (let u = 0; u < w.units; u++) {
    const seed = unitSeed(w, u), shop = w.fronts?.[u]?.what ?? 0, n = bays(seed, b.type, FRONT, shop, width, 0), step = width / n;
    for (let i = 0; i < n; i++) {
      const [l, r, , , kind] = opening(seed, b.type, FRONT, shop, step, 0, i, n, b.gf);
      if (kind < 4) continue;
      const start = u * width + i * step, a = start + l, e = start + r, d = Math.min(14, w.road + 1);
      // An open storefront can span the whole lot. Leave its centre free
      // even on streets with a row at the kerb. Keep driveways full width.
      const strip = (l, r) => [pt(l, 0), pt(r, 0), pt(r, d), pt(l, d)];
      // Keep the access lane, not the entire width of a shed or fence.
      const mid = (a + e) / 2;
      if (shop || w.looks?.[u]?.hand) gates.push(strip(Math.max(a, mid - 1.2), Math.min(e, mid + 1.2)));
      if ((kind === 5 || kind === 7) && e - a > 2.4) {
        const m = (a + e) / 2;
        strips.push(strip(m - 1.2, m + 1.2));
        shopEdges.push(strip(a, m - 1.2), strip(m + 1.2, e));
      } else strips.push(strip(a, e));
    }
  }
}
// Match the eager plan list in sites/index.js without starting a dev server.
const root = new URL('../src/sites/', import.meta.url), sites = [WALL];
for (const id of fs.readdirSync(root).sort()) {
  const file = new URL(id + '/plan.js', root);
  if (!fs.existsSync(file)) continue;
  const { clear = [], houses = [], garden = [], at, turn = 0 } = (await import(file)).default;
  for (const [u,v,,,kind] of garden) if (kind === 'phuong' || kind === 'bang') {
    const x = at[0]+u*Math.cos(turn)+v*Math.sin(turn), z = at[1]-u*Math.sin(turn)+v*Math.cos(turn);
    sites.push([x-4,z-4,x+4,z-4,x+4,z+4,x-4,z+4]);
  }
  sites.push(...clear, ...houses.map(h => h.ring));
}
process.stdout.write(JSON.stringify({ strips, gates, shopEdges, sites }, (_, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v));
