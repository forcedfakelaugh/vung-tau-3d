// Fingerprints of every landmark, to prove that tidying the code changes nothing on the page: node scripts/viec/dau-van.mjs <port of a dev server> <out.json> [older.json to compare with]
// Runs the real sites-worker.js for each landmark in Chrome and hashes all it sends back: meshes, painted picture, lamps, posts, walls. Also hashes what every plan.js says.
import fs from 'node:fs';
import { open, visit } from '../check/browser.mjs';

const [, , port, out, older] = process.argv, WORKERS = 6;
const browser = await open('--disable-accelerated-2d-canvas'), page = await browser.newPage({ viewport: { width: 400, height: 300 } });
try {
  // Pictures are painted by the CPU: the graphics card paints a few dots differently from run to run.
  // The page itself builds the ground it hands to the worker: that message is kept and sent again to ours.
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (m, ...rest) { if (m?.grid && m.base) window.__ground = m; return send.call(this, m, ...rest); };
  });
  await visit(page, `http://localhost:${port}/?ride=1&place=3&quality=light`);
  await page.waitForFunction(() => window.__ground, null, { timeout: 30000 });
  const prints = await page.evaluate(async count => {
    const { SITES } = await import('/src/sites/index.js'), roads = window.__app.city.roads, prints = {};
    const hex = async data => [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].slice(0, 10).map(v => v.toString(16).padStart(2, '0')).join('');
    const text = v => new TextEncoder().encode(JSON.stringify(v, (_, x) => typeof x === 'function' ? 'function' : x));
    const pixels = map => {
      const c = new OffscreenCanvas(map.width, map.height), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(map, 0, 0); map.close(); return g.getImageData(0, 0, c.width, c.height).data;
    };
    for (const s of SITES) prints[`plan ${s.id}`] = await hex(text(s));
    const ids = new Set(SITES.map(s => s.id)), queue = SITES.filter(s => !ids.has(s.by)).flatMap(s => [[s, 2048], [s, 1024]]);      // 1024: phones and the light level
    const request = (s, size) => {
      const [X, Z] = s.at, R = s.r + 60, near = roads.filter(([, , p]) => p.some((v, i) => !(i & 1) && Math.hypot(v - X, p[i + 1] - Z) < R));
      return { id: s.id, traffic: true, size, roads: near.map(([c, w, p]) => [c, w, p.map((v, i) => v - (i & 1 ? Z : X))]) };
    };
    async function run() {
      const worker = new Worker('/src/sites/sites-worker.js?worker_file&type=module', { type: 'module' });
      worker.postMessage(window.__ground);
      for (let next; (next = queue.shift());) {
        const [s, size] = next;
        const parts = await new Promise((done, fail) => {
          const l = []; worker.onerror = e => fail(new Error(`${s.id}: ${e.message}`));
          worker.onmessage = ({ data: m }) => { l.push(m); if (m.end || m.error) done(l); }; worker.postMessage(request(s, size));
        });
        const hashes = [];
        for (const m of parts) {
          if (m.map) hashes.push(await hex(pixels(m.map)));
          else if (m.P) hashes.push(`${m.kind}${m.fine}`, ...await Promise.all([m.P, m.N, m.T, m.C, m.I].map(hex)));
          else hashes.push(m.error ? `error ${m.error.split('\n')[0]}` : await hex(text(m)));
        }
        prints[`build ${s.id} ${size}`] = hashes.join(' ');
      }
      worker.terminate();
    }
    await Promise.all(Array.from({ length: count }, run)); return prints;
  }, WORKERS);
  fs.writeFileSync(out, JSON.stringify(prints, null, 1));
  const keys = Object.keys(prints), bad = keys.filter(k => prints[k].includes('error '));
  console.log(`${keys.length} dấu vân, ${bad.length} lỗi`, bad.slice(0, 5));
  if (older) {
    const old = JSON.parse(fs.readFileSync(older)), all = [...new Set([...keys, ...Object.keys(old)])], changed = all.filter(k => old[k] !== prints[k]);
    console.log(changed.length ? `KHÁC ${changed.length}: ${changed.slice(0, 30).join(', ')}` : 'GIỐNG HỆT'); process.exitCode = changed.length || bad.length ? 1 : 0;
  }
} finally { await browser.close(); }
