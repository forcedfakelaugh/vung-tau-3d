// Ways a visitor takes from the street into temples and churches, ridden on the real ground with the declared floors and all stops of the landmark (trees of the map are left out).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { computeRoads, openRoads, levelRoads } from '../src/roads.js';
import { makeHeight } from '../src/height.js';
import { makeCollider } from '../src/collide.js';
import { completePark } from '../src/parkLayout.js';
import { levelFronts } from '../src/sites/halong/lot.js';
import { makeFloors } from '../src/sites/floors.js';

const read = f => readFileSync(new URL('../public/data/' + f, import.meta.url)), city = JSON.parse(read('world.json')), raw = read('height.bin');
const h = completePark(city, Float32Array.from(new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2), v => v * city.grid.scale)), land = makeHeight(city.grid, h), roads = openRoads(computeRoads(city));
levelRoads(city, h, land, roads); levelFronts(city.grid, h, land);

async function site(id) {
  const plan = { r: 60, houses: [], ...(await import(`../src/sites/${id}/plan.js`)).default }, build = (await import(`../src/sites/${id}/build.js`)).default, [X, Z] = plan.at, Y = Math.max(land(X, Z), 0), posts = [], walls = []; let seed = 1;
  const g = new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : /create/.test(String(k)) ? () => ({ addColorStop() {}, data: [] }) : () => {}, set: (t, k, v) => (t[k] = v, true) });
  await build({ THREE, site: { ...plan, id }, small: true, roads: [], traffic: null, lamp() {}, land: (x, z) => land(X + x, Z + z) - Y, random: () => (seed = seed * 16807 % 2147483647) / 2147483647, paint(w, h, d) { d(g, w, h); return [0, 0, 1, 1]; }, sign: () => [0, 0, 1, 1],
    mesh(geometry, color, o) { const m = new THREE.Mesh(geometry); m.userData = { color, kind: 'matt', ...o }; return m; }, post(x, z, r = .3) { posts.push(X + x, Z + z, r); }, wall(ring) { walls.push(ring.map((v, i) => v + (i & 1 ? Z : X))); } });
  return { Y, walls, plan, laid: makeFloors([plan], land), col: makeCollider([...plan.houses.filter(q => !q.open).map(q => [q.h, 0, q.ring]), ...walls.map(w => [3, 0, w])], [], posts) };
}
const sites = {}, get = id => sites[id] ??= site(id);

// landmark, way, origin and turn of its points, points, height at the end above the landmark's zero
const ways = [
  ['thichca', 'cổng lên nền trên bậc dài', [-1293.5, -4112.3], 1.7916250965, [[0,13],[0,4],[0,-3],[-1.6,-12],[-3.4,-21]], -14.09],
  ['thichca', 'sân Thiền Lâm tới đài Phật lớn', [0, 0], 0, [[-1310.1,-4106.5],[-1313.8,-4104.3],[-1313.7,-4101.4],[-1318.9,-4097.6],[-1322.5,-4097.8],[-1325,-4099.6],[-1331,-4106],[-1337.5,-4111],[-1346,-4113.6],[-1346.2,-4122.6],[-1343.6,-4123.2],[-1344.3,-4126.2],[-1348,-4126.1],[-1353,-4125.3],[-1356.5,-4127]], 0.51],
  ['thichca', 'vườn tới sân bảo tháp', [0, 0], 0, [[-1364.5,-4119.5],[-1368.5,-4117.5],[-1375.8,-4119.5],[-1381,-4133],[-1372.8,-4142.1],[-1372.8,-4154.3],[-1374,-4163],[-1377,-4170]], -2.91],
  ['thichca', 'đình bát giác và tượng nhập Niết Bàn', [0, 0], 0, [[-1400,-4126],[-1408,-4122],[-1407.5,-4110.8],[-1400,-4108],[-1413.4,-4117.5],[-1432.4,-4105.5],[-1445,-4097],[-1448,-4088],[-1444.5,-4084.6]], 6.73],
  ['linhsoncotu', 'cổng giữa lên sân cao rồi ra', [93.05, -265.75], 3.0335926, [[0.4,17],[0.4,9.4],[0.4,7],[-3,5.5],[-3,2],[3.5,1.6],[3.4,6],[0.5,8.3],[0.4,14]], 0],
  ['linhsoncotu', 'lối xe vào sân sau', [93.05, -265.75], 3.0335926, [[-9.5,14],[-9.5,5],[-9,-10],[-8.5,-24],[8,-26],[9,-6]], 0],
  ['nietban', 'hẻm, cầu thang trong cổng, sân, sân trên', [-679, 704], -0.711, [[13,22.5],[6.5,23.5],[1,23.6],[0,20.6],[0,18],[0.5,13],[0.52,9],[0.5,4.5],[-0.8,2.5],[1.4,-1],[6.6,3],[11.2,3.2],[11.2,-3.8],[9.8,-8.5],[1,-8.6]], 3.9],
  ['dinhthangtam', 'cổng tới Lăng Ông và Miếu Bà', [-9.2, -337.2], -0.705, [[17,14],[13.2,7],[7,4],[0,4.5],[-9,1],[-9.5,-20],[-10,-38],[-8.6,-20],[-8.8,3.5],[8.3,3.5],[8.2,-10],[8.2,-41.5],[14.5,-41],[14.6,-20],[23,-19]], 0],
  ['nhathobenda', 'cầu thang bên lên trước cửa nhà thờ', [-1898, -4926], 2.0839, [[5,57],[4,30],[4,18],[9,14.7],[14,14.7],[19.6,14.4],[19.9,11],[20,8],[24,5],[14,5],[2.6,4.6],[-8.8,5]], 3.3],
  ['nhathovungtau', 'cổng trước, quanh sân, ra cổng hông', [-617, -1008], -1.2095131716320704, [[10,46.7],[1,46.7],[-0.5,43],[-0.5,37.5],[-4.5,33],[-0.5,30.5],[-12.7,29],[-13.2,8],[-13.6,-24],[-5,-27],[13.2,-26],[13.4,7],[20,7],[21.5,30],[20,47],[10,53.5],[7,62],[8,72]], -0.71],
  ['baidau', 'đường xe lên chân tượng rồi xuống', [-2251, -3810], 0, [[-128,184],[-112,167],[-86,144.5],[-61,122.5],[-55.3,100],[-51,79],[-35,52],[-20,30],[-8.5,12.7],[-20,30],[-35,52],[-49,73],[-53.5,93]], -38.6],
  ['baidau', 'lối tới trước nhà thờ', [-2251, -3810], 0, [[-61,122.5],[-55.5,101],[-53.6,94.6],[-37,108.7],[-34.7,111.9],[-31.3,118.0],[-24.9,121.2],[-18.0,123.0],[-21.4,115.7]], -34.4],
  ['baidau', 'lối tới nhà nguyện', [-2251, -3810], 0, [[-61,122.5],[-55.5,101],[-54.5,94],[-72,83.4],[-88,74.2]], -39.54],
];
for (const [id, name, at, turn, points, end] of ways) test(`${id}: ${name}`, async () => {
  const S = await get(id), c = Math.cos(turn), s = Math.sin(turn), way = points.map(([x, z]) => [at[0] + x * c + z * s, at[1] - x * s + z * c]), p = { x: way[0][0], z: way[0][1] };
  let y = Math.max(land(p.x, p.z), S.laid(p.x, Infinity, p.z)), most = 0;
  for (const [i, [x, z]] of way.entries()) for (let n = 0; ; n++) {
    const d = Math.hypot(x - p.x, z - p.z); if (d < .7) break; assert.ok(n < 1500, `stuck ${d.toFixed(1)} m before point ${i}`);
    S.col.move(p, (x - p.x) / d * .1, (z - p.z) / d * .1); const f = Math.max(land(p.x, p.z), S.laid(p.x, y + .6, p.z)); if (Math.abs(f - y) > Math.abs(most)) most = f - y; y = f;
  }
  assert.ok(Math.abs(most) < .75, `step of ${most.toFixed(2)} m`);     // up at most .6 by the rule of the ride; down over the edge of a path a little more
  assert.ok(Math.abs(y - S.Y - end) < .3, `ends at ${(y - S.Y).toFixed(2)}, not ${end}`);
});
test('shut stays shut: walls, statues and the hall under the terrace of Bến Đá', async () => {
  for (const [id, x, z] of [['nietban', 4.4, -.4], ['nietban', -5, 10], ['nhathobenda', 0, 0], ['nhathovungtau', -.5, 10], ['baidau', 0, 0], ['dinhthangtam', 10.9, -25]]) {
    const S = await get(id), t = S.plan.turn ?? (id === 'dinhthangtam' ? -.705 : 0), c = Math.cos(t), s = Math.sin(t), X = S.plan.at[0] + x * c + z * s, Z = S.plan.at[1] - x * s + z * c;
    for (let a = 0; a < 6.28; a += .4) { const p = { x: X + Math.cos(a) * 45, z: Z + Math.sin(a) * 45 }; if (S.col.indoors(p.x, p.z)) continue; for (let n = 0; n < 500; n++) S.col.move(p, (X - p.x) * .1 / Math.hypot(X - p.x, Z - p.z), (Z - p.z) * .1 / Math.hypot(X - p.x, Z - p.z)); assert.ok(Math.hypot(X - p.x, Z - p.z) > .3, `${id} ${x},${z} is open from ${a.toFixed(1)}`); }
  }
});
test('no declared floor away from the landmarks', async () => { for (const id in sites) assert.equal((await sites[id]).laid(0, 500, -700), -Infinity); });
