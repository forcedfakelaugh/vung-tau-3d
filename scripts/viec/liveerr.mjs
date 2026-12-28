// node liveerr.mjs <url>: loads the page once and says what went wrong, with exit code 1 if anything did; when the city does not show, also what is still under way and what the visitor reads.
import { createRequire } from 'module';
const { chromium } = createRequire(process.cwd() + '/')('playwright-core');
const bad = (...a) => { process.exitCode = 1; console.log(...a); };
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
try {
  const p = await b.newPage(), open = new Map(), t = Date.now(), over = r => open.delete(r); p.on('request', r => open.set(r, Date.now())); p.on('requestfinished', over);
  p.on('pageerror', e => bad('PAGE ERROR', e.message)); p.on('console', m => m.type() === 'error' && bad('CONSOLE', m.text().slice(0, 300))); p.on('requestfailed', r => { over(r); r.failure()?.errorText === 'net::ERR_ABORTED' ? console.log('ABORTED', r.url()) : bad('FAILED', r.url(), r.failure()?.errorText); });
  p.on('response', r => { const type = r.headers()['content-type'] ?? '', u = new URL(r.url()); if (r.status() >= 400) bad(r.status(), type, r.url()); else if (/^\/(assets|data|tex|logo)\//.test(u.pathname) && /text\/html/.test(type)) bad('WRONG TYPE', type, r.url()); });
  await p.goto(process.argv[2], { waitUntil: 'commit' });
  if (await p.waitForSelector('#load.done', { state: 'attached', timeout: 40000 }).then(() => true, () => false)) console.log('LOADED', Date.now() - t);
  else { bad('NOT LOADED', JSON.stringify(await p.textContent('#load', { timeout: 3000 }).catch(() => 'no answer from the page'))); for (const [r, at] of open) if (!r.url().startsWith('blob:')) console.log('PENDING', Date.now() - at, 'ms', r.url()); }
} finally { await b.close(); }
