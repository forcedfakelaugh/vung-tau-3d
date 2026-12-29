// Small kit of the hand-built landmarks Hòn Bà and Bạch Dinh: materials, matrices and a Builder that merges geometry per material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { max } = Math;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const std = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
export const glow = (color, emissive, night) => {
  const m = std(color, 0.5, { emissive, emissiveIntensity: 0 });
  m.userData.night = night;
  return m;
};
export const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);

// Collects geometry per material and merges it into one mesh each.
export class Builder {
  constructor(name) {
    this.group = new THREE.Group();
    this.group.name = name;
    this.parts = new Map();
    this.place = null; // optional matrix applied to everything added
  }

  add(mat, geo, matrix) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (matrix) g.applyMatrix4(matrix);
    if (this.place) g.applyMatrix4(this.place);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
  }

  // y is the bottom of the box
  box(mat, w, h, d, x = 0, y = 0, z = 0, ry = 0) {
    this.add(mat, new THREE.BoxGeometry(w, h, d), at(x, y + h / 2, z, ry));
  }

  // box between corners
  span(mat, x0, x1, y0, y1, z0, z1) {
    this.box(mat, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, y0, (z0 + z1) / 2);
  }

  // y is the bottom of the cylinder
  cyl(mat, rTop, rBottom, h, seg, x, y, z, open = false) {
    this.add(mat, new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1, open), at(x, y + h / 2, z));
  }

  ball(mat, rx, ry, rz, x, y, z, seg = 8) {
    this.add(mat, new THREE.SphereGeometry(1, seg, max(4, seg * 0.7 | 0)).scale(rx, ry, rz), at(x, y, z));
  }

  // rectangular beam from p to q (both on its centre line); w is horizontal, h upright
  beam(mat, p, q, w, h) {
    const d = q.clone().sub(p), len = d.length();
    const zAxis = d.normalize(), xAxis = V(0, 1, 0).cross(zAxis).normalize(), yAxis = zAxis.clone().cross(xAxis);
    const m = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis).setPosition(p.clone().add(q).multiplyScalar(0.5));
    this.add(mat, new THREE.BoxGeometry(w, h, len), m);
  }

  // flat polygon (3 or 4 corners in order), turned to face `hint`
  face(mat, pts, hint) {
    const n = pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();
    if (n.dot(hint) < 0) { pts = [...pts].reverse(); n.negate(); }
    const tri = pts.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap((i) => pts[i].toArray()), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(tri.flatMap(() => n.toArray()), 3));
    this.add(mat, g);
  }

  build() {
    for (const [mat, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    return this.group;
  }
}
