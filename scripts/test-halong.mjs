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
