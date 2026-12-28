// Photo-confirmed lots are always a suffix of their tile. Reindex the
// column-major far boxes from the previous run, even when a lot was removed.
import { makeHeight } from '../src/height.js';
import { openYards } from './open_yards.mjs';

export function addSeen(city, tiles, old, far, heights, lots, ids) {
  const land = makeHeight(city.grid, heights), { size, x0, z0 } = city.tile;
  const keys = Object.keys(city.tiles), before = Object.values(city.far).reduce((s, [, n]) => s + n, 0);
  if (![14, 15].includes(far.length / before)) throw new Error("far.bin does not match world.json");
  const columns = [0, 2, 4, 6, 8, 10, 12], strips = [], boxes = new Map();
  let source = 0;
  keys.forEach((k, i) => {
    const rows = [], count = old.heights[i].length;
    for (let j = 0; j < count; j++) {
      const index = city.far[k][0] + j;
      const row = columns.map(c => c === 12 ? far[c * before + index] : far.readUInt16LE(c * before + 2 * index));
      row[4] = old.high[source++];
      rows.push(row);
    }
    boxes.set(k, rows);
    ids[k].length = count;
  });
  for (const { photo, storeys, ring } of lots) {
    const [x, z, x1, z1, x2, z2] = ring, cx = (x + x2) / 2, cz = (z + z2) / 2;
    const k = Math.floor((cx - x0) / size) + '_' + Math.floor((cz - z0) / size), tile = tiles[keys.indexOf(k)];
    const width = Math.hypot(x1 - x, z1 - z), depth = Math.hypot(x2 - x1, z2 - z1);
    const u = [(x1 - x) / width, (z1 - z) / width], n = [-u[1], u[0]];
    const ground = [0, 2, 4, 6].map(i => land(ring[i], ring[i + 1])), lo = Math.min(...ground);
    const h = Math.round((storeys * 3.35 + .9) * 10) / 10;
    tile.buildings.push([h, 0, ring]);
    ids[k].push('photo:' + photo + ':' + x + ',' + z);
    boxes.get(k).push([cx * 2, cz * 2, width * 5, depth * 5, (h + Math.max(...ground) - lo) * 10, lo * 10, Math.atan2(u[1], u[0]) * 256 / Math.PI].map(Math.round));
    // Clear guessed yard walls inside the footprint and across its threshold.
    strips.push({ a: [x - n[0] * (depth + .3) - u[0] * .34, z - n[1] * (depth + .3) - u[1] * .34], u, n, len: width + .68, deep: depth + 1 });
  }
  openYards(tiles, strips);
  const total = source + lots.length, out = Buffer.alloc(total * 15);
  let offset = 0;
  city.far = {};
  for (const [k, rows] of boxes) {
    city.tiles[k][0] = rows.length;
    if (rows.length) city.far[k] = [offset, rows.length];
    for (const row of rows) {
      for (let i = 0; i < 6; i++) out.writeUInt16LE(row[i] & 65535, columns[i] * total + offset * 2);
      out[12 * total + offset++] = row[6];
    }
  }
  // The last two columns are recalculated by far_looks.
  return out;
}
