import { createRequire } from 'module';
const { chromium, devices } = createRequire(process.cwd() + '/')('playwright-core');
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
try { const c = await b.newContext(devices['iPhone 14 Pro']), p = await c.newPage(); p.on('pageerror', e => console.log('PAGE ERROR', e.message)); await p.goto(process.argv[2]); await p.waitForSelector('#load.done', { state: 'attached', timeout: 60000 }); await p.tap('#ride'); await p.waitForTimeout(3500); const r = await p.locator('#pad [data-key=KeyW]').boundingBox(), s = await c.newCDPSession(p);
 await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x + 40, y: r.y + 50 }] }); await p.waitForTimeout(3000); console.log('live phone', (await p.innerText('#speed')).replace(/\s/g, ' ')); } finally { await b.close(); }
