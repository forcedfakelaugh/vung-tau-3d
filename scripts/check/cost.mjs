// What the light level asks of a basic laptop. node scripts/check/cost.mjs [URL] [CPU slowed so many times, 4] [1366x768] [more of the query, e.g. &quality=middle]
// Draw calls and triangles do not depend on this computer, so they are the verdict. Times are for comparing before and after on the same computer: CPU slowed, GPU timer queries, no frame cap.
import { alone, listen, visit } from './browser.mjs';
const MOST = { calls: 200, ktris: 700 };                   // KEHOACH.md, stage 2, for the ride in the centre
const VIEWS = { 'trên cao': '?place=3', 'đi xe ở trung tâm': '?place=3&ride=1', 'đi xe ở khu đông nhà': '?place=11&ride=1' };

function count() {                                         // runs in the page before its own scripts
  const L = window.L = { frames: [], cpu: [], gpu: [], q: [], calls: 0, tris: 0, on: false, ext: null }, P = WebGL2RenderingContext.prototype;
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const o = P[f], e = f.includes('Elements'), many = f.endsWith('Instanced'); P[f] = function (...a) { L.gl = this; L.calls++; if (a[0] === 4) L.tris += (e ? a[1] : a[2]) / 3 * (many ? a[e ? 4 : 3] : 1); return o.apply(this, a); }; }
  const get = P.getExtension; P.getExtension = function (n) { const x = get.call(this, n); if (n === 'WEBGL_multi_draw' && x && !x.seen) { x.seen = true; const o = x.multiDrawElementsWEBGL; x.multiDrawElementsWEBGL = function (...a) { L.calls++; for (let i = 0; i < a[6]; i++) L.tris += a[1][a[2] + i] / 3; return o.apply(x, a); }; } return x; };      // BatchedMesh
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = f => raf(t => {
    const gl = L.gl; if (gl && L.ext === null) L.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') ?? false; let q; if (L.on && L.ext && L.q.length < 6) { q = gl.createQuery(); gl.beginQuery(L.ext.TIME_ELAPSED_EXT, q); }
    L.calls = L.tris = 0; const s = performance.now(); f(t); if (L.on && L.calls) { L.cpu.push(performance.now() - s); L.frames.push([L.calls, L.tris / 1000]); }
    if (q) { gl.endQuery(L.ext.TIME_ELAPSED_EXT); L.q.push(q); } if (L.q.length && gl.getQueryParameter(L.q[0], gl.QUERY_RESULT_AVAILABLE)) L.gpu.push(gl.getQueryParameter(L.q.shift(), gl.QUERY_RESULT) / 1e6);
  });
}
async function measure(browser, base, query, { cpu = 1, size = '1366x768', ms = 8000 }) {
  const [width, height] = size.split('x').map(Number), p = await browser.newPage({ viewport: { width, height } }), bad = listen(p);
  try {
    await p.addInitScript(count); await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: cpu });
    const load = await visit(p, `${base}/${query}`, cpu > 1 ? 100000 : 40000); await p.waitForTimeout(4000); if (/ride/.test(query)) await p.keyboard.down('KeyW'); await p.evaluate(() => { L.on = true; }); await p.waitForTimeout(ms);
    const r = await p.evaluate(() => { L.on = false; window.gc?.(); const m = (a, k) => { a = [...a].sort((x, y) => x - y); return +(a[a.length * k | 0] ?? -1).toFixed(1); }; return { frames: L.frames.length, calls: m(L.frames.map(f => f[0]), .5), ktris: Math.round(m(L.frames.map(f => f[1]), .5)), cpu50: m(L.cpu, .5), cpu95: m(L.cpu, .95), gpu50: m(L.gpu, .5), gpu95: m(L.gpu, .95), heapMB: performance.memory.usedJSHeapSize / 1e6 | 0 }; });
    if (r.frames < 10) bad.push(`chỉ đếm được ${r.frames} khung hình`); return { bad, load, ...r };
  } finally { await p.close(); }
}
const over = r => Object.entries(MOST).filter(([k, v]) => r[k] > v).map(([k, v]) => `mức Nhẹ, đi xe ở trung tâm: ${r[k]} ${k === 'calls' ? 'lệnh vẽ' : 'nghìn tam giác'}, tối đa ${v}`);
export async function weight(browser, base) {              // the quick part, for run.mjs
  const r = await measure(browser, base, `${VIEWS['đi xe ở trung tâm']}&time=10&quality=light`, { ms: 4000 }); return { bad: [...r.bad, ...over(r)], say: `mức Nhẹ, đi xe ở trung tâm: ${r.calls} lệnh vẽ, ${r.ktris} nghìn tam giác` };
}
export async function cost(browser, base, [cpu = 4, size, extra = '&quality=light'] = []) {
  const bad = []; for (const [name, query] of Object.entries(VIEWS)) { const { bad: own, ...r } = await measure(browser, base, `${query}&time=10${extra}`, { cpu: +cpu, size }); bad.push(...own); if (/trung/.test(name) && /light/.test(extra)) bad.push(...over(r)); console.log(name, JSON.stringify(r)); } return { bad, say: '' };
}
await alone(import.meta.url, cost, '--disable-gpu-vsync', '--disable-frame-rate-limit', '--enable-webgl-developer-extensions', '--enable-privileged-webgl-extension', '--js-flags=--expose-gc');
