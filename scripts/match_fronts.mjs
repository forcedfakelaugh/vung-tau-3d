// Align observations to doors in street coordinates. A wall can offer several
// alternative subdivisions, but the alignment can use only one of them.
import { inside } from '../src/collide.js';
import { makeStreets, project, streetKey } from './streets_model.mjs';

const angle = Math.cos(35 * Math.PI / 180);
function score(o, door) {
  const { w, x, z, width } = door;
  const dx = x - o.x, dz = z - o.z, dot = w.nx * o.nx + w.nz * o.nz;
  if (dot < angle || Math.hypot(dx, dz) > 9) return 0;
  const along = Math.abs(dx * o.nz - dz * o.nx), across = Math.abs(dx * o.nx + dz * o.nz);
  // A narrow door one whole shop away is poor evidence, even on an empty block.
  if (along > (width + o.width) / 2 + .6 || across > 7) return 0;
  const anchored = o.anchor === door.b && door.wall === door.b.front;
  if (!anchored && (width < 2.4 || width < o.width * .35 || width > o.width * 2.5)) return 0;
  return (anchored ? 15 : 6) - along - .55 * across - 4 * (1 - dot) - 1.3 * Math.abs(Math.log(width / o.width));
}

export function align(reads, walls, line, side, blocked = () => false) {
  const order = (a, b) => a.s - b.s;
  reads.sort(order);
  // Each chain ends at a particular (reading, door). Keep alternatives
  // private until the whole wall is finished so no chain can mix layouts.
  const chains = [];
  for (const { b, wall, w } of walls.sort(order)) {
    const pending = [];
    for (let count = 1; count <= Math.max(1, Math.floor(w.len / 3)); count++) {
      const width = w.len / count;
      if (width > 18 && count > 1) continue;
      const doors = Array.from({ length: count }, (_, u) => {
        const x = w.a[0] + w.tx * width * (u + .5), z = w.a[1] + w.tz * width * (u + .5);
        return { b, wall, w, u, count, width, x, z, ...line.near(x, z) };
      }).sort(order);
      const local = [];
      for (const door of doors) {
        if (door.d * side <= 0) continue;
        const next = [];
        let hidden;
        for (const o of reads) {
          if (Math.abs(o.s - door.s) > 10) continue;
          const gain = score(o, door);
          if (gain <= 0) continue;
          if (o.anchor !== b && (hidden ??= blocked(door))) continue;
          const penalty = .35 * (count - 1);
          let prev, total = gain - penalty;
          for (const list of [chains, local]) for (const c of list) {
            if (c.o.s >= o.s || c.door.s >= door.s) continue;
            // Charge for subdividing only once, when entering the wall.
            const value = c.total + gain - (list === local ? 0 : penalty);
            if (value > total) { prev = c; total = value; }
          }
          if (total > 0) next.push({ prev, door, o, gain, total });
        }
        local.push(...next);
      }
      pending.push(...local);
    }
    chains.push(...pending);
  }
  const out = [];
  let best;
  for (const c of chains) if (c.total > (best?.total ?? 0)) best = c;
  for (let c = best; c; c = c.prev) out.push(c);
  return out.reverse();
}

export function matchFronts(plan, hand, elements, anchors = new Map()) {
  const names = new Set(hand.map(o => o.street));
  const ways = elements.filter(e => e.tags?.highway && e.geometry?.length > 1 && names.has(streetKey(e.tags.name)))
    .map(e => ({ name: e.tags.name, oneway: e.tags.oneway === 'yes', p: e.geometry.map(g => project(g.lon, g.lat)) }));
  const streets = makeStreets(ways), groups = [];
  // Check individual doors too. A long wall may be open at its midpoint
  // but have another building between one end and the pavement.
  const grid = new Map(), key = (x, z) => Math.floor(x / 16) * 4096 + Math.floor(z / 16);
  for (const b of plan) {
    const xs = b.p.map(p => Math.floor(p[0] / 16)), zs = b.p.map(p => Math.floor(p[1] / 16));
    for (let i = Math.min(...xs); i <= Math.max(...xs); i++) for (let j = Math.min(...zs); j <= Math.max(...zs); j++) {
      const k = i * 4096 + j;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(b);
    }
  }
  function blocked({ x, z, w, d }) {
    for (let t = .5; t < Math.min(7, Math.abs(d)); t++) {
      const X = x + w.nx * t, Z = z + w.nz * t;
      if (grid.get(key(X, Z))?.some(b => inside(b.ring, X, Z))) return true;
    }
    return false;
  }
  for (const street of names) {
    const line = streets.get(street)?.line;
    if (!line) continue;
    const all = hand.filter(o => o.street === street).map(raw => {
      const [x, z] = project(raw.lon, raw.lat), a = raw.face * Math.PI / 180;
      return { raw, anchor: anchors.get(raw), width: raw.width, x, z, nx: Math.cos(a), nz: Math.sin(a), ...line.near(x, z) };
    });
    for (const side of [-1, 1]) {
      const reads = all.filter(o => side * o.d > 0);
      if (!reads.length) continue;
      const xs = reads.map(o => o.x), zs = reads.map(o => o.z), walls = [];
      const x0 = Math.min(...xs) - 9, x1 = Math.max(...xs) + 9, z0 = Math.min(...zs) - 9, z1 = Math.max(...zs) + 9;
      for (const b of plan) b.walls.forEach((w, wall) => {
        if (w.shut || w.len < 1 || w.free < 3 && w.road === 99) return;
        const [x, z] = w.a, [X, Z] = w.e;
        if (Math.max(x, X) < x0 || Math.min(x, X) > x1 || Math.max(z, Z) < z0 || Math.min(z, Z) > z1) return;
        const { s, d } = line.near((x + X) / 2, (z + Z) / 2);
        if (d * side > 0 && reads.some(o => Math.abs(o.s - s) <= 10 + w.len / 2 && o.nx * w.nx + o.nz * w.nz >= angle))
          walls.push({ b, wall, w, s });
      });
      const chosen = new Map();
      for (const { door, o, gain } of align(reads, walls, line, side, blocked)) {
        const { b, wall, w, count, u } = door;
        if (!chosen.has(w)) chosen.set(w, { b, wall, units: Array(count), weight: 0 });
        const g = chosen.get(w);
        g.units[u] = o.raw;
        g.weight += gain;
      }
      groups.push(...chosen.values());
    }
  }
  // One primary wall defines the roof and plan. A stepped street front
  // can span several different edges of the same footprint. Keep each
  // measured edge once, including the return at a corner.
  const result = new Map();
  for (const g of groups.values()) if (g.weight > (result.get(g.b.id)?.weight ?? 0)) result.set(g.b.id, g);
  for (const g of groups.sort((a, b) => b.weight - a.weight)) {
    const main = result.get(g.b.id);
    if (g.wall === main.wall || main.extra?.some(m => m.wall === g.wall)) continue;
    // Equal subdivisions can put vacant bays between two wide stores.
    // Collapse only when the observed widths account for the whole edge.
    const w = g.b.walls[g.wall], reads = g.units.filter(Boolean);
    const width = w.len / reads.length;
    if (reads.length > 1 && reads.length < g.units.length && Math.abs(reads.reduce((s, o) => s + o.width, 0) - w.len) < w.len * .2 && reads.every((o, i) => {
      const [x, z] = project(o.lon, o.lat), along = (x - w.a[0]) * w.tx + (z - w.a[1]) * w.tz;
      return o.width >= width * .65 && o.width <= width * 1.9 && Math.abs(along - (i + .5) * width) < width * .5
        && !blocked({ x: w.a[0] + w.tx * (i + .5) * width, z: w.a[1] + w.tz * (i + .5) * width, w, d: w.road });
    })) g.units = reads;
    const bay = w.len / g.units.length;
    if (g.units.some(o => o && (bay < o.width * .52 || bay > o.width * 1.7))) continue;
    (main.extra ??= []).push(g);
  }
  // At a bend, projection onto the road can reverse the order of two
  // neighbours. Recover exact hits on empty bays of an established row.
  const faces = [...result.values()].flatMap(m => [m, ...(m.extra ?? [])]);
  const used = new Set(faces.flatMap(m => m.units));
  for (const o of hand) if (!used.has(o)) {
    const [x, z] = project(o.lon, o.lat), a = o.face * Math.PI / 180;
    for (const { b, wall, units } of faces) {
      if (units.length < 2 || !units.some(h => h?.street === o.street)) continue;
      const w = b.walls[wall], width = w.len / units.length;
      if (Math.abs(width - o.width) > .3 || w.nx * Math.cos(a) + w.nz * Math.sin(a) < .98) continue;
      const u = Math.floor(((x - w.a[0]) * w.tx + (z - w.a[1]) * w.tz) / width);
      if (u < 0 || u >= units.length || units[u]) continue;
      const t = (u + .5) * width, X = w.a[0] + w.tx * t, Z = w.a[1] + w.tz * t;
      if (Math.hypot(x - X, z - Z) > .25 || blocked({ x: X, z: Z, w, d: w.road })) continue;
      units[u] = o;
      break;
    }
  }
  return result;
}
