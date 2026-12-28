// npm run check: everything to be sure of before the page goes live, in about a minute. Exit code 0 only if all of it holds. Publishes nothing, changes nothing in the repo.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { preview } from 'vite';
import { tell } from './report.mjs';
import { open } from './browser.mjs';
import { errors } from './errors.mjs';
import { phone } from './phone.mjs';
import { levels } from './levels.mjs';
import { weight } from './cost.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vung-tau-3d-')), start = Date.now();
const clean = () => fs.rmSync(outDir, { recursive: true, force: true }); process.on('exit', clean); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
const node = args => new Promise(r => { let out = ''; const p = spawn(process.execPath, args, { cwd: root }); for (const s of [p.stdout, p.stderr]) s.on('data', d => { out += d; }); p.on('close', code => r({ code, out })); });
const tests = async () => { const files = fs.readdirSync(path.join(root, 'scripts')).filter(f => /^test.*\.mjs$/.test(f)), { code, out } = await node(['--test', ...files.map(f => `scripts/${f}`)]), n = out.match(/^\D*tests (\d+)/m)?.[1]; return { bad: code || !+n ? out.split('\n').filter(l => /^\s*(✖|not ok)|Error/.test(l)).slice(0, 8).concat(code ? [] : ['không có bài nào chạy']) : [], say: `${n ?? 0} bài` }; };
const build = async () => { const { code, out } = await node(['node_modules/vite/bin/vite.js', 'build', '--outDir', outDir, '--emptyOutDir']); return { bad: code ? out.trim().split('\n').slice(0, 8) : fs.existsSync(path.join(outDir, 'index.html')) ? [] : ['không có index.html'], say: '' }; };
const data = async () => { const { code, out } = await node(['scripts/check/data.mjs']), l = out.trim().split('\n'); return { bad: code ? l.slice(1).map(s => s.replace(/^ +- /, '')).concat(l.length < 2 ? [out] : []) : [], say: l[0].replace(/^.*? s\) /, '') }; };

const whole = tell('dữ liệu', data), first = await Promise.all([tell('bài thử', tests), tell('đóng gói', build)]), done = [...first];
if (first[1]) {
  let server, browser;
  done.push(await tell('mở trình duyệt', async () => { server = await preview({ root, configFile: false, appType: 'mpa', logLevel: 'error', build: { outDir }, preview: { port: +(process.env.CHECK_PORT ?? 5460), host: '127.0.0.1' } }); browser = await open(); return { bad: [], say: '' }; }));
  if (browser) {
    const base = server.resolvedUrls.local[0].replace(/\/$/, ''), page = (name, f) => tell(name, () => f(browser, base));
    done.push(...await Promise.all([page('lỗi trang và mạng', errors), page('điện thoại giả lập', phone), page('đổi mức hình ảnh', levels).then(async ok => await page('máy yếu', weight) && ok)]));
  }
  await browser?.close(); await server?.close();
}
done.push(await whole); const ok = done.every(Boolean);
console.log(`\n${ok ? 'ĐẠT: đưa lên trang được' : 'HỎNG: chưa đưa lên trang'} (${Math.round((Date.now() - start) / 1000)} giây)`); process.exit(ok ? 0 : 1);
