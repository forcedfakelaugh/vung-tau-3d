// One headless Chrome for the checks. CHROME: path of the browser; PLAYWRIGHT: folder that holds playwright-core; VUNGTAU_DATA: the big folder beside the repo.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { tell } from './report.mjs';
export const DATA = process.env.VUNGTAU_DATA || fileURLToPath(new URL('../../../vung-tau-3d-data', import.meta.url));
const CHROME = process.env.CHROME || { darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', win32: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' }[process.platform] || '/usr/bin/google-chrome';

function playwright() {
  for (const d of [process.env.PLAYWRIGHT, DATA].filter(Boolean)) for (const f of [d, path.join(d, 'playwright-core')]) try { return createRequire(path.join(path.resolve(f), 'x.js'))(fs.existsSync(path.join(f, 'browsers.json')) ? path.resolve(f) : 'playwright-core'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
  throw new Error(`Không thấy playwright-core. Cài một lần ngoài kho mã: npm install --prefix "${DATA}" playwright-core, hoặc đặt biến PLAYWRIGHT là thư mục chứa nó.`);
}
export async function open(...args) {
  const { chromium, devices } = playwright(); if (!fs.existsSync(CHROME)) throw new Error(`Không thấy Chrome ở ${CHROME}. Đặt biến CHROME là đường dẫn tới trình duyệt.`);
  const b = await chromium.launch({ executablePath: CHROME, headless: true, args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--enable-gpu', ...args] }); b.phone = devices['iPhone 14 Pro']; return b;
}
// Everything that goes wrong on a page ends up in the returned list
export function listen(p, bad = []) {
  const add = t => { if (bad.length < 20 && !bad.includes(t)) bad.push(t); };
  p.on('pageerror', e => add(`lỗi trang: ${e.message}`)); p.on('console', m => { if (m.type() === 'error') add(`console: ${m.text().slice(0, 300)}`); });
  p.on('requestfailed', r => { if (r.failure()?.errorText !== 'net::ERR_ABORTED') add(`không tải được ${r.url()}: ${r.failure()?.errorText}`); }); p.on('response', r => { if (r.status() >= 400) add(`${r.status()} ${r.url()}`); }); return bad;
}
export async function visit(p, url, ms = 40000) {
  const t = Date.now(); await p.goto(url); await p.waitForSelector('#load.done', { state: 'attached', timeout: ms }).catch(() => { throw new Error(`thành phố không hiện sau ${ms / 1000} giây: ${url}`); }); return Date.now() - t;
}
// node scripts/check/<name>.mjs [address of the page]
export async function alone(url, run, ...args) {
  if (process.argv[1] !== fileURLToPath(url)) return; let b;
  process.exitCode = await tell(run.name, async () => { b = await open(...args); return run(b, (process.argv[2] ?? 'http://localhost:5173').replace(/\/$/, ''), process.argv.slice(3)); }) ? 0 : 1; await b?.close();
}
