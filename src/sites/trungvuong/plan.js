// Quảng trường (hoa viên) Trưng Vương between Trưng Trắc and Trưng Nhị: the two islands of OpenStreetMap relation 11000387. x runs inland along the square, the sea is at -x.
import { spots } from '../frontPlan.js';
const turn = .3365, at = [-803, -1261], c = Math.cos(turn), s = Math.sin(turn);
const world = (...l) => l.flatMap((v, i) => i & 1 ? [] : [at[0] + v * c + l[i + 1] * s, at[1] - v * s + l[i + 1] * c]);
const west = world(-61.2, 9.8, -63.0, 10.7, -132.2, 10.6, -135.7, 10.2, -138.3, 9.1, -140.7, 7.4, -142.5, 4.6, -143.5, 1.3, -143.8, -1.1, -143.2, -4.3, -140.8, -7.6, -137.4, -9.8, -132.2, -10.6, -64.6, -10.7, -61.9, -9.8, -60.2, -7.8, -60, 8.0), east = world(4.9, -8.95, 55.7, -9, 136.2, -8.6, 138.4, -8.3, 139.9, -7.7, 140.8, -6.3, 141, 7.2, 140.5, 9.3, 140, 10.6, 138.6, 11.5, 134.6, 11.7, 4.7, 11.3, 2.9, 10.7, 1.6, 9.4, 1.3, 6.7, 1.2, -5.6, 1.4, -7.1, 2.7, -8.4);
export default {
  name: 'Quảng trường Trưng Vương', at, turn, r: 142, up: 5, look: 5, off: [-84, 7, 14], ride: world(-36, 13.6),
  // eight guessed yard walls round the crossing with Trương Công Định: open pavement in 478124738268070 and 491352377001759
  clear: [west, east, ...spots([-810.10, -1264.20], [-808.55, -1259.80], [-806.25, -1253.25], [-827.00, -1255.75], [-824.95, -1248.90], [-824.50, -1244.85], [-819.80, -1229.60], [-816.05, -1230.55])], paved: [west, east], far: [{ x: world(-128, 0)[0], z: world(-128, 0)[1], turn: turn + Math.PI / 2, w: 11, d: 2.6, h: 13, wall: '#e2e2dc' }],
};
