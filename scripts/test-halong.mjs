import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { frame } from '../src/sites/halong/route.js';
import site from '../src/sites/thuyvan-nui/plan.js';
import build from '../src/sites/thuyvan-nui/build.js';

test('Vách Núi Nhỏ nằm sau vỉa hè Hạ Long, s3300–3600', () => {
  const axis = Array.from({length: 301}, (_,i) => frame(3300+i).at(0));
  let count = 0, nearest = Infinity;
  build({ THREE, site, land: () => 0, random: () => .999, sign() {}, paint() {}, post() {},
    mesh(g, color) {
      if (['#a99a82','#9c8d75','#b6a88f','#8a7d69','#a59377','#6f7d4a'].includes(color)) {
        const p = g.attributes.position;
        for (let i=0; i<p.count; i++) {
          const x = p.getX(i)+site.at[0], z = p.getZ(i)+site.at[1];
          for (const [a,b] of axis) nearest = Math.min(nearest, Math.hypot(x-a,z-b));
          count++;
        }
      }
      return new THREE.Mesh(g);
    }
  });
  assert.ok(count > 500);
  assert.ok(nearest > 10, 'Đỉnh gần tim đường nhất cách '+nearest+' m');
});

import cape from '../src/sites/nghinhphong/plan.js';
import buildCape from '../src/sites/nghinhphong/build.js';
import world from '../public/data/world.json' with {type:'json'};

test('Đường đất Nghinh Phong dừng trước vỉa hè ở điểm 14', () => {
  const roads = world.roads.filter(([, , p]) => p[0]===73.6 && p[1]===1731.4)
    .map(([kind,w,p]) => [kind,w,p.map((v,i)=>v-cape.at[i%2])]);
  const axis = Array.from({length:101}, (_,i)=>frame(2810+i).at(0));
  let nearest = Infinity;
  buildCape({ THREE, site:cape, roads, land:()=>0, random:()=>.5, paint(){}, wall(){}, post(){},
    mesh(g) {
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i), z=p.getZ(i);
        if(x<110 || x>150 || z<1480 || z>1530) continue;
        for(const [a,b] of axis) nearest=Math.min(nearest,Math.hypot(x-a,z-b));
      }
      return new THREE.Mesh(g);
    }
  });
  assert.ok(nearest>10 && nearest<14, 'Mép đường đất cách tim đường '+nearest+' m');
});

import coast from '../src/sites/halong/coast.js';
import baiDua from '../src/sites/halong-baidua/plan.js';
import mercure from '../src/sites/halong-mercure/plan.js';
import mui from '../src/sites/halong-mui/plan.js';

test('Gốc cây Hạ Long chặn xe nhưng chừa đường nhánh và lối đi bộ', () => {
  const line = new THREE.Line3(), nearest = new THREE.Vector3();
  for (const site of [baiDua,mercure,mui]) {
    const posts = [];
    coast({ THREE, site, roads: [], small: true, land: () => 0, random: () => .5,
      sign() {}, paint() {}, wall() {}, mesh: g => new THREE.Mesh(g),
      post(x,z,r) { posts.push([x,z,r]); }
    });
    for (const [x,z,,,kind] of site.garden) {
      if (!['bang','phuong','philao','su'].includes(kind)) continue;
      const trunk = posts.find(([a,b]) => a===x && b===z);
      assert.ok(trunk, kind);
      const root = new THREE.Vector3(x+site.at[0],0,z+site.at[1]);
      for (const [type,width,p] of world.roads) {
        for (let i=2;i<p.length;i+=2) {
          line.start.set(p[i-2],0,p[i-1]);
          line.end.set(p[i],0,p[i+1]);
          line.closestPointToPoint(root,true,nearest);
          if (root.distanceTo(nearest) <= width/2+trunk[2]) assert.fail(kind+' trên '+type+' tại '+root.toArray());
        }
      }
    }
  }
});

import ocap from '../src/sites/halong-ocap/plan.js';
import { inside } from '../src/collide.js';

test('Kè đá Ô Cấp giữ đất liên tục và chừa hai lối xe vào', () => {
  const rings = [];
  const roads = world.roads.map(([kind,w,p]) => [kind,w,p.map((v,i) => v-ocap.at[i%2])]);
  coast({ THREE, site: ocap, roads, small: true, land: () => 0, random: () => .5,
    sign() {}, paint() {}, post() {}, mesh: g => new THREE.Mesh(g), wall: ring => rings.push(ring) });
  const stopped = (s,o) => {
    const [x,z] = frame(s).at(o).map((v,i) => v-ocap.at[i]);
    return rings.some(ring => inside(ring,x,z));
  };
  for (let s = 1250; s < 1274; s += .25) {
    assert.ok(stopped(s,-10.6), 'Hở tường ở s'+s);
  }
  for (const s of [1277,1286]) {
    for (const o of [-9.95,-11.5]) assert.equal(stopped(s,o),false,'Chắn lối xe ở s'+s);
  }
});
