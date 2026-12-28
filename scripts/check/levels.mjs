// Switching Nhẹ, Vừa, Đẹp must never show a blank picture, neither at once nor when settled. node scripts/check/levels.mjs [URL] [folder for the pictures]
import path from 'node:path'; import { alone, listen, visit } from './browser.mjs';
// What a picture holds: the share of 8 x 8 blocks that show some detail
const detail = async (eye, jpg) => eye.evaluate(async src => {
  const i = new Image(); i.src = src; await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }), g = c.getContext('2d'); g.drawImage(i, 0, 0); const { data: d } = g.getImageData(0, 0, c.width, c.height); let n = 0, on = 0;
  for (let y = 0; y + 8 <= c.height; y += 8) for (let x = 0; x + 8 <= c.width; x += 8) { let a = 255, b = 0; for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) { const q = d[((y + v) * c.width + x + u) * 4 + 1]; a = Math.min(a, q); b = Math.max(b, q); } n++; if (b - a > 8) on++; } return on / n;
}, 'data:image/png;base64,' + jpg.toString('base64'));
export async function levels(browser, base, [folder] = []) {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } }), eye = await browser.newPage(), bad = listen(p), seen = [];
  p.on('console', m => { if (/GL_INVALID|CONTEXT_LOST/.test(m.text())) bad.push(m.text().slice(0, 200)); });
  try {
    await visit(p, `${base}/?place=5&time=10&ride=1&quality=full`); await p.addStyleTag({ content: 'body > :not(canvas) { opacity: 0 !important }' }); await p.waitForTimeout(3000);
    const look = async name => { const jpg = await p.screenshot(folder && { path: path.join(folder, `${name}.png`) }), v = await detail(eye, jpg); seen.push(v); return v; }, full = await look('0-full'); if (full < .2) bad.push(`ngay từ đầu hình đã gần như trống (${Math.round(full * 100)}% có chi tiết)`);
    for (const [k, l] of ['light', 'middle', 'full'].entries()) {
      await p.evaluate(l => { const s = document.querySelector('#look'); s.value = l; s.dispatchEvent(new Event('change', { bubbles: true })); }, l);
      for (const [when, ms] of [['ngay', 0], ['sau 0,3 giây', 300], ['sau 3 giây', 2700]]) { await p.waitForTimeout(ms); const v = await look(`${k + 1}-${l}-${ms}`); if (v < full * .5) bad.push(`đổi sang ${l}, ${when}: hình trống (${Math.round(v * 100)}% có chi tiết, lúc đầu ${Math.round(full * 100)}%)`); }
    }
  } catch (e) { bad.push(e.message.split('\n')[0]); }
  await p.close(); await eye.close(); return { bad, say: `phần hình có chi tiết: ít nhất ${Math.round(Math.min(...seen) * 100)}%, lúc đầu ${Math.round((seen[0] ?? 0) * 100)}%` };
}
await alone(import.meta.url, levels);
