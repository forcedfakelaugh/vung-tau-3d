// On an emulated phone: tap "Đi xe", hold the throttle with a finger, the scooter must gather speed. node scripts/check/phone.mjs [URL]
import { alone, listen, visit } from './browser.mjs';
export async function phone(browser, base) {
  const c = await browser.newContext(browser.phone), p = await c.newPage(), bad = listen(p); let v = 0;
  try {
    await visit(p, `${base}/`); await p.tap('#ride'); const pad = p.locator('#pad [data-key=KeyW]'); await pad.waitFor({ timeout: 8000 }); await p.waitForTimeout(1500);
    const r = await pad.boundingBox(), s = await c.newCDPSession(p); await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }] });
    const speed = async () => parseInt(await p.innerText('#speed')) || 0;
    for (let k = 0; k < 40 && v < 15; k++) { await p.waitForTimeout(250); v = Math.max(v, await speed()); }
    await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); if (v < 15) bad.push(`giữ nút ga 10 giây mà xe chỉ đạt ${v} km/h`);
  } catch (e) { bad.push(e.message.split('\n')[0]); }
  await c.close(); return { bad, say: `giữ nút ga: ${v} km/h` };
}
await alone(import.meta.url, phone);
