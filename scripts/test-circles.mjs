import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ngaNam from '../src/sites/nganam/plan.js';
import lamSon from '../src/sites/lam-son/plan.js';
import daiLietSi from '../src/sites/dailietsi/plan.js';
import { circles, circleOf } from '../src/circles.js';
import { ONEWAY } from '../src/vehicles-oneway.js';
import { makeLanes } from '../src/vehicles-lanes.js';
import { computeRoads, openRoads } from '../src/roads.js';
import { makePlanOfStreets } from '../src/props-plan.js';
import { makeCollider } from '../src/collide.js';
import { medians } from '../src/streets-median.js';
import { openFar, boxIndoors } from '../src/far-city.js';

const read = name => fs.readFileSync(new URL('../public/data/' + name, import.meta.url));
const city = JSON.parse(read('world.json')), roads = openRoads(computeRoads(city)), height = () => 3;
const far = openFar(read('far.bin').buffer), indoors = boxIndoors(far, 1.2);
const { signals } = makePlanOfStreets(city, height, roads, boxIndoors(far, .6));
const run = makeLanes({ city, height, indoors, signals });
let step;
do { step = run.next(); } while (!step.done);
const { lanes, at } = step.value;
const collider = makeCollider();
const { x0, z0, size } = city.tile;
const seen = new Set();
collider.add('sites', [], [], [], [ngaNam.paved[0], lamSon.paved[1], daiLietSi.clear[0]]);
function load(x,z) {
  const i = Math.floor((x-x0)/size), j = Math.floor((z-z0)/size), key = i+'_'+j;
  if (seen.has(key)) return;
  seen.add(key);
  const tile = { x: x0+i*size, z: z0+j*size, size };
  const ids = roads.streets.flatMap((st,id) => st.p.some((v,k) => !(k%2) && Math.abs(v-tile.x-size/2)<size && Math.abs(st.p[k+1]-tile.z-size/2)<size) ? [id] : []);
  const green = medians(roads,height,tile,ids,[]);
  const data = JSON.parse(read('t/'+key+'.json'));
  collider.add(key, data.buildings, [], [], green?.rings);
}
// Walk the game's directed path at half-metre steps using the player's
// sliding collision solver. Include the actual islands, hedges and signal poles.
collider.add('poles', [], [], signals.flatMap(s => s.heads.flatMap(h => [h.x,h.z,.16])));
function ride(l, start=0, end=l.e.len) {
  const pos = s => at(l,s,l.e.one ? 0 : l.e.w<5 ? .42 : l.e.w/4,[]);
  const a = pos(start), p = { x:a[0], z:a[2] };
  for (let s=start; s<end;) {
    s = Math.min(s+.5,end);
    const [x,,z] = pos(s);
    load(x,z);
    assert.ok(roads.probe(x,z).dc<0, 'ngoài mặt đường '+[x,z]);
    collider.move(p,x-p.x,z-p.z);
    assert.ok(Math.hypot(p.x-x,p.z-z)<.05, 'vướng ở '+[x,z]);
  }
}

test('Đủ 56 đoạn vòng xoay đang dùng, đặt xe đúng chiều', () => {
  const ways = city.roads.filter(r => circleOf(r[2]));
  assert.equal(ways.length,56);
  for (const [,,,keys] of circles) for (const key of keys.split(' ')) assert.ok(ONEWAY.has(key));
});
for (const [x,z,r] of circles) test('Chạy vào, đi ngược chiều kim đồng hồ và ra khỏi vòng xoay '+[x,z], () => {
  load(x,z);
  const ring = lanes.filter(l => l.e.round && Math.hypot(l.e.X[0]-x,l.e.Z[0]-z)<r+5);
  assert.ok(ring.length>1);
  const nodes = new Set(ring.map(l=>l.to));
  const entries = lanes.filter(l=>!l.e.round && nodes.has(l.to));
  const exits = [...nodes].flatMap(n=>n.out.filter(l=>!l.e.round));
  assert.ok(entries.length && exits.length);
  for (const l of entries) ride(l, Math.max(0,l.e.len-12));
  let cur=ring[0];
  const visited=new Set();
  while (!visited.has(cur)) {
    visited.add(cur);
    const { X,Z,n,one,parkL,parkR }=cur.e;
    assert.ok(one && cur.fwd && !parkL && !parkR);
    for (let i=1; i<=n; i++) assert.ok((X[i-1]-x)*(Z[i]-z)-(Z[i-1]-z)*(X[i]-x)<0);
    ride(cur);
    const next=cur.to.out.filter(l=>l.e.round);
    assert.equal(next.length,1);
    cur=next[0];
  }
  assert.ok(cur===ring[0]);
  assert.equal(visited.size,ring.length);
  for (const l of exits) ride(l,0,Math.min(l.e.len,12));
});
test('Đèn theo ảnh và đường qua các nút lớn', () => {
  for (const [x,z,lit] of [[1655,-2501,false],[8090,-8203,false],[3016,-4856,false],[5223,-6281,false],[1071,-1324,false],[206,-1978,true],[3666,-6920,true],[-408,-1092,false],[1151,-2905,true],[408,-1825,true],[6699,-7264,false],[4818,-6024,false],[-433,-2454,true],[-198,-1169,true],[770,-3141,true],[1511,-969,false],[62,-3501,true],[6824,-7355,false],[3971,-5463,false],[1693,-3698,false],[259,-3395,true]]) {
    const radius=circles.find(c=>c[0]===x)?.[2] ?? 24;
    assert.equal(signals.some(s=>Math.hypot(s.x-x,s.z-z)<radius+8),lit,String(x));
    if (circles.some(c=>c[0]===x)) continue;
    const paths=lanes.filter(l=>Math.hypot(l.e.X[l.fwd?l.e.n:0]-x,l.e.Z[l.fwd?l.e.n:0]-z)<30 && l.e.rank>=3);
    assert.ok(paths.length>1,String(x));
    for (const l of paths) {
      const next=l.to.out.find(a=>a.e!==l.e);
      assert.ok(next,'đường cụt '+x);
      ride(l, Math.max(0,l.e.len-15));
      ride(next,0,Math.min(next.e.len,15));
    }
  }
});

test('no traffic light stands on the carriageway, rounded corners included', () => {
  for (const { heads } of signals) for (const { x, z } of heads) assert.ok(roads.probe(x, z).dc >= .29, `${x.toFixed(1)}, ${z.toFixed(1)}`);
});
