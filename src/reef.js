// The rocks between the shore and Hòn Bà, which come out of the sea at low tide. The sea is always drawn at height 0, so it is the rocks that go up and down.
// Width and shape of the rocks are a guess; the line is the path on the map.
import * as THREE from 'three';
import { makeHeight } from './height.js';
import { toLine } from './walk.js';
import { DRY, tideAt, tideWords } from './tide.js';

const STEP = 1.8, HIGH = .4;                             // HIGH: how far the crown is out of the water when one can just walk
const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const smooth = (a, b, v) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export function makeReef(city) {
  const line = city.roads[city.tidal[0]][2], X = line.filter((_, i) => i % 2 === 0), Z = line.filter((_, i) => i % 2), M = 20;
  const x0 = Math.min(...X) - M, z0 = Math.min(...Z) - M, nx = Math.ceil((Math.max(...X) + M - x0) / STEP) + 1, nz = Math.ceil((Math.max(...Z) + M - z0) / STEP) + 1, grid = { x0, z0, nx, nz, step: STEP };
  const h = new Float32Array(nx * nz), pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), idx = [], c = new THREE.Color();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + i * STEP, z = z0 + j * STEP, d = toLine(line, x, z), wide = 7 + 7 * noise(x * .06, z * .06), calm = smooth(1, 4, d);
    const lump = noise(x * .42, z * .42), stone = noise(x * 1.1 + 40, z * 1.1), y = HIGH + (lump - .5) * (.25 + .75 * calm) + (stone - .5) * (.12 + .4 * calm) - smooth(wide - 5, wide + 4, d) * 2.4;
    h[k] = y; pos.set([x + (hash(i, j) - .5) * .5, y, z + (hash(j, i + 9) - .5) * .5], k * 3);
    c.setRGB(.75, .68, .55).lerp(new THREE.Color(2.5, 2.2, 1.75), smooth(.15, .75, y + (stone - .5) * .4)).lerp(new THREE.Color(.8, 1, .35), smooth(.55, .8, noise(x * .17 + 9, z * .17)) * .6);      // oysters above, wet and weedy below
    col.set([c.r, c.g, c.b], k * 3);
  }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i; if (Math.max(h[k], h[k + 1], h[k + nx], h[k + nx + 1]) > -1.8) idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }
  const used = new Map(), P = [], C = [], U = []; for (let q = 0; q < idx.length; q++) { const k = idx[q]; if (!used.has(k)) { used.set(k, P.length / 3); P.push(...pos.subarray(k * 3, k * 3 + 3)); C.push(...col.subarray(k * 3, k * 3 + 3)); U.push(pos[k * 3] / 3.5, pos[k * 3 + 2] / 3.5); } idx[q] = used.get(k); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('color', new THREE.Float32BufferAttribute(C, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)).setIndex(idx); g.computeVertexNormals();
  const map = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}tex/streets/10c.webp`); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;      // the rock of the hills
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, vertexColors: true, flatShading: true, roughness: .82 })); mesh.name = 'reef'; mesh.receiveShadow = true;
  const top = makeHeight(grid, h), box = (x, z) => x > x0 && z > z0 && x < x0 + (nx - 1) * STEP && z < z0 + (nz - 1) * STEP;
  const ends = [[line.at(-2), line.at(-1)], [line[0], line[1]]]; let open = false, hour = 0, said = null;
  return { mesh, ends, get open() { return open; },
    setTime(t) { const l = tideAt(t); hour = t; said = null; open = l < DRY; mesh.position.y = DRY - l; mesh.visible = mesh.position.y > -2; },
    // Height of the rocks here while one can walk on them, or -Infinity
    height: (x, z) => open && box(x, z) ? top(x, z) + mesh.position.y : -Infinity,
    on: (x, z) => box(x, z) && toLine(line, x, z) < 14,
    near: (x, z) => box(x, z) && toLine(line, x, z) < 20 || ends.some(e => Math.hypot(e[0] - x, e[1] - z) < 40),
    words: () => said ??= tideWords(hour) };
}
