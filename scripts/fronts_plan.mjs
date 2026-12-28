// The front wall of every house as the page draws it now, for scripts/fronts.py: node scripts/fronts_plan.mjs OUT.json
// Row: key, wall a, wall e, normal, foot (metres above the sea), h, units, type, storeys, ground floor height, metres to the kerb, street, per unit [colour, balcony, ground floor, seed]
import fs from 'node:fs';
import { makePlan, setPaints, paintOf, unitSeed, balcony, opening, bays, FRONT } from '../src/facadePlan.js';
import { makeHeight } from '../src/height.js';
import { hasHotel, houseKey, applyPlaces } from '../src/places.js';
import { project, streetKey, makeStreets } from './streets_model.mjs';
import { createServer } from 'vite';

const V = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });      // the list of landmarks is put together by vite
const { taken } = await V.ssrLoadModule('/src/sites/index.js'), { replaced } = await V.ssrLoadModule('/src/khu5tang-plan.js'); await V.close();
const at = f => new URL(`../${f}`, import.meta.url), J = f => JSON.parse(fs.readFileSync(at(f))), city = J('public/data/world.json'), G = city.grid;
const h = Float32Array.from(new Int16Array(new Uint8Array(fs.readFileSync(at('public/data/height.bin'))).buffer), v => v * G.scale), land = makeHeight(G, h);
const keys = Object.keys(city.tiles), rows = keys.flatMap(k => J(`public/data/t/${k}.json`).buildings), houses = Object.assign({}, ...keys.map(k => fs.existsSync(at(`public/data/p/${k}.json`)) ? J(`public/data/p/${k}.json`).houses : {}));
for (const k of Object.keys(houses)) { if (!process.argv[3]) delete houses[k].f; }      // as invented, without what the photos showed, unless a second word asks for it
setPaints(city.paints); const plan = makePlan(rows, land, city.roads, null, rows.length, b => hasHotel({ houses }, houseKey(b)), b => houses[houseKey(b)]?.f); applyPlaces(plan, { houses });
const streets = makeStreets(J('data/raw/osm.json').elements.filter(e => e.type === 'way' && e.tags?.highway && e.tags.name && e.geometry?.length > 1 && e.tags.highway !== 'proposed').map(e => ({ id: e.id, name: e.tags.name, cls: e.tags.highway, p: e.geometry.map(g => project(g.lon, g.lat)) })));
const C = 60, grid = new Map(); for (const s of streets.values()) for (let d = 0; d <= s.line.len; d += 10) { const q = s.line.at(d), k = `${Math.floor(q.x / C)},${Math.floor(q.z / C)}`; (grid.get(k) ?? grid.set(k, new Set()).get(k)).add(s); }
const streetOf = w => { const x = (w.a[0] + w.e[0]) / 2, z = (w.a[1] + w.e[1]) / 2; let best = 28, name = ''; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of grid.get(`${Math.floor(x / C) + i},${Math.floor(z / C) + j}`) ?? []) { const d = Math.abs(s.line.near(x + w.nx * 3, z + w.nz * 3).d) + 3; if (d < best) { best = d; name = s.name; } } return name; };
const r2 = v => Math.round(v * 100) / 100;
const out = plan.map(b => { const w = b.walls[b.front]; return [houseKey(b), w.a, w.e, [r2(w.nx), r2(w.nz)], r2(Math.max(land(w.a[0] + w.nx, w.a[1] + w.nz), land(w.e[0] + w.nx, w.e[1] + w.nz), -1)), b.h, b.units, b.type, b.n, r2(b.gf), w.road, w.road < 99 ? streetOf(w) : '', Array.from({ length: b.units }, (_, u) => { const us = unitSeed(w, u); return [w.paints?.[u] ?? paintOf(us, b.type), balcony(us, b.type, FRONT, 1, b.n), w.fronts?.[u]?.what ?? 0, us]; }), taken(b.ring) || replaced(b.ring) ? 1 : 0, b.roof, r2(b.hi)]; });
fs.writeFileSync(process.argv[2], JSON.stringify({ rows: out, rings: rows.map(r => r[2]), h: rows.map(r => r[0]) })); console.log(out.length, 'houses', out.filter(r => r[10] < 99).length, 'on a street');
