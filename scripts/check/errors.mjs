// Errors of the page, its workers and its network, from the air, on the road, at night and at a landmark: node scripts/check/errors.mjs [URL]
import { alone, listen, visit } from './browser.mjs';
const VIEWS = ['?place=0', '?place=3&ride=1&quality=light', '?place=5&time=20&quality=full', '?site=nganam&quality=full'];
export async function errors(browser, base) {
  const bad = [], slow = [];
  await Promise.all([0, 1].map(async k => { for (const v of VIEWS.filter((_, i) => i % 2 === k)) {
    const p = await browser.newPage({ viewport: { width: 800, height: 500 } }), own = listen(p);
    try { slow.push(await visit(p, `${base}/${v}`)); await p.waitForTimeout(3500); } catch (e) { own.push(e.message); }      // the first tiles come after the city
    await p.close(); bad.push(...own.map(t => `${v} ${t}`));
  } }));
  return { bad, say: `${VIEWS.length} góc nhìn, lâu nhất ${(Math.max(0, ...slow) / 1000).toFixed(1)} s` };
}
await alone(import.meta.url, errors);
