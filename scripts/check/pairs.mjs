// The game from where the photos of pairs.py were taken: node scripts/check/pairs.mjs OUT [URL of a dev server]
import fs from 'node:fs'; import path from 'node:path'; import { listen, open, visit } from './browser.mjs'; import { tell } from './report.mjs';
const [out, base = 'http://localhost:5173'] = process.argv.slice(2); if (!out) { console.error('node scripts/check/pairs.mjs OUT [URL]'); process.exit(1); }
process.exitCode = await tell('cặp ảnh', async () => {
  const jobs = JSON.parse(fs.readFileSync(path.join(out, 'jobs.json'))), b = await open();
  try {
    const p = await b.newPage({ viewport: { width: 640, height: 480 } }), bad = listen(p); await visit(p, `${base}/?ride=1&time=10&quality=full`, 60000); if (!await p.evaluate(() => !!window.__ride)) throw new Error('cần máy chủ thử (npm run dev), không phải bản đóng gói');
    await p.addStyleTag({ content: 'body > :not(canvas) { opacity: 0 !important }' });
    for (const j of jobs) { const go = () => p.evaluate(j => { __ride.warp(j.x, j.z); __ride.face(-Math.atan2(j.fx - j.x, j.z - j.fz), .12); }, j); await go(); await p.waitForTimeout(3000); await go(); await p.waitForTimeout(250); await p.screenshot({ path: path.join(out, `${j.n}_g.jpg`), type: 'jpeg', quality: 85 }); }
    return { bad, say: `${jobs.length} ảnh trong ${out}` };
  } finally { await b.close(); }
}) ? 0 : 1;
