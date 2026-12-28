// Later steps change the output of prepare.py in place: heights, yard walls, trees, road widths. What they once changed stayed changed even when its cause was gone.
// So prepare.py keeps a copy of those parts, and every rebuild starts from it: the result depends on the inputs alone, not on earlier runs.
//   node scripts/prepared.mjs save     called by prepare.py    -> data/raw/prepared.json.gz
//   node scripts/prepared.mjs          first step of scripts/rebuild.sh: puts them back
import { clearPavement } from './open_yards.mjs';
import { addSeen } from './houses_seen.mjs';
import fs from 'node:fs'; import zlib from 'node:zlib'; import { createHash } from 'node:crypto';
const at = f => new URL(`../${f}`, import.meta.url), J = f => JSON.parse(fs.readFileSync(at(f))), KEPT = at('data/raw/prepared.json.gz');
const city = J('public/data/world.json'), keys = Object.keys(city.tiles), tiles = keys.map(k => J(`public/data/t/${k}.json`)), n = tiles.reduce((s, t) => s + t.buildings.length, 0);
const far = fs.readFileSync(at('public/data/far.bin')), high = new Uint16Array(far.buffer, far.byteOffset + n * 8, n);
const hash = () => createHash('sha1').update(JSON.stringify(tiles.map(t => t.buildings.map(b => b[2])))).digest('hex');      // no later step moves a house
if (process.argv[2] === 'save') {
  const all = { about: 'Written by prepare.py, see scripts/prepared.mjs', outlines: hash(), heights: tiles.map(t => t.buildings.map(b => b[0])), yards: tiles.map(t => t.yards), trees: tiles.map(t => t.trees), roads: city.roads, high: [...high] };
  fs.writeFileSync(KEPT, zlib.gzipSync(JSON.stringify(all), { level: 9 })); console.log('kept as prepared:', n, 'houses');
} else {
  const stop = why => { console.error(`${why}: run scripts/prepare.py first (see docs/KYTHUAT.md)`); process.exit(1); };
  if (!fs.existsSync(KEPT)) stop('data/raw/prepared.json.gz is missing');
  const old = JSON.parse(zlib.gunzipSync(fs.readFileSync(KEPT)));
  tiles.forEach((t, i) => { t.buildings.splice(old.heights[i].length); });
  if (old.outlines !== hash()) stop('data/raw/prepared.json.gz belongs to other houses');
  let changed = 0;
  tiles.forEach((t, i) => { t.buildings.forEach((b, k) => { if (b[0] !== old.heights[i][k]) changed++; b.length = 3; b[0] = old.heights[i][k]; }); t.yards = old.yards[i]; t.trees = old.trees[i]; delete t.street; });
  // Retire inferred gates in front of the surveyed fences, before appending
  // the photo runs. Keep the side walls and the openings into the alleys.
  clearPavement(tiles, [
    [8052.5,-8111,8050,-8101], // 545126531707077
    [2365,-3288,2360,-3282.8], // 1555553881987768
    [4537,-4782.6,4532.5,-4778.7], // 3791155031133777
    [2729,-3672,2709.8,-3651.5], // 479669164526342
    [2004.7,-2897,2000.5,-2892.6], // 1275387413772927
  ], 1.1);
  // Photo walls are split at piers. Apply before the shop access cuts.
  const { x0, z0, size } = city.tile;
  for (const { wall: [x, z, a, b], cap, style } of J('data/raw/yard_walls.json')) {
    const n = Math.ceil(Math.hypot(a - x, b - z) / 3.6);
    const at = i => [x + (a - x) * i / n, z + (b - z) * i / n].map(v => +v.toFixed(2));
    for (let i = 0; i < n; i++) {
      const [u, v] = at(i + .5), k = Math.floor((u - x0) / size) + '_' + Math.floor((v - z0) / size);
      (tiles[keys.indexOf(k)].yards ??= []).push([...at(i), ...at(i + 1), 0, style ?? (cap ? 2 : 1)]);
    }
  }
  const idsFile = at('data/raw/building_ids.json.gz'), ids = JSON.parse(zlib.gunzipSync(fs.readFileSync(idsFile)));
  const heights = Float32Array.from(new Int16Array(new Uint8Array(fs.readFileSync(at('public/data/height.bin'))).buffer), v => v * city.grid.scale);
  const boxes = addSeen(city, tiles, old, far, heights, J('data/raw/houses_seen.json'), ids);
  tiles.forEach((t, i) => fs.writeFileSync(at(`public/data/t/${keys[i]}.json`), JSON.stringify(t)));
  fs.writeFileSync(idsFile, zlib.gzipSync(JSON.stringify(ids), { level: 9 }));
  fs.writeFileSync(at('public/data/far.bin'), boxes);
  for (const k of ['paints', 'cuts', 'trim', 'boxes']) delete city[k];                    // each is written again by its own step
  Object.assign(city, { roads: old.roads, paints: [], cuts: [], trim: {}, boxes: [] }); fs.writeFileSync(at('public/data/world.json'), JSON.stringify(city)); console.log('as prepared again:', boxes.length / 15, 'houses,', changed, 'heights put back');
}
