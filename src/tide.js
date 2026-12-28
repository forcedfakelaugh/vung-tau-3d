// The tide at Vũng Tàu, worked out from the moon and the sun: no server, good for years. Metres above the lowest low waters.
// Seven waves; height and lag of five were fitted to a month of published tide times (28/12/2026 to 25/1/2027), K2 and P1 follow S2 and K1 as they do in theory.
// Good to about a quarter of an hour and 0.2 m in calm weather. A picture of the sea, not a table to go out by.
import { today } from './sun.js';

const RAD = Math.PI / 180, MEAN = 2.632;
export const DRY = .72;                                   // the rocks out to Hòn Bà can be walked below this; fitted to the hours lichnuoc.com gives

// day: whole days since 1970 in Vietnam, hour: Vietnamese time
export function tideAt(hour, day = today()) {
  const j = day - 10957.5 + (hour - 7) / 24, sun = (hour - 7) * 15;
  const s = 218.3165 + 13.17639648 * j, h = 280.4661 + .98564736 * j, p = 83.3532 + .11140353 * j, N = (125.0445 - .05295377 * j) * RAD, c = Math.cos(N), q = Math.sin(N), moon = sun + h - s;
  const wave = (a, lag, angle) => a * Math.cos((angle - lag) * RAD), k1 = 1.006 + .115 * c, m2 = 1 - .037 * c;      // the moon's path tilts more and less over 18.6 years
  return MEAN + wave(.786 * m2, 193.5, 2 * moon - 2.14 * q) + wave(.329, 228.1, 2 * sun) + wave(.172 * m2, 173.5, 2 * moon - s + p - 2.14 * q) + wave(.0895 * (1.024 + .286 * c), 228.1, 2 * sun + 2 * h - 17.74 * q)
    + wave(.601 * k1, 208, sun + h + 90 - 8.86 * q) + wave(.455 * (1.009 + .187 * c), 165, sun + h - 2 * s - 90 + 10.8 * q) + wave(.199, 208, sun - h - 90);
}
// When the rocks lie dry that day: [[from, to], ...] in hours, to five minutes
export function dryHours(day = today()) {
  const out = []; let from = null;
  for (let i = 0; i <= 288; i++) { const dry = i < 288 && tideAt(i / 12, day) < DRY; if (dry) from ??= i / 12; else if (from !== null) { out.push([from, i / 12]); from = null; } }
  return out;
}
export const clock = h => `${Math.floor(h + 1e-6)}:${String(Math.round(h % 1 * 60) % 60).padStart(2, '0')}`;
const spans = l => l.map(([a, b]) => `${clock(a)} đến ${clock(b)}`).join(' và ');
// What to tell somebody who stands at the rocks
export function tideWords(hour, day = today()) {
  const now = dryHours(day);
  if (tideAt(hour, day) < DRY) { const w = now.find(([a, b]) => hour < b + .1 && hour > a - .1); return `Nước rút, đá lộ: ra Hòn Bà được${w ? ` đến ${clock(w[1])}` : ''}.`; }
  if (now.length) return `Nước còn cao, chưa ra Hòn Bà được. Hôm nay nước rút từ ${spans(now)}: kéo Giờ tới lúc đó.`;
  for (let d = day + 1; d < day + 60; d++) { const l = dryHours(d); if (l.length) { const t = new Date(d * 864e5); return `Hôm nay nước không rút đủ để ra Hòn Bà. Lần tới: ${t.getUTCDate()}/${t.getUTCMonth() + 1}, từ ${spans(l)}.`; } }
  return 'Nước còn cao, chưa ra Hòn Bà được.';
}
