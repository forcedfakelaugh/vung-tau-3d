// The names over doors, for "Tìm phố": public/data/search.json, loaded when the search is first opened. Streets come from p/streets.json.
// Run after match_places.mjs and fronts_apply.mjs, on their output: node scripts/search_index.mjs
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { makePlan, setPaints } from '../src/facadePlan.js';
import { applyPlaces, hasHotel, houseKey } from '../src/places.js';
import { makeHeight } from '../src/height.js';
import { doorStops } from '../src/search.js';

const at = f => new URL(`../public/data/${f}`, import.meta.url), J = f => JSON.parse(fs.readFileSync(at(f)));
// { about, streets: names, places: [text, x dm, z dm, degrees the door faces from north, street (below -1: only near street -n - 2; -1 none), ...] }: the signs as the page puts them on the houses
export function searchIndex() {
  const W = J('world.json'), N = J('p/streets.json'), G = W.grid, land = makeHeight(G, Float32Array.from(new Int16Array(new Uint8Array(fs.readFileSync(at('height.bin'))).buffer), v => v * G.scale)), signs = [];
  setPaints(W.paints);
  for (const k of Object.keys(W.tiles).sort()) {
    if (!fs.existsSync(at(`p/${k}.json`))) continue;
    const data = J(`p/${k}.json`), rows = J(`t/${k}.json`).buildings.filter(([, , r]) => { let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; } return data.houses[houseKey({ cx: x * 2 / r.length, cz: z * 2 / r.length })]; }); if (!rows.length) continue;
    const box = [1e9, 1e9, -1e9, -1e9]; for (const [, , r] of rows) for (let i = 0; i < r.length; i += 2) { box[0] = Math.min(box[0], r[i] - 60); box[1] = Math.min(box[1], r[i + 1] - 60); box[2] = Math.max(box[2], r[i] + 60); box[3] = Math.max(box[3], r[i + 1] + 60); }
    const ids = W.roads.map((_, i) => i).filter(i => { const p = W.roads[i][2]; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let q = 0; q < p.length; q += 2) { a = Math.min(a, p[q]); b = Math.min(b, p[q + 1]); c = Math.max(c, p[q]); d = Math.max(d, p[q + 1]); } return a < box[2] && c > box[0] && b < box[3] && d > box[1]; }), roads = ids.map(i => W.roads[i]);
    const plan = makePlan(rows, land, roads, null, rows.length, b => hasHotel(data, houseKey(b)), b => data.houses[houseKey(b)]); applyPlaces(plan, data);
    for (const b of plan) for (const w of b.walls) for (const [s, t] of [...(w.fronts ?? []).flatMap((f, u) => (f?.signs ?? []).map(s => [s, (u + .5) / w.units])), ...(w.boards ?? []).map(s => [s, s.t ?? .5])]) {
      const text = s.text?.normalize('NFC').replace(/\s+/g, ' ').trim(); if (!text || !/\p{L}{2}/u.test(text)) continue;
      const x = w.a[0] + w.tx * w.len * t, z = w.a[1] + w.tz * w.len * t, turn = Math.atan2(w.nx, -w.nz), stops = doorStops(roads, { x, z, facing: turn }, { reach: 60 }), n = i => N.roads[ids[stops[i].id]], near = stops.findIndex((_, i) => n(i) >= 0);
      signs.push([text, Math.round(x * 10), Math.round(z * 10), Math.round(turn * 180 / Math.PI), near < 0 ? -1 : near ? -n(near) - 2 : n(0)]);
    }
  }
  signs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0) || a[1] - b[1] || a[2] - b[2]);
  // one shop with two boards at one corner is one place
  const kept = signs.filter((s, i) => { for (let k = i - 1; k >= 0 && signs[k][0] === s[0]; k--) if (Math.hypot(signs[k][1] - s[1], signs[k][2] - s[2]) < 400) return false; return true; }), of = n => n < -1 ? -n - 2 : n, used = [...new Set(kept.map(s => of(s[4])))].filter(n => n >= 0).sort((a, b) => a - b), no = new Map(used.map((n, i) => [n, i]));
  return { about: 'Overture Maps places (CDLA-Permissive-2.0), OpenStreetMap (ODbL). See scripts/search_index.mjs', streets: used.map(n => N.streets[n]), places: kept.flatMap(s => [...s.slice(0, 4), s[4] === -1 ? -1 : s[4] < 0 ? -no.get(of(s[4])) - 2 : no.get(s[4])]) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const d = searchIndex(), text = JSON.stringify(d); fs.writeFileSync(at('search.json'), text); console.log(`search.json: ${d.places.length / 5} places on ${d.streets.length} streets, ${Math.round(text.length / 1024)} kB`); }
