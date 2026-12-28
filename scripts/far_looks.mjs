// Gives the far boxes of public/data/far.bin the colours and roofs their houses have close by, so that nothing changes hue when a tile arrives.
// Rewrites Uint8 colour[n] (a number in PALETTE; beyond it in `paints` of world.json, read from photos) and adds Uint8 roof[n] behind it: high half 0 flat, 1 sheet metal, 2 clay tiles; low half the number in SLAB, TON or CLAY of src/facadePlan.js.
// Run last, after prepare.py and match_places.mjs and fronts_apply.mjs: node scripts/far_looks.mjs
import fs from 'node:fs';
import { makePlan, setPaints, paintOf, unitSeed, rn, ih, PALETTE, TON, CLAY, SLAB, R_FLAT, R_TON, R_TILE, R_SHEET } from '../src/facadePlan.js';
import { terrace } from '../src/facadeShell.js';
import { makeHeight } from '../src/height.js';
import { hasHotel, houseKey } from '../src/places.js';

const at = f => new URL(`../public/data/${f}`, import.meta.url), J = f => JSON.parse(fs.readFileSync(at(f))), city = J('world.json'), G = city.grid;
const h = Float32Array.from(new Int16Array(new Uint8Array(fs.readFileSync(at('height.bin'))).buffer), v => v * G.scale), land = makeHeight(G, h);
const keys = Object.keys(city.far), lists = keys.map(k => J(`t/${k}.json`).buildings), n = lists.reduce((s, l) => s + l.length, 0), houses = Object.assign({}, ...keys.map(k => fs.existsSync(at(`p/${k}.json`)) ? J(`p/${k}.json`).houses : {}));
const old = new Uint8Array(fs.readFileSync(at('far.bin'))); if (old.length !== n * 14 && old.length !== n * 15) throw new Error('far.bin does not belong to these tiles');
const out = new Uint8Array(n * 15); out.set(old.subarray(0, n * 13));
const high = new Uint16Array(out.buffer, n * 8, n);
setPaints(city.paints); const plan = makePlan(lists.flat(), land, city.roads, null, n, b => hasHotel({ houses }, houseKey(b)), b => houses[houseKey(b)]), most = l => l.filter(v => l.filter(o => o === v).length === Math.max(...l.map(c => l.filter(o => o === c).length)))[0];
keys.forEach((k, q) => { const from = city.far[k][0], first = lists.slice(0, q).reduce((s, l) => s + l.length, 0); lists[q].forEach((_, i) => {
  const b = plan[first + i], w = b.walls[b.front], us = unitSeed(w, 0), rows = b.p.length === 4 && b.units > 1, s = rows ? ih(b.seed, 0) & 65535 : b.seed, t = b.roof === R_FLAT ? terrace(b, s).kind : '';
  if (b.coastal) high[from + i] = Math.round((b.h + b.hi - b.lo) * 10);
  out[n * 13 + from + i] = w.paints?.some(Boolean) ? PALETTE.length + city.paints.indexOf(most(w.paints.filter(Boolean))) : PALETTE.indexOf(paintOf(us, b.type));
  const metal = b.roof === R_SHEET || (b.p.length === 4 ? t === 'shed' || t === 'sheet' : b.roof !== R_FLAT), c = rn(s, t === 'shed' ? 46 : 40);
  out[n * 14 + from + i] = b.roof === R_TILE ? 32 | c * CLAY.length : b.roof === R_TON ? 16 | c * TON.length : metal ? 48 | c * TON.length : rn(s, 43) * SLAB.length;      // 3: flat, but covered with metal
  if (b.caps) {
    // One box per outline. Choose the leading pitched bay, else the canopy or sheet.
    const cap = b.caps.find(c => c.kind === 2 || c.kind === 3) ?? b.caps.find(c => c.kind === 5) ?? b.caps.find(c => c.kind === 4);
    const id = from + i, angle = old[n * 12 + id] * Math.PI / 256;
    const side = (Math.round((Math.atan2(w.nz, w.nx) - angle) * 2 / Math.PI) + 4) % 4;
    const code = cap.kind === 5 ? 12 : cap.kind === 4 ? 13 : (cap.kind === 2 ? 4 : 8) + side;
    out[n * 14 + id] = code << 4 | cap.tint;
  }
}); });
fs.writeFileSync(at('far.bin'), out); console.log('far.bin', out.length, 'bytes,', n, 'houses');
